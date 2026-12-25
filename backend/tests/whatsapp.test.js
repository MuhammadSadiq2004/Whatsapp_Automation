// real backend + in-memory Postgres + fake Meta Graph API.
const { finish } = require('./isolate');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3998;
const BASE = `http://127.0.0.1:${PORT}`;
const APP_SECRET = 'test-app-secret-123';
const VERIFY_TOKEN = 'verify-me-please';
const GOOD_TOKEN = 'EAAG-good-token-for-tests-0123456789';
const PHONE_ID_A = '1065403522429';
const PHONE_ID_B = '2222222222222';

// ---------------- fake Meta Graph API ----------------
const graphCalls = [];
let outCounter = 0;
let flakyFailuresLeft = 1;
const graph = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const json = body ? JSON.parse(body) : null;
    graphCalls.push({ method: req.method, url: req.url, auth: req.headers.authorization, body: json });
    const send = (status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.headers.authorization !== `Bearer ${GOOD_TOKEN}`) {
      return send(401, { error: { message: 'Invalid OAuth access token.', type: 'OAuthException', code: 190 } });
    }
    const m = req.url.match(/^\/v25\.0\/(\d+)(\/messages)?/);
    if (!m) return send(404, { error: { message: 'Unknown path', code: 100 } });
    if (req.method === 'GET') return send(200, { display_phone_number: '+1 555-0100', verified_name: 'Test Pharmacy', id: m[1] });
    if (req.url.endsWith('/subscribed_apps')) {
      return m[1] === '999000999' ? send(403, { error: { message: 'No permission', code: 200 } }) : send(200, { success: true });
    }
    if (json.status === 'read') return send(200, { success: true });
    if (json.to === '19990000000') return send(400, { error: { message: 'Re-engagement message', code: 131047 } });
    if (json.to === '15550009999' && flakyFailuresLeft > 0) { flakyFailuresLeft--; return send(500, { error: { message: 'Temporary', code: 1 } }); }
    outCounter++;
    return send(200, { messaging_product: 'whatsapp', contacts: [{ input: json.to, wa_id: json.to }], messages: [{ id: `wamid.OUT${outCounter}` }] });
  });
});

// ---------------- test helpers ----------------
let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 5000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = await fn(); if (v) return v; await sleep(50); }
  return fn();
};

