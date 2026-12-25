const crypto = require('crypto');
const dns = require('dns');
const net = require('net');
const http = require('http');
const https = require('https');
const supabase = require('../config/supabase');
const { encryptSecret, decryptSecret, isEncryptionConfigured } = require('../config/crypto');

/**
 * Outgoing webhooks: POST signed events to URLs a brand registers.
 *
 * emit() saves one delivery per subscribed endpoint and returns at once; a
 * worker in this process sends them. Delivery is "at least once": receivers
 * should ignore an event id (body "id") they've already handled.
 *
 * Every request carries:
 *   X-Signature:   sha256=<HMAC-SHA256 of the raw body, keyed with the endpoint's secret>
 *   X-Event:       e.g. order.created
 *   X-Delivery-Id: unique per endpoint and event
 *   X-Timestamp:   Unix seconds when this attempt was sent
 */

const EVENTS = [
  'message.received',
  'order.created',
  'order.status_changed',
  'ticket.created',
  'ticket.escalated',
  'ticket.resolved',
  'contact.opted_out',
  'contact.opted_in',
  'campaign.completed'
];

const RETRY_DELAYS_MS = [60e3, 5 * 60e3, 30 * 60e3, 2 * 3600e3, 12 * 3600e3]; // after attempts 1..5
const MAX_ATTEMPTS = RETRY_DELAYS_MS.length + 1;
const TIMEOUT_MS = 10000;
const MAX_ANSWER = 500;
const MAX_ENDPOINTS = 10;
const DISABLE_AFTER_MS = 24 * 3600e3; // switched off when a delivery gives up and nothing succeeded for a day
const TICK_MS = 2000;
const BATCH = 25;
const USER_AGENT = 'WhatsAppAutomation-Webhooks/1.0';

const userError = (message, status = 400) => Object.assign(new Error(message), { status });
const now = () => new Date().toISOString();
const allowPrivate = () => process.env.WEBHOOK_ALLOW_PRIVATE_URLS === 'true'; // local development and tests only

// ---------------------------------------------------------------------------
// Address safety: never let a brand make us call our own network
// ---------------------------------------------------------------------------

const blocked = new net.BlockList();
for (const [addr, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]
]) blocked.addSubnet(addr, prefix, 'ipv4');
// Also ranges that carry an IPv4 address inside an IPv6 one (64:ff9b::, 2002::).
// ::ffff:127.0.0.1 is checked against the IPv4 list by Node; adding that range here would block all of IPv4.
for (const [addr, prefix] of [['::', 96], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8], ['64:ff9b::', 32], ['2002::', 16], ['2001::', 32], ['2001:db8::', 32]]) {
  blocked.addSubnet(addr, prefix, 'ipv6');
}

const isPrivateAddress = (address) => {
  const family = net.isIP(address);
  if (!family) return true;
  return blocked.check(address, family === 4 ? 'ipv4' : 'ipv6');
};

/** Validate a URL a brand typed. Returns the normalised URL string. */
const validateUrl = (raw) => {
  let url;
  try {
    url = new URL(String(raw || '').trim());
  } catch {
    throw userError('Enter a full URL, like https://example.com/webhooks/whatsapp');
  }
  if (url.protocol !== 'https:' && !(allowPrivate() && url.protocol === 'http:')) throw userError('The URL must start with https://');
  if (url.username || url.password) throw userError("Don't put a username or password in the URL");
  if (url.toString().length > 2000) throw userError('The URL is too long');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!allowPrivate()) {
    if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.internal') || host.endsWith('.local')) {
      throw userError('Private and local addresses are not allowed');
    }
    if (net.isIP(host) && isPrivateAddress(host)) throw userError('Private and local addresses are not allowed');
  }
  url.hash = '';
  return url.toString();
};

/**
 * DNS lookup used for the actual connection: refuses private addresses, so a
 * hostname that later starts pointing at an internal address (DNS rebinding)
 * is still refused at send time.
 */
const safeLookup = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error);
    const list = Array.isArray(addresses) ? addresses : [{ address: addresses, family: options.family || 4 }];
    const bad = list.find((a) => isPrivateAddress(a.address));
    if (bad && !allowPrivate()) {
      return callback(Object.assign(new Error(`Refused: ${hostname} points to a private address`), { code: 'EPRIVATE' }));
    }
    if (options.all) return callback(null, list);
    return callback(null, list[0].address, list[0].family);
  });
};

// ---------------------------------------------------------------------------
// Signing and sending
// ---------------------------------------------------------------------------

const sign = (secret, body) => `sha256=${crypto.createHmac('sha256', secret).update(body).digest('hex')}`;
const newSecret = () => `whsec_${crypto.randomBytes(24).toString('hex')}`;

