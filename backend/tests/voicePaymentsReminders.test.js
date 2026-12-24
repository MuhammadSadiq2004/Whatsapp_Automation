// Voice messages, payment screenshots, tracking numbers, the bot's own texts in
// Urdu, and reminders: real backend + in-memory Postgres, with Gemini, document
// search, file storage and Meta's Graph API faked.
const { finish } = require('./isolate');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3983;
const BASE = `http://127.0.0.1:${PORT}`;
const APP_SECRET = 'vpr-app-secret';
const GOOD_TOKEN = 'EAAG-vpr-token-0123456789abcdef';
const PHONE_ID = '5550003333';

const JPEG = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.alloc(40, 1)]);
const files = { voice1: Buffer.from('OggS voice'), pic1: JPEG, notpic: Buffer.from('<html>not a picture at all</html>'), huge: Buffer.alloc(3 * 1024 * 1024) };

// ---------------- fake Graph API ----------------
const sent = [];
const mediaAuth = [];
let windowClosed = false;
let local;
const graph = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const json = body ? JSON.parse(body) : null;
    const send = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    const file = /^\/file\/(\w+)$/.exec(req.url)?.[1];
    if (file) { mediaAuth.push(req.headers.authorization); res.writeHead(200); return res.end(files[file]); }
    const media = /^\/v25\.0\/(\w+)$/.exec(req.url)?.[1];
    if (req.method === 'GET' && files[media]) return send(200, { url: `${local}/file/${media}`, mime_type: 'x/y' }); // no file_size, so the download itself must stop
    if (req.method === 'GET' && media) return send(404, { error: { message: 'gone', code: 100 } });
    if (req.method === 'GET') return send(200, { display_phone_number: '+1 555-0333', verified_name: 'Tee Shop' });
    if (json.status === 'read') return send(200, { success: true });
    if (windowClosed) return send(400, { error: { message: 'Re-engagement message', code: 131047 } });
    sent.push(json);
    return send(200, { messages: [{ id: `wamid.VOUT${sent.length}` }] });
  });
});

// ---------------- fake Gemini ----------------
let next = null;
let heard = '';
const calls = [];
const recordings = [];
const fakeGemini = {
  generateStructured: async (args) => {
    if (args.audio) {
      recordings.push(args);
      if (heard instanceof Error) throw heard;
      return { text: heard };
    }
    calls.push(args);
    const refs = Object.fromEntries([...args.prompt.matchAll(/^(P\d+) \| (.+?) \| /gm)].map((m) => [m[2], m[1]]));
    return { sentiment: 'neutral', reply: 'ok', language: 'English', ...(typeof next === 'function' ? next(refs) : next) };
  },
};

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const textOf = (m) => m?.text?.body ?? m?.interactive?.body?.text ?? '';
const buttonsOf = (m) => (m?.interactive?.action?.buttons || []).map((b) => b.reply);