(async () => {
  await new Promise((r) => graph.listen(0, '127.0.0.1', r));

  Object.assign(process.env, {
    PORT: String(PORT),
    JWT_SECRET: 'jwt-test-secret-'.padEnd(48, 'z'),
    SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused',
    WHATSAPP_APP_SECRET: APP_SECRET,
    WHATSAPP_VERIFY_TOKEN: VERIFY_TOKEN,
    TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    WHATSAPP_GRAPH_BASE_URL: `http://127.0.0.1:${graph.address().port}`,
    WHATSAPP_GRAPH_VERSION: 'v25.0',
  });

  // Swap in the fake database and an echo bot before the backend loads
  const fake = createFakeSupabase([
    path.join(backend, 'migrations', '001_initial_schema.sql'),
    path.join(backend, 'migrations', '002_whatsapp_cloud_api.sql'),
    path.join(backend, 'migrations', '003_structured_bot.sql'),
    path.join(backend, 'migrations', '004_tickets.sql'),
    path.join(backend, 'migrations', '005_campaigns.sql'),
    path.join(backend, 'migrations', '006_webhooks.sql'),
  ]);
  await fake.ready;
  const stub = (rel, exportsObj) => {
    const file = require.resolve(path.join(backend, rel));
    const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exportsObj;
    require.cache[file] = m;
  };
  stub('config/supabase.js', fake.client);
  stub('services/botService.js', {
    generateReply: async ({ body }) => {
      if (body === 'QUOTA') { const e = new Error('quota'); e.isQuotaError = true; throw e; }
      if (body === 'LONG') return { text: ('word '.repeat(1100)).trim(), intent: 'general', sentiment: 'neutral' };
      return { text: `Echo: ${body}`, intent: 'general', sentiment: 'neutral' };
    },
  });

  require(path.join(backend, 'server.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await sleep(100); } }

  const jwt = require('jsonwebtoken');
  const tokenFor = (email) => jwt.sign({ sub: '1', email, role: 'owner' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
  const A = 'brand-a@example.com', B = 'brand-b@example.com';
  const api = async (method, url, { token, body, headers = {}, raw } = {}) => {
    const h = { ...headers };
    if (token) h.Authorization = `Bearer ${token}`;
    if (body !== undefined || raw !== undefined) h['Content-Type'] = 'application/json';
    const res = await fetch(BASE + url, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch {}
    return { status: res.status, json, text };
  };
  const sign = (raw, secret = APP_SECRET) => 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');
  const postWebhook = (payload, signature) => {
    const raw = JSON.stringify(payload);
    return api('POST', '/api/webhook/whatsapp', { raw, headers: { 'X-Hub-Signature-256': signature ?? sign(raw) } });
  };
  const q = async (sql, params = []) => (await fake.db.query(sql, params)).rows;
  const textMsg = (phoneNumberId, from, id, text, name = 'Ayesha') => ({
    object: 'whatsapp_business_account',
    entry: [{ id: 'WABA1', changes: [{ field: 'messages', value: {
      messaging_product: 'whatsapp',
      metadata: { display_phone_number: '15550100', phone_number_id: phoneNumberId },
      contacts: [{ profile: { name }, wa_id: from }],
      messages: [{ from, id, timestamp: '1766200000', type: 'text', text: { body: text } }],
    } }] }],
  });
  const statusMsg = (phoneNumberId, id, status, extra = {}) => ({
    object: 'whatsapp_business_account',
    entry: [{ id: 'WABA1', changes: [{ field: 'messages', value: {
      messaging_product: 'whatsapp',
      metadata: { phone_number_id: phoneNumberId },
      statuses: [{ id, status, timestamp: String(1766200000 + Object.keys(extra).length), recipient_id: '923001234567', ...extra }],
    } }] }],
  });

  try {
    // ---------- connecting a number ----------
    let r = await api('GET', `/api/whatsapp/${A}/cloud`, { token: tokenFor(A) });
    check('GET cloud account: not connected, server setup complete',
      r.status === 200 && r.json.data.connected === false && r.json.data.setup.app_secret_configured && r.json.data.setup.encryption_configured && r.json.data.setup.verify_token_configured, r.json);

    r = await api('GET', `/api/whatsapp/${A}/cloud`);
    check('GET cloud account without login -> 401', r.status === 401, r.status);

    r = await api('PUT', `/api/whatsapp/${A}/cloud`, { token: tokenFor(B), body: {} });
    check("brand B can't edit brand A's number -> 403", r.status === 403, r.status);

    r = await api('PUT', `/api/whatsapp/${A}/cloud`, { token: tokenFor(A), body: { phone_number_id: 'abc', access_token: 'short' } });
    check('invalid form -> 400 with field errors', r.status === 400 && r.json.errors.length === 2, r.json);

    r = await api('PUT', `/api/whatsapp/${A}/cloud`, { token: tokenFor(A), body: { phone_number_id: PHONE_ID_A, access_token: 'EAAG-wrong-token-xxxxxxxxxxxxxxxx' } });
    check('token Meta rejects -> 400, nothing saved', r.status === 400 && /Meta rejected/.test(r.json.message) && (await q('SELECT 1 FROM whatsapp_accounts')).length === 0, r.json);

    r = await api('PUT', `/api/whatsapp/${A}/cloud`, { token: tokenFor(A), body: { phone_number_id: PHONE_ID_A, waba_id: '102290129340398', access_token: GOOD_TOKEN } });
    check('valid credentials -> connected with details from Meta',
      r.status === 200 && r.json.data.account.display_phone_number === '+1 555-0100' && r.json.data.account.verified_name === 'Test Pharmacy', r.json);
    check('access token never returned to the browser', !r.text.includes(GOOD_TOKEN) && !('access_token_encrypted' in r.json.data.account), r.text);

    const subscribed = () => graphCalls.filter((c) => c.method === 'POST' && c.url.endsWith('/subscribed_apps')).map((c) => c.url);
    check('Meta is asked to deliver its messages', r.json.warning === null && subscribed().join() === '/v25.0/102290129340398/subscribed_apps', subscribed());

    const put = (waba_id) => api('PUT', `/api/whatsapp/${A}/cloud`, { token: tokenFor(A), body: { phone_number_id: PHONE_ID_A, waba_id, access_token: GOOD_TOKEN } });
    r = await put(undefined);
    check('a new token without the business account ID keeps the saved one',
      r.json.data.account.waba_id === '102290129340398' && r.json.warning === null && subscribed().length === 2, r.json);
    r = await put('999000999');
    check('Meta refuses delivery -> connected, with a warning', r.status === 200 && r.json.data.connected && /No permission/.test(r.json.warning), r.json);
    await put('102290129340398');

    const [row] = await q('SELECT * FROM whatsapp_accounts');
    check('token stored encrypted, not in plain text', row.access_token_encrypted.startsWith('v1:') && !row.access_token_encrypted.includes(GOOD_TOKEN), row.access_token_encrypted);
    const { decryptSecret } = require(path.join(backend, 'config', 'crypto.js'));
    check('stored token decrypts back to the original', decryptSecret(row.access_token_encrypted) === GOOD_TOKEN);

    r = await api('PUT', `/api/whatsapp/${B}/cloud`, { token: tokenFor(B), body: { phone_number_id: PHONE_ID_A, access_token: GOOD_TOKEN } });
    check("brand B can't take brand A's number -> 409", r.status === 409, `${r.status} ${r.text}`);

    // ---------- webhook handshake ----------
    r = await api('GET', `/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=${VERIFY_TOKEN}&hub.challenge=987654`);
    check('webhook handshake with right token -> challenge', r.status === 200 && r.text === '987654', `${r.status} ${r.text}`);
    r = await api('GET', '/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=1');
    check('webhook handshake with wrong token -> 403', r.status === 403, r.status);

    // ---------- signature checks ----------
    const hello = textMsg(PHONE_ID_A, '923001234567', 'wamid.IN1', 'hello');
    r = await postWebhook(hello, '');
    check('webhook without signature -> 401', r.status === 401, r.status);
    r = await postWebhook(hello, sign(JSON.stringify(hello), 'wrong-secret'));
    check('webhook signed with wrong secret -> 401', r.status === 401, r.status);
    const raw = JSON.stringify(hello);
    r = await api('POST', '/api/webhook/whatsapp', { raw: raw.replace('hello', 'HELLO'), headers: { 'X-Hub-Signature-256': sign(raw) } });
    check('webhook body changed after signing -> 401', r.status === 401, r.status);
    check('rejected webhooks stored nothing', (await q('SELECT 1 FROM chatbot_messages')).length === 0);

    // ---------- the done-when test: message in, stored for the right brand, echo reply out ----------
    const t0 = Date.now();
    r = await postWebhook(hello);
    check('signed webhook answered 200 straight away', r.status === 200 && Date.now() - t0 < 1000, `${r.status} in ${Date.now() - t0}ms`);
    const sendCall = await waitFor(() => graphCalls.find((c) => c.method === 'POST' && c.body?.type === 'text' && c.body.to === '923001234567'));
    check('echo reply sent to the customer through the Graph API',
      sendCall && sendCall.url === `/v25.0/${PHONE_ID_A}/messages` && sendCall.body.text.body === 'Echo: hello' && sendCall.auth === `Bearer ${GOOD_TOKEN}`, sendCall);
    check('customer message marked as read', !!(await waitFor(() => graphCalls.find((c) => c.body?.status === 'read' && c.body.message_id === 'wamid.IN1'))));
    const msgs = await waitFor(async () => { const m = await q(`SELECT * FROM chatbot_messages ORDER BY created_at`); return m.length === 2 && m[1].status === 'sent' ? m : null; });
    check('incoming message stored for brand A with its WhatsApp id',
      msgs && msgs[0].user_uuid === A && msgs[0].direction === 'incoming' && msgs[0].external_id === 'wamid.IN1' && msgs[0].provider === 'cloud_api', msgs);
    check('reply stored as sent with the id Meta returned', msgs && msgs[1].direction === 'outgoing' && msgs[1].external_id === 'wamid.OUT1' && msgs[1].body === 'Echo: hello', msgs && msgs[1]);
    const [conv] = await q('SELECT * FROM chatbot_conversations');
    check("conversation saved with the customer's WhatsApp name and 24h-window time", conv.user_uuid === A && conv.contact_name === 'Ayesha' && conv.last_inbound_at, conv);

    // ---------- duplicates ----------
    const before = graphCalls.length;
    r = await postWebhook(hello);
    await sleep(400);
    check('same message delivered twice: stored once, answered once',
      r.status === 200 && (await q('SELECT 1 FROM chatbot_messages')).length === 2 && graphCalls.length === before, `${graphCalls.length - before} extra calls`);

    // ---------- delivery receipts ----------
    await postWebhook(statusMsg(PHONE_ID_A, 'wamid.OUT1', 'delivered'));
    await waitFor(async () => (await q(`SELECT status FROM chatbot_messages WHERE external_id='wamid.OUT1'`))[0].status === 'delivered');
    await postWebhook(statusMsg(PHONE_ID_A, 'wamid.OUT1', 'read'));
    await waitFor(async () => (await q(`SELECT status FROM chatbot_messages WHERE external_id='wamid.OUT1'`))[0].status === 'read');
    await postWebhook(statusMsg(PHONE_ID_A, 'wamid.OUT1', 'delivered'));
    await sleep(300);
    check('receipts: sent -> delivered -> read, and a late "delivered" does not go backwards',
      (await q(`SELECT status FROM chatbot_messages WHERE external_id='wamid.OUT1'`))[0].status === 'read');

    // ---------- other message types and failures ----------
    await postWebhook({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
      metadata: { phone_number_id: PHONE_ID_A }, contacts: [{ wa_id: '923001234567', profile: { name: 'Ayesha' } }],
      messages: [{ from: '923001234567', id: 'wamid.IMG1', type: 'image', image: { id: 'media1' } }] } }] }] });
    const imgReply = await waitFor(() => graphCalls.find((c) => c.body?.type === 'text' && /only read text/.test(c.body.text.body)));
    check('image message gets the "text only" reply', !!imgReply);

    await postWebhook(textMsg(PHONE_ID_A, '923001234567', 'wamid.Q1', 'QUOTA'));
    check('AI over quota -> customer gets the "busy" reply',
      !!(await waitFor(() => graphCalls.find((c) => c.body?.type === 'text' && /many requests/.test(c.body.text.body)))));

    await postWebhook(textMsg(PHONE_ID_A, '923001234567', 'wamid.L1', 'LONG'));
    const longParts = await waitFor(async () => { const m = await q(`SELECT body FROM chatbot_messages WHERE direction='outgoing' AND body LIKE 'word%' ORDER BY created_at`); return m.length === 2 ? m : null; });
    check('reply over 4096 characters is split into 2 messages', longParts && longParts.every((m) => m.body.length <= 4096), longParts && longParts.map((m) => m.body.length));

    await postWebhook(textMsg(PHONE_ID_A, '19990000000', 'wamid.W1', 'old customer'));
    const windowFail = await waitFor(async () => (await q(`SELECT * FROM chatbot_messages WHERE body='Echo: old customer' AND status='failed'`))[0]);
    check('reply outside the 24h window stored as failed with a clear reason', windowFail && /24-hour/.test(windowFail.error), windowFail);

    await postWebhook(textMsg(PHONE_ID_A, '15550009999', 'wamid.F1', 'flaky'));
    const flaky = await waitFor(async () => (await q(`SELECT * FROM chatbot_messages WHERE body='Echo: flaky' AND status='sent'`))[0]);
    check('Meta 500 error is retried and the reply still goes out', !!flaky, flaky);

    // ---------- routing ----------
    const count = (await q('SELECT 1 FROM chatbot_messages')).length;
    await postWebhook(textMsg(PHONE_ID_B, '923001111111', 'wamid.X1', 'who am I talking to'));
    await sleep(400);
    check('message to an unknown number is ignored', (await q('SELECT 1 FROM chatbot_messages')).length === count);
    check('nothing was ever stored under brand B', (await q(`SELECT 1 FROM chatbot_messages WHERE user_uuid=$1`, [B])).length === 0);

    // ---------- Baileys goes through the same path ----------
    const whatsappService = require(path.join(backend, 'services', 'whatsappService.js'));
    const sentViaBaileys = [];
    whatsappService.sendMessage = async (tenant, to, text) => { sentViaBaileys.push({ tenant, to, text }); return { externalId: 'BAILEYS1' }; };
    const messagingService = require(path.join(backend, 'services', 'messagingService.js'));
    await messagingService.handleInbound({ tenant: B, provider: 'baileys', contactPhone: '923002222222', contactName: 'Bilal', replyTo: '923002222222@s.whatsapp.net', body: 'hi from qr', externalId: 'B-IN-1' });
    const bRows = await q(`SELECT direction, provider, external_id, status FROM chatbot_messages WHERE user_uuid=$1 ORDER BY created_at`, [B]);
    check('Baileys message: stored and answered on the same QR session',
      sentViaBaileys.length === 1 && sentViaBaileys[0].to === '923002222222@s.whatsapp.net' && sentViaBaileys[0].text === 'Echo: hi from qr' &&
      bRows.length === 2 && bRows[1].provider === 'baileys' && bRows[1].external_id === 'BAILEYS1' && bRows[1].status === 'sent', { sentViaBaileys, bRows });
    check('Baileys: groups, status updates and channels are skipped',
      whatsappService.isPersonalChat('923001234567@s.whatsapp.net') && whatsappService.isPersonalChat('1234567890@lid') &&
      !whatsappService.isPersonalChat('1203630@g.us') && !whatsappService.isPersonalChat('status@broadcast') && !whatsappService.isPersonalChat('123@newsletter'));
    check('splitText keeps short text whole', messagingService.splitText('hi there').length === 1);

    // ---------- disconnecting ----------
    r = await api('DELETE', `/api/whatsapp/${A}/cloud`, { token: tokenFor(A) });
    check('disconnect -> 200', r.status === 200, r.status);
    const afterDisconnect = (await q('SELECT 1 FROM chatbot_messages')).length;
    await postWebhook(textMsg(PHONE_ID_A, '923001234567', 'wamid.AFTER', 'still there?'));
    await sleep(400);
    check('after disconnecting, messages to that number are ignored', (await q('SELECT 1 FROM chatbot_messages')).length === afterDisconnect);
    r = await api('DELETE', `/api/whatsapp/${A}/cloud`, { token: tokenFor(A) });
    check('disconnecting again -> 404', r.status === 404, r.status);
  } catch (e) {
    console.error(e);
    failures++;
  }

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})();
