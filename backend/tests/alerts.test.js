// Alerts on the shop owner's phone: the encryption, signing a device up, and
// what is sent when an order arrives or a customer needs a person.
const { finish } = require('./isolate');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3971;
const BASE = `http://127.0.0.1:${PORT}`;
let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bytes = (text) => Buffer.from(text, 'base64url');

/** A made-up browser: its keys, and reading what was sent to it. */
const newBrowser = (endpoint) => {
  const ecdh = crypto.createECDH('prime256v1');
  const pub = ecdh.generateKeys();
  const auth = crypto.randomBytes(16);
  const hkdf = (secret, salt, info, n) => Buffer.from(crypto.hkdfSync('sha256', secret, salt, info, n));
  return {
    subscription: { endpoint, keys: { p256dh: pub.toString('base64url'), auth: auth.toString('base64url') } },
    read: (body) => {
      const salt = body.subarray(0, 16), sender = body.subarray(21, 86), data = body.subarray(86);
      const secret = hkdf(ecdh.computeSecret(sender), auth, Buffer.concat([Buffer.from('WebPush: info\0'), pub, sender]), 32);
      const plain = crypto.createDecipheriv('aes-128-gcm', hkdf(secret, salt, 'Content-Encoding: aes128gcm\0', 16), hkdf(secret, salt, 'Content-Encoding: nonce\0', 12));
      plain.setAuthTag(data.subarray(-16));
      return JSON.parse(Buffer.concat([plain.update(data.subarray(0, -16)), plain.final()]).subarray(0, -1).toString());
    }
  };
};