(async () => {
  await new Promise((r) => graph.listen(0, '127.0.0.1', r));
  local = `http://127.0.0.1:${graph.address().port}`;
  Object.assign(process.env, {
    PORT: String(PORT), JWT_SECRET: 'jwt-vpr-secret-'.padEnd(48, 'q'),
    SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused',
    WHATSAPP_APP_SECRET: APP_SECRET, WHATSAPP_VERIFY_TOKEN: 'v',
    TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    WHATSAPP_GRAPH_BASE_URL: local,
  });
  const dir = path.join(backend, 'migrations');
  const fake = createFakeSupabase(fs.readdirSync(dir).filter((f) => /^\d{3}_.*\.sql$/.test(f) && !f.startsWith('007')).sort().map((f) => path.join(dir, f)));
  await fake.ready;
  const stub = (rel, exportsObj) => {
    const file = require.resolve(path.join(backend, rel));
    const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exportsObj;
    require.cache[file] = m;
  };
  stub('config/supabase.js', fake.client);
  stub('services/geminiService.js', fakeGemini);
  stub('services/ragService.js', { retrieveContext: async () => ({ context: '', chunks: [], found: false }) });
  require(path.join(backend, 'server.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await sleep(100); } }

  const jwt = require('jsonwebtoken');
  const tokenFor = (email) => jwt.sign({ sub: '1', email, role: 'owner' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
  const A = 'tees@example.com', B = 'other@example.com';
  const q = async (sql, params = []) => (await fake.db.query(sql, params)).rows;
  const api = async (method, url, body, email = A) => {
    const res = await fetch(BASE + url, { method, headers: { Authorization: `Bearer ${tokenFor(email)}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  let n = 0;
  const post = async (from, message) => {
    const raw = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
      metadata: { phone_number_id: PHONE_ID }, contacts: [{ wa_id: from, profile: { name: 'Ayesha' } }],
      messages: [{ from, id: `wamid.VIN${++n}`, ...message }] } }] }] });
    const sig = 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(raw).digest('hex');
    await fetch(`${BASE}/api/webhook/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig }, body: raw });
  };
  const settle = async (before) => { for (let i = 0; i < 100 && sent.length === before; i++) await sleep(30); await sleep(120); return sent.slice(before); };
  const send = async (from, message, understood) => { next = understood; const b = sent.length; await post(from, message); return settle(b); };
  const say = (from, text, understood) => send(from, { type: 'text', text: { body: text } }, understood);
  const voice = (from, words, understood, id = 'voice1') => { heard = words; return send(from, { type: 'audio', audio: { id, mime_type: 'audio/ogg; codecs=opus', voice: true } }, understood); };
  const picture = (from, id = 'pic1', caption) => send(from, { type: 'image', image: { id, mime_type: 'image/jpeg', ...(caption ? { caption } : {}) } }, { intent: 'other' });
  const tap = (from, button) => send(from, { type: 'interactive', interactive: { type: 'button_reply', button_reply: button } });
  const wants = (name, quantity, extra = {}) => (refs) => ({ intent: 'order', order_items: [{ product_ref: refs[name], quantity }], ...extra });
  const orderOf = async (phone) => (await q('SELECT * FROM orders WHERE contact=$1 ORDER BY created_at DESC LIMIT 1', [phone]))[0];
  const numberOf = (o) => o.id.slice(0, 8).toUpperCase();
  const settings = (s) => api('PUT', `/api/bot-settings/${A}`, s);

  try {
    await q(`INSERT INTO products (user_uuid, name, price, stock_quantity, metadata) VALUES ($1,'Classic Tee',1500,12,'{"currency":"Rs."}')`, [A]);
    await api('PUT', `/api/whatsapp/${A}/cloud`, { phone_number_id: PHONE_ID, access_token: GOOD_TOKEN });
    await settings({ ask_address: false });
    const [C1, C2, C3, C4, C5, C6] = [1, 2, 3, 4, 5, 6].map((d) => `92300${String(d).repeat(7)}`);

    // ---------- voice messages ----------
    let out = await voice(C1, 'Do you have black tees?', { intent: 'question', reply: 'Yes, we do.' });
    check('a voice message is answered like a typed one', textOf(out[0]) === 'Yes, we do.' && calls.at(-1).prompt.includes('<customer_message>\nDo you have black tees?'), out);
    check('the recording was fetched with the token and given to the AI', mediaAuth.at(-1) === `Bearer ${GOOD_TOKEN}` && recordings.at(-1).audio.mimeType === 'audio/ogg' && Buffer.from(recordings.at(-1).audio.data, 'base64').equals(files.voice1));
    let [row] = await q(`SELECT * FROM chatbot_messages WHERE direction='incoming' ORDER BY created_at DESC LIMIT 1`);
    check('the Inbox shows what was said, marked as voice', row.body === 'Do you have black tees?' && row.message_type === 'audio', row);
    out = await voice(C1, '', { intent: 'question' });
    check('silence: the customer is asked to send it again', /couldn't understand that voice message/.test(textOf(out[0])), out);
    out = await voice(C1, 'long song', { intent: 'question' }, 'huge');
    check('a recording that is too big is not sent to the AI', /couldn't understand/.test(textOf(out[0])) && recordings.length === 2, out);
    out = await voice(C1, 'x', null, 'missing');
    check('a recording that is gone is handled too', /couldn't understand/.test(textOf(out[0])), out);
    await say(C1, 'one tee please', wants('Classic Tee', 1));
    out = await voice(C1, 'Yes.', null);
    check('a spoken "yes" places the order', /Order placed!/.test(textOf(out[0])) && Boolean(await orderOf(C1)), out);
    await q(`UPDATE chatbot_conversations SET bot_paused=true WHERE contact_phone=$1`, [C1]);
    let before = sent.length;
    await voice(C1, 'Where is my parcel?', null).catch(() => {});
    [row] = await q(`SELECT * FROM chatbot_messages WHERE direction='incoming' ORDER BY created_at DESC LIMIT 1`);
    check('with a person in the chat it is written down but not answered', row.body === 'Where is my parcel?' && sent.length === before, row);
    out = await send(C2, { type: 'sticker', sticker: { id: 's' } });
    check('other kinds of message still get a friendly answer', /only read text and voice messages/.test(textOf(out[0])), out);

    // ---------- the bot's own texts follow the customer ----------
    out = await say(C2, 'mujhe do tee chahiye bhai', wants('Classic Tee', 2, { language: 'Roman Urdu' }));
    check('Roman Urdu: order summary and buttons', /Aap ka order:/.test(textOf(out[0])) && /fi adad/.test(textOf(out[0])) && buttonsOf(out[0])[0].title === 'Order confirm karein', out);
    await voice(C2, 'tees kitne ki hain', { intent: 'question', language: 'Roman Urdu' });
    check('and voice messages are written down in Roman Urdu', /Roman Urdu/.test(recordings.at(-1).prompt), recordings.at(-1).prompt);
    out = await tap(C2, { id: buttonsOf((await say(C2, 'ek hi bhej dein', wants('Classic Tee', 1, { language: 'Roman Urdu' })))[0])[0].id, title: 'Order confirm karein' });
    check('a tapped button is answered in the same language', /Order ho gaya!/.test(textOf(out[0])), out);
    out = await say(C3, 'مجھے ایک ٹی شرٹ چاہیے', wants('Classic Tee', 1, { language: 'Urdu' }));
    check('Urdu: order summary', /آپ کا آرڈر:/.test(textOf(out[0])) && /کل رقم: Rs\. 1,500\.00/.test(textOf(out[0])) && buttonsOf(out[0]).every((b) => [...b.title].length <= 20), out);
    out = await say(C3, 'جی ہاں', null);
    check('Urdu: "جی ہاں" places the order', /آرڈر ہو گیا!/.test(textOf(out[0])) && Boolean(await orderOf(C3)), out);
    out = await say(C3, 'STOP', null);
    check('even STOP is answered in Urdu', /START لکھیں/.test(textOf(out[0])), out);
    out = await say(C3, 'I want to talk to a human please', { intent: 'human_request', language: 'English' });
    check('someone who switches to English gets English', /passed this to our team/.test(textOf(out[0])), out);

    // ---------- out for delivery ----------
    const o2 = await orderOf(C2);
    await api('PATCH', `/api/orders/${o2.id}/status`, { status: 'processing' });
    before = sent.length;
    let r = await api('PATCH', `/api/orders/${o2.id}/status`, { status: 'shipped', courier: ' TCS ', tracking_number: '*779-12345*\nxx', notify: true });
    check('tracking is saved clean and sent, in the customer\'s language', r.status === 200 && r.json.data.courier === 'TCS' && r.json.data.tracking_number === '779-12345 xx' && r.json.notified?.sent &&
      textOf(sent.at(-1)) === `Aap ka order *${numberOf(o2)}* delivery ke liye nikal gaya hai.\nCourier: TCS\nTracking number: 779-12345 xx`, { r: r.json, last: sent.at(-1) });
    before = sent.length;
    r = await api('PATCH', `/api/orders/${o2.id}/status`, { status: 'shipped', courier: 'TCS', tracking_number: '779-12345 xx', notify: true });
    check('saving the same again sends nothing', r.status === 200 && r.json.notified === null && sent.length === before, r.json);
    r = await api('PATCH', `/api/orders/${o2.id}/status`, { status: 'shipped', tracking_number: '999', notify: true });
    check('a corrected number is sent again, the courier stays', r.json.notified?.sent && r.json.data.courier === 'TCS' && /999$/.test(textOf(sent.at(-1))), r.json);
    before = sent.length;
    r = await api('PATCH', `/api/orders/${o2.id}/status`, { status: 'completed', notify: false });
    check('and the shop can choose not to send', r.status === 200 && r.json.notified === null && sent.length === before, r.json);
    check('too long or not text: refused', (await api('PATCH', `/api/orders/${o2.id}/status`, { status: 'shipped', tracking_number: 'x'.repeat(61) })).status === 400 && (await api('PATCH', `/api/orders/${o2.id}/status`, { status: 'shipped', courier: 5 })).status === 400);
    await api('PATCH', `/api/orders/${o2.id}/status`, { status: 'shipped', notify: false });
    await say(C2, 'mera order kahan hai', { intent: 'question', language: 'Roman Urdu' });
    check('the bot can answer "where is my order"', /out for delivery \| courier TCS, tracking number 999/.test(calls.at(-1).prompt), calls.at(-1).prompt);

    // ---------- payment details ----------
    check('payment can\'t be switched on without details', (await settings({ ask_payment: true })).status === 400);
    const details = 'Easypaisa 0300 0000000 (Example Shop)\nMeezan PK00MEZN0000000000000000';
    r = await settings({ ask_payment: true, payment_details: details, allow_cod: false });
    check('saved', r.status === 200 && r.json.data.ask_payment && r.json.data.payment_details === details && !r.json.data.allow_cod, r.json);
    check('details can\'t be emptied while it is on', (await settings({ payment_details: '' })).status === 400);
    out = await picture(C4);
    check('a picture from someone with nothing to pay is not kept', /only read text/.test(textOf(out[0])) && fake.files.size === 0, out);
    await say(C4, 'one tee', wants('Classic Tee', 1));
    out = await say(C4, 'yes', null);
    check('after the order the details are sent exactly, without cash on delivery', textOf(out[0]).includes(details) && /screenshot/.test(textOf(out[0])) && !/cash/.test(textOf(out[0])), out);
    let o4 = await orderOf(C4);
    check('the order waits for the payment', o4.payment_status === 'awaiting', o4);
    out = await say(C4, 'what was the account number?', { intent: 'question', reply: 'Here you go.', show_payment: true });
    check('asked again: our own text gives the number, the AI never sees it', textOf(out[0]).startsWith('Here you go.') && textOf(out[0]).includes(details) && !calls.at(-1).prompt.includes('0000000') && /Easypaisa/.test(calls.at(-1).prompt) && /NOT accepted/.test(calls.at(-1).prompt), out);

    // ---------- screenshots ----------
    out = await picture(C4, 'pic1', 'this one came with a hole in it');
    check('a picture about something else goes to the bot', textOf(out[0]) === 'ok' && fake.files.size === 0, out);
    out = await picture(C4, 'notpic');
    check('a file that is not a picture is refused', /couldn't open that picture/.test(textOf(out[0])) && fake.files.size === 0 && (await orderOf(C4)).payment_status === 'awaiting', out);
    out = await picture(C4);
    o4 = await orderOf(C4);
    check('a screenshot waits for a person and is not taken as paid', new RegExp(`picture for order \\*${numberOf(o4)}\\*`).test(textOf(out[0])) && o4.payment_status === 'review' && fake.files.size === 1, { out, o4 });
    check('it counts on the dashboard', (await api('GET', `/api/overview/${A}`)).json?.data?.numbers?.payments_to_check === 1);
    r = await api('GET', `/api/orders/${o4.id}/payment-proofs`);
    check('the shop can look at it', r.status === 200 && r.json.data.length === 1 && r.json.data[0].url === `data:image/jpeg;base64,${JPEG.toString('base64')}` && !('path' in r.json.data[0]), r.json);
    check('no other account can see or decide', (await api('GET', `/api/orders/${o4.id}/payment-proofs`, null, B)).json.data.length === 0 && (await api('PATCH', `/api/orders/${o4.id}/payment`, { paid: true }, B)).status === 404 && (await orderOf(C4)).payment_status === 'review');
    check('nor anyone who is not logged in', (await fetch(`${BASE}/api/orders/${o4.id}/payment-proofs`)).status === 401);
    r = await api('PATCH', `/api/orders/${o4.id}/payment`, { paid: false });
    check('not received: the customer is asked to check', r.json.data.payment_status === 'rejected' && r.json.notified.sent && /couldn't confirm your payment/.test(textOf(sent.at(-1))), r.json);
    check('"not received" needs a picture to answer', (await api('PATCH', `/api/orders/${o4.id}/payment`, { paid: false })).status === 409);
    await picture(C4, 'pic1', 'paid now');
    check('a new screenshot goes back to the person', (await orderOf(C4)).payment_status === 'review');
    windowClosed = true;
    r = await api('PATCH', `/api/orders/${o4.id}/payment`, { paid: true });
    windowClosed = false;
    check('received: saved even when WhatsApp blocks the message, and the shop is told', r.json.data.payment_status === 'paid' && r.json.notified.sent === false && /24 hours/.test(r.json.notified.reason), r.json);
    out = await picture(C4);
    check('a paid order takes no more pictures', fake.files.size === 2 && /only read text/.test(textOf(out[0])), out);
    check('bad requests are refused', (await api('PATCH', `/api/orders/${o4.id}/payment`, { paid: 'yes' })).status === 400 && (await api('GET', '/api/orders/abc/payment-proofs')).status === 404);
    await settings({ allow_cod: true });
    await say(C5, 'one tee', wants('Classic Tee', 1));
    out = await say(C5, 'yes', null);
    check('cash on delivery is offered when the shop takes it', /Or pay in cash/.test(textOf(out[0])), out);
    for (let i = 0; i < 5; i++) out = await picture(C5);
    out = await picture(C5);
    check('five pictures per order at most', /already have several/.test(textOf(out[0])) && fake.files.size === 7, out);
    let d = (await api('POST', `/api/chat/${A}`, { message: 'yes', history: [], draft: { id: 'ab', language: 'ur', items: [{ name: 'Classic Tee', quantity: 1, unit_price: 1500, line_total: 1500 }], total: 1500, currency: 'Rs.' } })).json.data;
    check('the test chat shows it all too, in the order\'s language', /آرڈر ہو گیا!/.test(d.message) && d.message.includes(details), d);

    // ---------- reminders ----------
    const { sendDue } = require(path.join(backend, 'services', 'reminderService.js'));
    const noon = new Date('2026-06-10T07:00:00Z'); // 12:00 in Karachi
    const quietFor = async (phone, hours) => {
      const at = new Date(noon - hours * 3600e3).toISOString();
      await q(`UPDATE chatbot_conversations SET last_inbound_at=$2 WHERE contact_phone=$1`, [phone, at]);
    };
    out = await say(C6, 'mujhe ek tee bhej dein', wants('Classic Tee', 1, { language: 'Roman Urdu' }));
    const oldButton = buttonsOf(out[0])[0];
    await quietFor(C6, 4);
    check('switched off: no reminder', (await sendDue(noon)) === 0);
    await settings({ remind_unconfirmed: true });
    check('not at night', (await sendDue(new Date('2026-06-10T20:00:00Z'))) === 0);
    await quietFor(C6, 1);
    check('not while the customer may still be deciding', (await sendDue(noon)) === 0);
    await quietFor(C6, 23.5);
    check('not when WhatsApp is about to block it', (await sendDue(noon)) === 0);
    await quietFor(C6, 4);
    await q(`UPDATE contacts SET opted_out_at=now() WHERE phone=$1`, [C6]);
    check('not to someone who replied STOP', (await sendDue(noon)) === 0);
    await q(`UPDATE contacts SET opted_out_at=NULL WHERE phone=$1`, [C6]);
    await q(`UPDATE chatbot_conversations SET bot_paused=true WHERE contact_phone=$1`, [C6]);
    check('not while a person has the chat', (await sendDue(noon)) === 0);
    await q(`UPDATE chatbot_conversations SET bot_paused=false WHERE contact_phone=$1`, [C6]);
    before = sent.length;
    const both = await Promise.all([sendDue(noon), sendDue(noon)]);
    check('otherwise one reminder, even if two rounds run at once', both[0] + both[1] === 1 && sent.length === before + 1 && sent.at(-1).to === C6 && /abhi confirm nahi hua/.test(textOf(sent.at(-1))) && /Classic Tee/.test(textOf(sent.at(-1))), { both, last: sent.at(-1) });
    check('and never a second one', (await sendDue(new Date(+noon + 3600e3))) === 0);
    check('its button still confirms the order', buttonsOf(sent.at(-1))[0].id === oldButton.id);
    out = await tap(C6, buttonsOf(sent.at(-1))[0]);
    check('confirmed from the reminder', /Order ho gaya!/.test(textOf(out[0])) && Boolean(await orderOf(C6)), out);
    await quietFor(C6, 4);
    check('no reminder for an order that is placed', (await sendDue(noon)) === 0);
  } catch (e) {
    console.error(e);
    failures++;
  }

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})();