/** POST once. Resolves { status, body, durationMs } or rejects with a network error. Never follows redirects. */
const post = (urlString, headers, body) =>
  new Promise((resolve, rejectWith) => {
    const signal = AbortSignal.timeout(TIMEOUT_MS); // for the whole answer, however slowly it drips in
    const reject = (error) => rejectWith(signal.aborted ? Object.assign(new Error(`No answer within ${TIMEOUT_MS / 1000}s`), { code: 'ETIMEDOUT' }) : error);
    const url = new URL(urlString);
    const client = url.protocol === 'https:' ? https : http;
    // Node skips the DNS lookup for IP literals, so check those here
    const literal = url.hostname.replace(/^\[|\]$/g, '');
    if (net.isIP(literal) && isPrivateAddress(literal) && !allowPrivate()) {
      return reject(Object.assign(new Error(`Refused: ${literal} is a private address`), { code: 'EPRIVATE' }));
    }
    const started = Date.now();
    const req = client.request(
      url,
      {
        method: 'POST',
        lookup: safeLookup,
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body), 'User-Agent': USER_AGENT, ...headers },
        signal
      },
      (res) => {
        let text = '';
        const done = () => resolve({ status: res.statusCode, body: text.slice(0, MAX_ANSWER), durationMs: Date.now() - started });
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          text += chunk;
          // Only the start is kept, so the rest needn't arrive
          if (text.length > MAX_ANSWER) { done(); res.destroy(); }
        });
        res.on('end', done);
        res.on('error', reject);
      }
    );
    req.on('error', reject);
    req.end(body);
  });

// ---------------------------------------------------------------------------
// Endpoints (settings page)
// ---------------------------------------------------------------------------

const toPublic = (e) => ({
  id: e.id,
  url: e.url,
  description: e.description,
  events: e.events || [],
  active: e.active,
  disabled_reason: e.disabled_reason,
  consecutive_failures: e.consecutive_failures,
  last_success_at: e.last_success_at,
  last_failure_at: e.last_failure_at,
  created_at: e.created_at
});

const cleanEvents = (events) => {
  if (!Array.isArray(events) || !events.length) throw userError('Choose at least one event');
  const unknown = events.filter((e) => !EVENTS.includes(e));
  if (unknown.length) throw userError(`Unknown event: ${unknown.join(', ')}`);
  return [...new Set(events)];
};

const getEndpoint = async (tenant, id) => {
  const { data, error } = await supabase.from('webhook_endpoints').select('*').eq('id', id).eq('user_uuid', tenant).maybeSingle();
  if (error) {
    if (error.code === '22P02') return null;
    throw new Error(error.message);
  }
  return data;
};

const listEndpoints = async (tenant) => {
  const { data, error } = await supabase.from('webhook_endpoints').select('*').eq('user_uuid', tenant).order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []).map(toPublic);
};

/** Create an endpoint. The secret is returned only here (and on rotate). */
const createEndpoint = async (tenant, { url, events, description }) => {
  if (!isEncryptionConfigured()) throw userError('Webhooks need TOKEN_ENCRYPTION_KEY to be set on the server.', 503);
  const cleanUrl = validateUrl(url);
  const cleanList = cleanEvents(events);
  const existing = await listEndpoints(tenant);
  if (existing.length >= MAX_ENDPOINTS) throw userError(`You can have at most ${MAX_ENDPOINTS} webhook URLs.`);

  const secret = newSecret();
  const { data, error } = await supabase
    .from('webhook_endpoints')
    .insert([{
      user_uuid: tenant,
      url: cleanUrl,
      description: description ? String(description).trim().slice(0, 200) || null : null,
      secret_encrypted: encryptSecret(secret),
      events: cleanList
    }])
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { ...toPublic(data), secret };
};

/** Change url / events / description / active. Turning it back on clears the failure count. */
const updateEndpoint = async (tenant, id, input) => {
  const endpoint = await getEndpoint(tenant, id);
  if (!endpoint) return null;
  const patch = {};
  if (input.url !== undefined) patch.url = validateUrl(input.url);
  if (input.events !== undefined) patch.events = cleanEvents(input.events);
  if (input.description !== undefined) patch.description = String(input.description || '').trim().slice(0, 200) || null;
  if (input.active !== undefined) {
    if (typeof input.active !== 'boolean') throw userError('active must be true or false');
    patch.active = input.active;
    if (input.active) Object.assign(patch, { disabled_reason: null, consecutive_failures: 0 });
    else patch.disabled_reason = 'Switched off by you';
  }
  if (!Object.keys(patch).length) return toPublic(endpoint);
  const { data, error } = await supabase.from('webhook_endpoints').update(patch).eq('id', endpoint.id).select().single();
  if (error) throw new Error(error.message);
  return toPublic(data);
};

