// outgoing webhooks (signing, events, retries, auto switch-off, URL safety).
const { finish } = require('./isolate');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3993;
const BASE = `http://127.0.0.1:${PORT}`;
const APP_SECRET = 'phase6-app-secret';
const GOOD_TOKEN = 'EAAG-phase6-token-0123456789abcdef';
const PHONE_ID = '5550006666';

// ---------------- fake Meta Graph API ----------------
const texts = [];
let outCounter = 0;
const graph = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const json = body ? JSON.parse(body) : null;
    const send = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.method === 'GET') return send(200, { display_phone_number: '+1 555-0666', verified_name: 'Brand A' });
    if (json.status === 'read') return send(200, { success: true });
    if (json.text) texts.push({ to: json.to, text: json.text.body });
    return send(200, { messages: [{ id: `wamid.P6OUT${++outCounter}` }] });
  });
});

// ---------------- the brand's own system (webhook receiver) ----------------
const received = []; // { path, headers, raw, json }
let failMode = 500;  // what /fail answers
const receiver = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => {
    const entry = { path: req.url, headers: req.headers, raw, json: raw ? JSON.parse(raw) : null };
    if (req.url === '/redirect') { res.writeHead(302, { Location: '/ok' }); return res.end(); }
    if (req.url === '/slow') return setTimeout(() => { res.writeHead(200); res.end('late'); }, 12000);
    received.push(entry);
    if (req.url === '/fail') { res.writeHead(failMode); return res.end(failMode === 200 ? 'ok now' : 'boom'); }
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('thanks');
  });
});