(async () => {
  Object.assign(process.env, {
    PORT: String(PORT), JWT_SECRET: 'jwt-alerts-secret-'.padEnd(48, 'a'), SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused',
    WHATSAPP_APP_SECRET: 's', WHATSAPP_VERIFY_TOKEN: 'v', TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex')
  });
  const file = (f) => path.join(backend, 'migrations', f);
  const fake = createFakeSupabase(['001_initial_schema.sql', '002_whatsapp_cloud_api.sql', '003_structured_bot.sql', '004_tickets.sql', '005_campaigns.sql', '006_webhooks.sql', '008_bot_settings_and_delivery.sql'].map(file));
  await fake.ready;
  const stub = (rel, exportsObj) => {
    const f = require.resolve(path.join(backend, rel));
    const m = new Module(f); m.filename = f; m.loaded = true; m.exports = exportsObj; require.cache[f] = m;
  };
  stub('config/supabase.js', fake.client);

  // Everything that isn't our own server is a push server here; nothing leaves this computer
  const pushed = [];
  let pushStatus = 201;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith(BASE)) return realFetch(url, options);
    pushed.push({ url: String(url), ...options });
    return new Response(null, { status: pushStatus });
  };

  require(path.join(backend, 'server.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await sleep(100); } }
  const jwt = require('jsonwebtoken');
  const webPush = require(path.join(backend, 'config', 'webPush.js'));
  const A = 'shop@example.com', B = 'other@example.com';
  const q = async (sql, params = []) => (await fake.db.query(sql, params)).rows;
  const api = async (method, url, body, email = A) => {
    const token = jwt.sign({ sub: '1', email, role: 'owner' }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const res = await fetch(BASE + url, { method, headers: { ...(email ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => null) };
  };

  try {
    // The example from RFC 8291, appendix A
    const example = webPush.encrypt('When I grow up, I want to be a watermelon', {
      p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg'
    }, { privateKey: bytes('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), salt: bytes('DGv6ra1nlYgDCS1FRnbzlw') });
    check('encrypts exactly like the example in the standard', example.toString('base64url') ===
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');

    const phone = newBrowser('https://fcm.googleapis.com/fcm/send/abc');
    let r = await api('GET', `/api/alerts/${A}`);
    check('before migration 018: not available, and it says so', r.status === 200 && r.json.data.available === false, r);
    r = await api('POST', `/api/alerts/${A}`, phone.subscription);
    check('signing up then explains what is missing', r.status === 503 && /018_owner_alerts/.test(r.json.message), r);
    const alerts = require(path.join(backend, 'services', 'alertService.js'));
    const order = { id: 'o1', user_uuid: A, customer_name: 'Ayesha', contact: '923001234567', description: '1x Classic Tee', total_price: 1500, currency: 'Rs.' };
    await alerts.newOrder(order);
    check('and an order arrives as before', pushed.length === 0);

    await fake.db.exec(require('fs').readFileSync(file('018_owner_alerts.sql'), 'utf8'));
    r = await api('GET', `/api/alerts/${A}`);
    check('after it: available, with our public key', r.json.data.available === true && bytes(r.json.data.public_key).length === 65, r);
    const publicKey = r.json.data.public_key;

    check('needs a login', (await api('POST', `/api/alerts/${A}`, phone.subscription, null)).status === 401);
    check('only for your own account', (await api('POST', `/api/alerts/${A}`, phone.subscription, B)).status === 403);
    for (const endpoint of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.evil.com/x', 'https://evilpush.apple.com/x', 'https://fcm.googleapis.com:8443/x', 'https://a@fcm.googleapis.com/x', '', null]) {
      check(`refused address: ${endpoint}`, (await api('POST', `/api/alerts/${A}`, { ...phone.subscription, endpoint })).status === 400);
    }
    check('refused keys', (await api('POST', `/api/alerts/${A}`, { ...phone.subscription, keys: { p256dh: 'AAAA', auth: 'AAAA' } })).status === 400 &&
      (await api('POST', `/api/alerts/${A}`, { ...phone.subscription, keys: { ...phone.subscription.keys, p256dh: Buffer.alloc(65, 4).toString('base64url') } })).status === 400);
    check('nothing was sent or saved for those', pushed.length === 0 && !(await q('SELECT 1 FROM push_subscriptions')).length);

    r = await api('POST', `/api/alerts/${A}`, phone.subscription);
    check('turned on: a first alert is sent', r.status === 200 && r.json.data.sent === true && pushed.length === 1 && phone.read(pushed[0].body).title === 'Alerts are on', r);
    const [, token, key] = pushed[0].headers.Authorization.match(/^vapid t=(.+), k=(.+)$/);
    const claims = jwt.verify(token, crypto.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: bytes(key).subarray(1, 33).toString('base64url'), y: bytes(key).subarray(33).toString('base64url') } }), { algorithms: ['ES256'] });
    check('signed with the key the browser was given, for that push server', key === publicKey && claims.aud === 'https://fcm.googleapis.com' && claims.exp * 1000 < Date.now() + 24 * 3600e3 && /^https:/.test(claims.sub), claims);
    await api('POST', `/api/alerts/${A}`, phone.subscription);
    check('turning it on twice keeps one device', (await q('SELECT 1 FROM push_subscriptions')).length === 1);

    // ---------- the two alerts ----------
    pushed.length = 0;
    await alerts.newOrder(order);
    check('a new order', pushed.length === 1 && JSON.stringify(phone.read(pushed[0].body)) === JSON.stringify({ title: 'New order: Rs. 1,500', body: 'Ayesha: 1x Classic Tee', url: '/dashboard/orders', tag: 'order-o1' }), pushed.length && phone.read(pushed[0].body));

    const [chat] = await q(`INSERT INTO chatbot_conversations (user_uuid, contact_phone, contact_name) VALUES ($1,'923001234567','Ayesha') RETURNING *`, [A]);
    const [message] = await q(`INSERT INTO chatbot_messages (conversation_id, user_uuid, sender, direction, body) VALUES ($1,$2,'923001234567','incoming','I want to talk to a person') RETURNING *`, [chat.id, A]);
    const tickets = require(path.join(backend, 'services', 'ticketService.js'));
    pushed.length = 0;
    const talk = { tenant: A, conversation: chat, message, body: message.body, outcome: { intent: 'human_request', sentiment: 'neutral', text: 'Sure', ai: { intent: 'human_request', wants_human: true } } };
    const outcome = await tickets.applyOutcome(talk);
    await sleep(200);
    const got = pushed.length && phone.read(pushed[0].body);
    check('a customer who needs a person, once', outcome.escalated && pushed.length === 1 && got.title === 'A customer needs you' && got.body === 'Ayesha: I want to talk to a person' && got.url === `/dashboard/inbox?conversation=${chat.id}`, got);
    pushed.length = 0;
    await alerts.newOrder({ ...order, user_uuid: B });
    check("another shop's order doesn't reach this phone", pushed.length === 0);

    // ---------- devices ----------
    pushStatus = 500;
    await alerts.newOrder(order);
    check('a push server with trouble: the device stays', (await q('SELECT 1 FROM push_subscriptions')).length === 1);
    pushStatus = 410;
    await alerts.newOrder(order);
    check('a browser that is gone is forgotten', !(await q('SELECT 1 FROM push_subscriptions')).length);
    pushStatus = 201;
    await api('POST', `/api/alerts/${A}`, phone.subscription);
    await api('POST', `/api/alerts/${B}`, phone.subscription, B);
    check('the same browser with another account: only that account', (await q('SELECT user_uuid FROM push_subscriptions')).map((d) => d.user_uuid).join() === B);
    await api('DELETE', `/api/alerts/${A}`, { endpoint: phone.subscription.endpoint });
    check("can't switch off another account's device", (await q('SELECT 1 FROM push_subscriptions')).length === 1);
    await api('DELETE', `/api/alerts/${B}`, { endpoint: phone.subscription.endpoint }, B);
    check('turned off', !(await q('SELECT 1 FROM push_subscriptions')).length);
    for (let i = 0; i < 12; i++) await q(`INSERT INTO push_subscriptions (endpoint, user_uuid, p256dh, auth, created_at) VALUES ($1,$2,'x','x', now() - interval '1 day')`, [`https://fcm.googleapis.com/${i}`, A]);
    await api('POST', `/api/alerts/${A}`, phone.subscription);
    const kept = await q('SELECT endpoint FROM push_subscriptions');
    check('ten devices at most, the newest stay', kept.length === 10 && kept.some((d) => d.endpoint === phone.subscription.endpoint), kept.length);
  } catch (error) {
    check('no crash', false, error.stack);
  }
  console.log(failures ? `\n${failures} FAILED` : '\nAll passed');
  finish(failures);
})();