const rotateSecret = async (tenant, id) => {
  const endpoint = await getEndpoint(tenant, id);
  if (!endpoint) return null;
  const secret = newSecret();
  const { error } = await supabase.from('webhook_endpoints').update({ secret_encrypted: encryptSecret(secret) }).eq('id', endpoint.id);
  if (error) throw new Error(error.message);
  return { ...toPublic(endpoint), secret };
};

const deleteEndpoint = async (tenant, id) => {
  const endpoint = await getEndpoint(tenant, id);
  if (!endpoint) return false;
  const { error } = await supabase.from('webhook_endpoints').delete().eq('id', endpoint.id);
  if (error) throw new Error(error.message);
  return true;
};

const listDeliveries = async (tenant, endpointId, limit = 50) => {
  const endpoint = await getEndpoint(tenant, endpointId);
  if (!endpoint) return null;
  const { data, error } = await supabase
    .from('webhook_deliveries')
    .select('id, event_id, event, status, attempts, next_attempt_at, response_code, response_body, error, duration_ms, delivered_at, created_at, payload')
    .eq('endpoint_id', endpoint.id)
    .order('created_at', { ascending: false })
    .limit(Math.min(Number(limit) || 50, 200));
  if (error) throw new Error(error.message);
  return data || [];
};

// ---------------------------------------------------------------------------
// Emitting and delivering
// ---------------------------------------------------------------------------

const insertDeliveries = async (tenant, endpoints, event, data, status = 'pending') => {
  const eventId = crypto.randomUUID();
  const createdAt = now();
  const payload = { id: eventId, event, created_at: createdAt, data };
  const rows = endpoints.map((e) => ({
    endpoint_id: e.id,
    user_uuid: tenant,
    event_id: eventId,
    event,
    payload,
    status,
    next_attempt_at: createdAt
  }));
  const { data: inserted, error } = await supabase.from('webhook_deliveries').insert(rows).select();
  if (error) throw new Error(error.message);
  return inserted || [];
};

/**
 * Record an event for the brand's subscribed endpoints. Never throws and
 * never waits for the HTTP calls: callers' work must not depend on it.
 */
const emit = async (tenant, event, data) => {
  try {
    if (!tenant || !EVENTS.includes(event)) return 0;
    const { data: endpoints, error } = await supabase
      .from('webhook_endpoints')
      .select('id, events, active')
      .eq('user_uuid', tenant)
      .eq('active', true);
    if (error) throw new Error(error.message);
    const targets = (endpoints || []).filter((e) => (e.events || []).includes(event));
    if (!targets.length) return 0;
    await insertDeliveries(tenant, targets, event, data);
    kick();
    return targets.length;
  } catch (error) {
    console.error(`❌ Webhook event ${event} for ${tenant} not recorded:`, error.message);
    return 0;
  }
};

/** Queue a sample event to one endpoint (settings page "Send test"). */
const sendTest = async (tenant, id) => {
  const endpoint = await getEndpoint(tenant, id);
  if (!endpoint) return null;
  // Inserted as 'delivering' so the background worker leaves it alone
  const [delivery] = await insertDeliveries(tenant, [endpoint], 'test', {
    message: 'This is a test event from your WhatsApp automation dashboard.'
  }, 'delivering');
  // Deliver right away so the page can show the result
  await deliver(delivery, endpoint);
  const { data } = await supabase.from('webhook_deliveries').select('*').eq('id', delivery.id).single();
  return data;
};

const disableEndpoint = async (endpoint, reason) => {
  await supabase.from('webhook_endpoints').update({ active: false, disabled_reason: reason }).eq('id', endpoint.id);
  await supabase
    .from('webhook_deliveries')
    .update({ status: 'failed', error: 'Not sent: the webhook URL was switched off' })
    .eq('endpoint_id', endpoint.id)
    .eq('status', 'pending');
  console.warn(`🔌 Webhook ${endpoint.url} (${endpoint.user_uuid}) switched off: ${reason}`);
};