// ---------------- fake Gemini (real bot logic runs) ----------------
const fakeGemini = {
  generateStructured: async ({ prompt }) => {
    const msg = (prompt.match(/<customer_message>\n([\s\S]*?)\n<\/customer_message>/) || [])[1] || '';
    const ref = (prompt.match(/^(P\d+) \| Widget/m) || [])[1];
    if (msg === 'I want 2 widgets') return { intent: 'order', sentiment: 'positive', reply: 'ok', order_items: [{ product_ref: ref, quantity: 2 }] };
    if (msg === 'refund please, it broke') {
      return { intent: 'complaint', sentiment: 'negative', reply: 'Sorry!', complaint: { category: 'payment_refund', summary: 'Broken item, wants refund', severity: 'medium', needs_human: false } };
    }
    return { intent: 'other', sentiment: 'neutral', reply: `Bot: ${msg}` };
  },
};
const fakeRag = { retrieveContext: async () => ({ context: 'Refunds within 7 days.', chunks: [], found: true }) };

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await new Promise((r) => graph.listen(0, '127.0.0.1', r));
  await new Promise((r) => receiver.listen(0, '127.0.0.1', r));
  const HOOK = `http://127.0.0.1:${receiver.address().port}`;
  Object.assign(process.env, {
    PORT: String(PORT),
    JWT_SECRET: 'jwt-phase6-secret-'.padEnd(48, 'w'),
    SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused',
    WHATSAPP_APP_SECRET: APP_SECRET, WHATSAPP_VERIFY_TOKEN: 'v',
    TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    WHATSAPP_GRAPH_BASE_URL: `http://127.0.0.1:${graph.address().port}`,
    FRONTEND_URL: 'http://localhost:3000',
    WEBHOOK_ALLOW_PRIVATE_URLS: 'true',
  });
  const fake = createFakeSupabase(['001_initial_schema', '002_whatsapp_cloud_api', '003_structured_bot', '004_tickets', '005_campaigns', '006_webhooks']
    .map((f) => path.join(backend, 'migrations', `${f}.sql`)));
  await fake.ready;
  const stub = (rel, exportsObj) => {
    const file = require.resolve(path.join(backend, rel));
    const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exportsObj;
    require.cache[file] = m;
  };
  stub('config/supabase.js', fake.client);
  stub('services/geminiService.js', fakeGemini);
  stub('services/ragService.js', fakeRag);

  require(path.join(backend, 'server.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await sleep(100); } }
  const webhookService = require(path.join(backend, 'services', 'webhookService.js'));

  const jwt = require('jsonwebtoken');
  const tokenFor = (email) => jwt.sign({ sub: '1', email, role: 'owner' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '2h' });
  const A = 'brand-a@example.com', B = 'brand-b@example.com';
  const q = async (sql, params = []) => (await fake.db.query(sql, params)).rows;
  const api = async (method, url, { token = tokenFor(A), body } = {}) => {
    const headers = { Authorization: `Bearer ${token}` };
    if (body) headers['Content-Type'] = 'application/json';
    const res = await fetch(BASE + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  let n = 0;
  const say = async (from, text) => {
    const before = texts.length;
    const raw = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
      metadata: { phone_number_id: PHONE_ID }, contacts: [{ wa_id: from, profile: { name: 'Ayesha' } }],
      messages: [{ from, id: `wamid.IN6${++n}`, type: 'text', text: { body: text } }] } }] }] });
    const sig = 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(raw).digest('hex');
    await fetch(`${BASE}/api/webhook/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig }, body: raw });
    for (let i = 0; i < 100 && texts.length === before; i++) await sleep(30);
    await sleep(80);
    return texts.slice(before).map((t) => t.text).join('\n');
  };
  const waitFor = async (fn, ms = 6000) => {
    for (let i = 0; i < ms / 50; i++) { const v = await fn(); if (v) return v; await sleep(50); }
    return null;
  };
  const got = (pathName, event) => received.filter((r) => r.path === pathName && (!event || r.json.event === event));
  const verifySig = (entry, secret) => entry.headers['x-signature'] === 'sha256=' + crypto.createHmac('sha256', secret).update(entry.raw).digest('hex');

  try {
    await api('PUT', `/api/whatsapp/${A}/cloud`, { body: { phone_number_id: PHONE_ID, access_token: GOOD_TOKEN } });

    // ---------- URL safety ----------
    process.env.WEBHOOK_ALLOW_PRIVATE_URLS = 'false';
    for (const [url, why] of [
      ['http://example.com/hook', 'plain http'], ['https://localhost/hook', 'localhost'], ['https://10.1.2.3/hook', 'private 10.x'],
      ['https://169.254.169.254/latest/meta-data', 'cloud metadata address'], ['https://[::1]/hook', 'IPv6 loopback'],
      ['https://[::ffff:127.0.0.1]/hook', 'IPv4-mapped loopback'], ['https://user:pw@example.com/hook', 'credentials in URL'],
      ['not a url', 'not a URL'], ['https://db.internal/hook', '.internal name'],
    ]) {
      const r = await api('POST', `/api/webhooks/${A}`, { body: { url, events: ['order.created'] } });
      check(`refused: ${why}`, r.status === 400, r.json);
    }
    check('public https URL accepted by the check', webhookService.validateUrl('https://hooks.example.com/x#frag') === 'https://hooks.example.com/x');
    check('private address list', ['127.0.0.1', '10.0.0.5', '172.20.1.1', '192.168.1.1', '169.254.1.1', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '0.0.0.0'].every(webhookService.isPrivateAddress) &&
      !['8.8.8.8', '1.1.1.1', '2606:4700::1111', '172.32.0.1'].some(webhookService.isPrivateAddress));

    // Refused at send time too (e.g. a name that now points inside)
    const sneaky = (await q(`INSERT INTO webhook_endpoints (user_uuid, url, secret_encrypted, events) VALUES ($1, 'https://localhost:1/x', $2, '{order.created}') RETURNING *`,
      [B, require(path.join(backend, 'config', 'crypto.js')).encryptSecret('s')]))[0];
    let d = await webhookService.sendTest(B, sneaky.id);
    check('send time: hostname resolving to a private address is refused', d.status === 'failed' && /private address/.test(d.error), d);
    await q(`UPDATE webhook_endpoints SET url = $1 WHERE id = $2`, [`${HOOK}/ok`, sneaky.id]);
    d = await webhookService.sendTest(B, sneaky.id);
    check('send time: private IP literal is refused', d.status === 'failed' && /private address/.test(d.error) && got('/ok').length === 0, d);
    process.env.WEBHOOK_ALLOW_PRIVATE_URLS = 'true';

    // ---------- create ----------
    let r = await api('POST', `/api/webhooks/${A}`, { body: { url: `${HOOK}/ok`, events: [] } });
    check('refused: no events', r.status === 400);
    r = await api('POST', `/api/webhooks/${A}`, { body: { url: `${HOOK}/ok`, events: ['order.exploded'] } });
    check('refused: unknown event', r.status === 400 && /order.exploded/.test(r.json.message));

    const ALL = ['message.received', 'order.created', 'order.status_changed', 'ticket.created', 'ticket.escalated', 'ticket.resolved', 'contact.opted_out', 'contact.opted_in', 'campaign.completed'];
    r = await api('POST', `/api/webhooks/${A}`, { body: { url: `${HOOK}/ok`, events: ALL, description: 'CRM' } });
    const crm = r.json.data;
    let secret = crm.secret;
    check('endpoint created; signing secret shown once', r.status === 201 && /^whsec_[0-9a-f]{48}$/.test(secret), r.json);
    const stored = (await q(`SELECT secret_encrypted FROM webhook_endpoints WHERE id=$1`, [crm.id]))[0];
    check('secret stored encrypted, not as plain text', !stored.secret_encrypted.includes(secret) && stored.secret_encrypted.startsWith('v1:'));
    r = await api('GET', `/api/webhooks/${A}`);
    check('list never includes the secret; lists available events', r.status === 200 && !JSON.stringify(r.json.data).includes('whsec_') && r.json.events.length === 9, r.json);
    const ordersOnly = (await api('POST', `/api/webhooks/${A}`, { body: { url: `${HOOK}/orders`, events: ['order.created'] } })).json.data;

    // ---------- events ----------
    const C1 = '923006000001';
    await q(`INSERT INTO products (user_uuid, name, price, metadata) VALUES ($1, 'Widget', 250, '{"currency":"Rs."}')`, [A]);
    await say(C1, 'hello');
    const msgHook = await waitFor(() => got('/ok', 'message.received')[0]);
    check('message.received delivered with the customer message', msgHook && msgHook.json.data.message.body === 'hello' && msgHook.json.data.contact.phone === C1, msgHook?.json);
    check('signed with the endpoint secret over the exact body', msgHook && verifySig(msgHook, secret), msgHook?.headers);
    check('headers: X-Event, X-Delivery-Id, X-Timestamp; body has id, event, created_at',
      msgHook.headers['x-event'] === 'message.received' && /^[0-9a-f-]{36}$/.test(msgHook.headers['x-delivery-id']) &&
      Math.abs(Number(msgHook.headers['x-timestamp']) - Date.now() / 1000) < 30 && msgHook.json.id && msgHook.json.created_at, msgHook.headers);

    await say(C1, 'I want 2 widgets');
    await say(C1, 'YES');
    const orderHook = await waitFor(() => got('/ok', 'order.created')[0]);
    check('order.created with total and items', orderHook && Number(orderHook.json.data.total_price) === 500 && orderHook.json.data.items[0].name === 'Widget', orderHook?.json);
    const ordersHook = await waitFor(() => got('/orders')[0]);
    check('an endpoint only gets the events it chose', ordersHook && got('/orders').every((x) => x.json.event === 'order.created') && got('/orders').length === 1, got('/orders').map((x) => x.json.event));
    check('both endpoints got the same event id', ordersHook.json.id === orderHook.json.id && ordersHook.headers['x-delivery-id'] !== orderHook.headers['x-delivery-id']);

    r = await api('PATCH', `/api/orders/${orderHook.json.data.id}/status`, { body: { status: 'confirmed' } });
    const statusHook = await waitFor(() => got('/ok', 'order.status_changed')[0]);
    check('order.status_changed when the brand updates an order', r.status === 200 && statusHook?.json.data.status === 'confirmed', { r: r.json, statusHook: statusHook?.json });

    await say(C1, 'refund please, it broke');
    const created = await waitFor(() => got('/ok', 'ticket.created')[0]);
    const escalated = await waitFor(() => got('/ok', 'ticket.escalated')[0]);
    check('ticket.created and ticket.escalated for a refund complaint',
      created?.json.data.category === 'payment_refund' && escalated?.json.data.needs_human && /Refund/.test(escalated.json.data.escalation_reason), { created: created?.json, escalated: escalated?.json });
    r = await api('POST', `/api/inbox/${A}/tickets/${created.json.data.id}/resolve`, { body: { note: 'Refunded' } });
    const resolved = await waitFor(() => got('/ok', 'ticket.resolved')[0]);
    check('ticket.resolved when staff resolve it', resolved?.json.data.resolved_by === 'agent' && resolved.json.data.resolution_note === 'Refunded', resolved?.json);

    await say(C1, 'STOP');
    await say(C1, 'START');
    const out = await waitFor(() => got('/ok', 'contact.opted_out')[0]);
    const inn = await waitFor(() => got('/ok', 'contact.opted_in')[0]);
    check('contact.opted_out and contact.opted_in', out?.json.data.phone === C1 && out.json.data.reason === 'Replied STOP' && inn?.json.data.phone === C1, { out: out?.json, inn: inn?.json });

    const campId = (await q(`INSERT INTO campaigns (user_uuid, name, template_name, template_language, status, recipient_count) VALUES ($1,'Promo','summer_sale','en','sending',1) RETURNING id`, [A]))[0].id;
    await q(`INSERT INTO campaign_recipients (campaign_id, user_uuid, phone, status) VALUES ($1,$2,'923006000009','delivered')`, [campId, A]);
    const campHook = await waitFor(() => got('/ok', 'campaign.completed')[0], 8000);
    check('campaign.completed with its stats', campHook?.json.data.id === campId && campHook.json.data.stats.delivered === 1, campHook?.json);

    // ---------- a slow or broken receiver doesn't hold up the bot ----------
    const deadHook = (await api('POST', `/api/webhooks/${A}`, { body: { url: `${HOOK}/slow`, events: ['message.received'] } })).json.data;
    const t0 = Date.now();
    const reply = await say(C1, 'are you open today?');
    check('customer still gets the bot reply quickly while a receiver hangs', /Bot: are you open today/.test(reply) && Date.now() - t0 < 5000, { reply, ms: Date.now() - t0 });
    const slowDelivery = await waitFor(async () => (await q(`SELECT * FROM webhook_deliveries WHERE endpoint_id=$1 AND attempts=1`, [deadHook.id]))[0], 15000);
    check('a receiver that takes over 10s counts as failed and is retried later',
      slowDelivery && slowDelivery.status === 'pending' && /10s|ETIMEDOUT/.test(slowDelivery.error), slowDelivery);
    await api('DELETE', `/api/webhooks/${A}/${deadHook.id}`);
    check('deleting an endpoint removes its deliveries', (await q(`SELECT 1 FROM webhook_deliveries WHERE endpoint_id=$1`, [deadHook.id])).length === 0);

    // ---------- redirects are not followed ----------
    const redirect = (await api('POST', `/api/webhooks/${A}`, { body: { url: `${HOOK}/redirect`, events: ['order.created'] } })).json.data;
    const okBefore = got('/ok').length;
    r = await api('POST', `/api/webhooks/${A}/${redirect.id}/test`);
    check('redirect responses fail and are not followed', r.json.data.status === 'failed' && r.json.data.response_code === 302 && got('/ok').length === okBefore, r.json);
    await api('DELETE', `/api/webhooks/${A}/${redirect.id}`);

    // ---------- test button ----------
    r = await api('POST', `/api/webhooks/${A}/${crm.id}/test`);
    const testHook = got('/ok', 'test').at(-1);
    check('test event delivered at once; result returned', r.status === 200 && r.json.data.status === 'succeeded' && r.json.data.response_code === 200 &&
      r.json.data.response_body === 'thanks' && testHook && verifySig(testHook, secret), r.json);

    // ---------- rotate secret ----------
    r = await api('POST', `/api/webhooks/${A}/${crm.id}/rotate-secret`);
    const newSecret = r.json.data.secret;
    await api('POST', `/api/webhooks/${A}/${crm.id}/test`);
    const afterRotate = got('/ok', 'test').at(-1);
    check('rotated secret: new one shown once and used from now on', newSecret && newSecret !== secret && verifySig(afterRotate, newSecret) && !verifySig(afterRotate, secret));
    secret = newSecret;

    // ---------- retries, then switched off ----------
    const flaky = (await api('POST', `/api/webhooks/${A}`, { body: { url: `${HOOK}/fail`, events: ['contact.opted_out'] } })).json.data;
    await q(`UPDATE webhook_endpoints SET created_at = now() - interval '2 days' WHERE id=$1`, [flaky.id]);
    await say(C1, 'STOP');
    let fd = await waitFor(async () => (await q(`SELECT * FROM webhook_deliveries WHERE endpoint_id=$1 AND attempts=1`, [flaky.id]))[0]);
    const delayMin = (row) => Math.round((new Date(row.next_attempt_at) - new Date(row.updated_at)) / 60000);
    check('first failure: HTTP 500 recorded, retry in about 1 minute', fd && fd.status === 'pending' && fd.response_code === 500 && fd.response_body === 'boom' && delayMin(fd) === 1, fd);
    const delays = [];
    for (let attempt = 2; attempt <= 6; attempt++) {
      await q(`UPDATE webhook_deliveries SET next_attempt_at = now() - interval '1 second' WHERE id=$1`, [fd.id]);
      await webhookService.tick();
      fd = (await q(`SELECT * FROM webhook_deliveries WHERE id=$1`, [fd.id]))[0];
      if (fd.status === 'pending') delays.push(delayMin(fd));
    }
    check('retries back off: 5 min, 30 min, 2 h, 12 h, then gives up after 6 attempts',
      JSON.stringify(delays) === JSON.stringify([5, 30, 120, 720]) && fd.status === 'failed' && fd.attempts === 6, { delays, fd });
    const flakyRow = (await q(`SELECT * FROM webhook_endpoints WHERE id=$1`, [flaky.id]))[0];
    check('endpoint failing for over a day is switched off, with a reason', !flakyRow.active && /kept failing/.test(flakyRow.disabled_reason) && flakyRow.consecutive_failures === 6, flakyRow);
    await say(C1, 'START');
    await say(C1, 'STOP');
    await sleep(300);
    check('a switched-off endpoint gets no new deliveries', (await q(`SELECT 1 FROM webhook_deliveries WHERE endpoint_id=$1`, [flaky.id])).length === 1);

    failMode = 200;
    r = await api('PATCH', `/api/webhooks/${A}/${flaky.id}`, { body: { active: true } });
    check('turning it back on clears the failure count', r.json.data.active && r.json.data.consecutive_failures === 0 && !r.json.data.disabled_reason, r.json);
    r = await api('POST', `/api/webhooks/${A}/deliveries/${fd.id}/retry`);
    const redelivered = await waitFor(async () => (await q(`SELECT * FROM webhook_deliveries WHERE id=$1 AND status='succeeded'`, [fd.id]))[0]);
    check('a failed delivery can be sent again by hand', r.status === 200 && redelivered && redelivered.response_body === 'ok now', { r: r.json, redelivered });

    // A young endpoint that fails isn't switched off yet
    failMode = 503;
    const young = (await api('POST', `/api/webhooks/${A}`, { body: { url: `${HOOK}/fail`, events: ['order.status_changed'] } })).json.data;
    await api('PATCH', `/api/orders/${orderHook.json.data.id}/status`, { body: { status: 'processing' } });
    let yd = await waitFor(async () => (await q(`SELECT * FROM webhook_deliveries WHERE endpoint_id=$1 AND attempts=1`, [young.id]))[0]);
    for (let i = 0; i < 5; i++) {
      await q(`UPDATE webhook_deliveries SET next_attempt_at = now() - interval '1 second' WHERE id=$1`, [yd.id]);
      await webhookService.tick();
    }
    const youngRow = (await q(`SELECT active FROM webhook_endpoints WHERE id=$1`, [young.id]))[0];
    check('an endpoint created less than a day ago stays on after one failed delivery', youngRow.active);

    // ---------- deliveries log, edits, access ----------
    r = await api('GET', `/api/webhooks/${A}/${crm.id}/deliveries`);
    check('deliveries log lists events with response codes', r.status === 200 && r.json.data.length >= 8 && r.json.data.every((x) => x.status === 'succeeded' && x.response_code === 200), r.json.data?.slice(0, 2));
    r = await api('PATCH', `/api/webhooks/${A}/${crm.id}`, { body: { events: ['order.created'], url: `${HOOK}/ok?v=2` } });
    check('edit events and URL', r.status === 200 && JSON.stringify(r.json.data.events) === '["order.created"]' && r.json.data.url.endsWith('?v=2'), r.json);
    check("brand B can't list brand A's webhooks", (await api('GET', `/api/webhooks/${A}`, { token: tokenFor(B) })).status === 403);
    check("brand B can't change brand A's webhook", (await api('PATCH', `/api/webhooks/${B}/${crm.id}`, { token: tokenFor(B), body: { active: false } })).status === 404);
    check("brand B can't retry brand A's deliveries", (await api('POST', `/api/webhooks/${B}/deliveries/${fd.id}/retry`, { token: tokenFor(B) })).status === 404);
    for (let i = 0; i < 6; i++) await api('POST', `/api/webhooks/${A}`, { body: { url: `${HOOK}/ok?n=${i}`, events: ['order.created'] } });
    r = await api('POST', `/api/webhooks/${A}`, { body: { url: `${HOOK}/ok?n=x`, events: ['order.created'] } });
    check('at most 10 webhook URLs per brand', r.status === 400 && /at most 10/.test(r.json.message), r.json);

    // ---------- restart ----------
    await q(`UPDATE webhook_deliveries SET status='delivering' WHERE id=$1`, [msgHook.headers['x-delivery-id']]);
    webhookService.stopWorker();
    await webhookService.startWorker();
    check('after a restart, deliveries cut off mid-send are queued again',
      (await q(`SELECT status FROM webhook_deliveries WHERE id=$1`, [msgHook.headers['x-delivery-id']]))[0].status !== 'delivering');
  } catch (e) {
    console.error(e);
    failures++;
  }

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})();