/** One attempt at one delivery. `endpoint` is the full row (with secret). */
const deliver = async (delivery, endpoint) => {
  const attempt = (delivery.attempts || 0) + 1;
  const body = JSON.stringify(delivery.payload);
  let result = null;
  let failure = null;

  if (!endpoint || !endpoint.active) {
    failure = 'The webhook URL is switched off';
  } else {
    try {
      const secret = decryptSecret(endpoint.secret_encrypted);
      result = await post(endpoint.url, {
        'X-Signature': sign(secret, body),
        'X-Event': delivery.event,
        'X-Delivery-Id': delivery.id,
        'X-Timestamp': String(Math.floor(Date.now() / 1000))
      }, body);
      if (result.status < 200 || result.status >= 300) failure = `HTTP ${result.status}`;
    } catch (error) {
      failure = error.code === 'EPRIVATE' ? error.message : `${error.code || 'Error'}: ${error.message}`;
    }
  }

  const base = {
    attempts: attempt,
    response_code: result?.status ?? null,
    response_body: result?.body ?? null,
    duration_ms: result?.durationMs ?? null
  };

  if (!failure) {
    await supabase.from('webhook_deliveries').update({ ...base, status: 'succeeded', error: null, delivered_at: now() }).eq('id', delivery.id);
    await supabase.from('webhook_endpoints').update({ consecutive_failures: 0, last_success_at: now() }).eq('id', endpoint.id);
    return 'succeeded';
  }

  // Test events aren't retried: the page shows the result straight away
  const giveUp = attempt >= MAX_ATTEMPTS || delivery.event === 'test' || !endpoint?.active;
  await supabase.from('webhook_deliveries').update({
    ...base,
    error: failure.slice(0, 500),
    status: giveUp ? 'failed' : 'pending',
    next_attempt_at: giveUp ? delivery.next_attempt_at : new Date(Date.now() + RETRY_DELAYS_MS[attempt - 1]).toISOString()
  }).eq('id', delivery.id);

  if (endpoint?.active) {
    await supabase.from('webhook_endpoints')
      .update({ consecutive_failures: (endpoint.consecutive_failures || 0) + 1, last_failure_at: now() })
      .eq('id', endpoint.id);
    if (giveUp && delivery.event !== 'test') {
      const lastGood = new Date(endpoint.last_success_at || endpoint.created_at).getTime();
      if (Date.now() - lastGood > DISABLE_AFTER_MS) {
        await disableEndpoint(endpoint, 'Switched off automatically: deliveries kept failing for over a day');
      }
    }
  }
  return giveUp ? 'failed' : 'retry';
};

let running = false;
let timer = null;

const tick = async () => {
  if (running) return;
  running = true;
  try {
    const { data: due, error } = await supabase
      .from('webhook_deliveries')
      .select('*')
      .eq('status', 'pending')
      .lte('next_attempt_at', now())
      .order('next_attempt_at', { ascending: true })
      .limit(BATCH);
    if (error) throw new Error(error.message);
    const endpoints = new Map();
    await Promise.all((due || []).map(async (delivery) => {
      // Claim it so overlapping workers don't send it twice
      const { data: claimed } = await supabase
        .from('webhook_deliveries')
        .update({ status: 'delivering' })
        .eq('id', delivery.id)
        .eq('status', 'pending')
        .select();
      if (!claimed?.length) return;
      if (!endpoints.has(delivery.endpoint_id)) {
        endpoints.set(delivery.endpoint_id, supabase.from('webhook_endpoints').select('*').eq('id', delivery.endpoint_id).maybeSingle().then((r) => r.data));
      }
      const endpoint = await endpoints.get(delivery.endpoint_id);
      try {
        await deliver(delivery, endpoint);
      } catch (err) {
        console.error(`❌ Webhook delivery ${delivery.id}:`, err.message);
        await supabase.from('webhook_deliveries').update({ status: 'pending' }).eq('id', delivery.id);
      }
    }));
  } catch (error) {
    console.error('❌ Webhook worker:', error.message);
  } finally {
    running = false;
  }
};

const kick = () => setImmediate(() => tick().catch(() => {}));

/** Start the worker. Deliveries cut off by a restart are sent again (receivers dedupe by event id). */
const startWorker = async () => {
  if (timer) return;
  try {
    await supabase.from('webhook_deliveries').update({ status: 'pending' }).eq('status', 'delivering');
  } catch (error) {
    console.error('❌ Webhook recovery:', error.message);
  }
  timer = setInterval(() => tick().catch(() => {}), TICK_MS);
  timer.unref();
};

const stopWorker = () => {
  if (timer) clearInterval(timer);
  timer = null;
};

module.exports = {
  EVENTS,
  RETRY_DELAYS_MS,
  MAX_ATTEMPTS,
  emit,
  sendTest,
  listEndpoints,
  createEndpoint,
  updateEndpoint,
  rotateSecret,
  deleteEndpoint,
  listDeliveries,
  validateUrl,
  isPrivateAddress,
  safeLookup,
  sign,
  tick,
  startWorker,
  stopWorker
};
