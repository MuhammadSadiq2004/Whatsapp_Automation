// Delivery addresses, order buttons, product photos, bot style and order
// status messages: real backend + in-memory Postgres, with Gemini, document
// search and Meta's Graph API faked.
const { finish } = require('./isolate');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3989;
const BASE = `http://127.0.0.1:${PORT}`;
const APP_SECRET = 'delivery-app-secret';
const GOOD_TOKEN = 'EAAG-delivery-token-0123456789abcdef';
const PHONE_ID = '5550002222';

// ---------------- fake Graph API ----------------
const sent = [];
let failImages = false;
let windowClosed = false;
const graph = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const json = body ? JSON.parse(body) : null;
    const send = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/pic.png') { res.writeHead(200, { 'Content-Type': 'image/png' }); return res.end('PNGDATA'); }
    if (req.url === '/page.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<p>hi</p>'); }
    if (req.method === 'GET') return send(200, { display_phone_number: '+1 555-0222', verified_name: 'Tee Shop' });
    if (json.status === 'read') return send(200, { success: true });
    if (windowClosed) return send(400, { error: { message: 'Re-engagement message', code: 131047 } });
    if (json.type === 'image' && failImages) return send(400, { error: { message: 'bad picture', code: 100 } });
    sent.push(json);
    return send(200, { messages: [{ id: `wamid.DOUT${sent.length}` }] });
  });
});

// ---------------- fake Gemini: each test says what the AI understood ----------------
let next = null;
const calls = [];
const fakeGemini = {
  generateStructured: async (args) => {
    calls.push(args);
    const refs = Object.fromEntries([...args.prompt.matchAll(/^(P\d+) \| (.+?) \| /gm)].map((m) => [m[2], m[1]]));
    const answer = typeof next === 'function' ? next(refs) : next;
    return { sentiment: 'neutral', reply: 'ok', ...answer };
  },
};

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const textOf = (m) => m?.text?.body ?? m?.interactive?.body?.text ?? m?.image?.caption ?? '';
const buttonsOf = (m) => (m?.interactive?.action?.buttons || []).map((b) => b.reply);

(async () => {
  await new Promise((r) => graph.listen(0, '127.0.0.1', r));
  const local = `http://127.0.0.1:${graph.address().port}`;
  Object.assign(process.env, {
    PORT: String(PORT), JWT_SECRET: 'jwt-delivery-secret-'.padEnd(48, 'q'),
    SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused',
    WHATSAPP_APP_SECRET: APP_SECRET, WHATSAPP_VERIFY_TOKEN: 'v',
    TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    WHATSAPP_GRAPH_BASE_URL: local,
  });
  const files = (list) => list.map((f) => path.join(backend, 'migrations', f));
  const fake = createFakeSupabase(files(['001_initial_schema.sql', '002_whatsapp_cloud_api.sql', '003_structured_bot.sql',
    '004_tickets.sql', '005_campaigns.sql', '006_webhooks.sql', '008_bot_settings_and_delivery.sql', '009_custom_bot_style.sql', '010_saved_bot_styles.sql', '011_product_settings.sql']));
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
    const payload = { object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
      metadata: { phone_number_id: PHONE_ID }, contacts: [{ wa_id: from, profile: { name: 'Ayesha' } }],
      messages: [{ from, id: `wamid.DIN${++n}`, ...message }] } }] }] };
    const raw = JSON.stringify(payload);
    const sig = 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(raw).digest('hex');
    await fetch(`${BASE}/api/webhook/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig }, body: raw });
  };
  const settle = async (before) => { for (let i = 0; i < 100 && sent.length === before; i++) await sleep(30); await sleep(120); return sent.slice(before); };
  /** Customer writes `text`; the AI understands `understood`. Returns what was sent back. */
  const say = async (from, text, understood) => { next = understood; const b = sent.length; await post(from, { type: 'text', text: { body: text } }); return settle(b); };
  const tap = async (from, button) => { const b = sent.length; await post(from, { type: 'interactive', interactive: { type: 'button_reply', button_reply: button } }); return settle(b); };
  const orders = () => q('SELECT * FROM orders WHERE user_uuid=$1 ORDER BY created_at', [A]);
  const wants = (name, quantity, extra = {}) => (refs) => ({ intent: 'order', order_items: [{ product_ref: refs[name], quantity }], ...extra });

  try {
    await q(`INSERT INTO products (user_uuid, name, description, price, stock_quantity, image_url, metadata) VALUES
      ($1,'Classic Tee','Cotton, S to XL',1500,12,$2,'{"currency":"Rs.","cost":"900"}'),
      ($1,'Canvas Tote','Natural colour',900,0,null,'{"currency":"Rs."}')`, [A, `${local}/pic.png`]);
    let r = await api('PUT', `/api/whatsapp/${A}/cloud`, { phone_number_id: PHONE_ID, access_token: GOOD_TOKEN });
    check('number connected', r.status === 200, r.json);
    const C1 = '923001111111', C2 = '923002222222', C3 = '923003333333';

    // ---------- the address ----------
    let out = await say(C1, 'I want 2 classic tees', wants('Classic Tee', 2));
    check('an order without an address is priced, then the address is asked for, with no confirm button yet',
      /2 x Classic Tee — Rs\. 3,000\.00 \(Rs\. 1,500\.00 each\)/.test(textOf(out[0])) && /Where should we deliver/.test(textOf(out[0])) && !buttonsOf(out[0]).length, out);
    out = await say(C1, 'YES', null);
    check('YES without an address places nothing and asks again', (await orders()).length === 0 && /Where should we deliver/.test(textOf(out[0])), out);
    out = await say(C1, 'Gulberg Lahore', { intent: 'give_address', delivery_address: 'Gulberg Lahore', address_complete: false });
    check('an incomplete address is questioned', /I have "Gulberg Lahore"/.test(textOf(out[0])) && (await orders()).length === 0, out);
    check('the AI is told what is still missing next time', (await say(C1, 'hmm', { intent: 'other' })) && /still needed, so far "Gulberg Lahore"/.test(calls.at(-1).prompt), calls.at(-1).prompt);
    out = await say(C1, 'House 12, Street 4', { intent: 'give_address', delivery_address: 'House 12, *Street 4*\nGulberg, Lahore', address_complete: true });
    check('the full address is shown back for confirmation, cleaned up', /\*Deliver to:\*\nHouse 12, Street 4, Gulberg, Lahore/.test(textOf(out[0])) && /including the address/.test(textOf(out[0])), out);
    const firstButtons = buttonsOf(out[0]);
    check('with three buttons, titles within 20 characters', firstButtons.length === 3 && firstButtons.every((b) => b.title.length <= 20), firstButtons);

    // ---------- changes and old buttons ----------
    out = await say(C1, 'make it 1', wants('Classic Tee', 1));
    check('changing the items keeps the address', /1 x Classic Tee/.test(textOf(out[0])) && /House 12/.test(textOf(out[0])), out);
    let latest = buttonsOf(out[0]);
    out = await tap(C1, firstButtons[0]);
    check('Confirm on an older summary places nothing and shows the latest order',
      (await orders()).length === 0 && /changed since then/.test(textOf(out[0])) && /1 x Classic Tee/.test(textOf(out[0])), out);
    latest = buttonsOf(out[0]);
    out = await say(C1, 'yes but send it to 9 Mall Road Lahore', { intent: 'confirm_order', delivery_address: '9 Mall Road, Lahore', address_complete: true });
    check('"yes, but to another address" shows the new address before placing', (await orders()).length === 0 && /9 Mall Road, Lahore/.test(textOf(out[0])), out);
    latest = buttonsOf(out[0]);
    const before = sent.length;
    await Promise.all([post(C1, { type: 'text', text: { body: 'YES' } }), tap(C1, latest[0])]);
    await sleep(500);
    let list = await orders();
    check('YES and a tap at the same moment place one order, with the address', list.length === 1 && list[0].delivery_address === '9 Mall Road, Lahore' && Number(list[0].total_price) === 1500, { list, sent: sent.slice(before).map(textOf) });
    check('the confirmation repeats number, items and address',
      sent.slice(before).some((m) => textOf(m).includes(list[0].id.slice(0, 8).toUpperCase()) && /9 Mall Road/.test(textOf(m)) && /1 x Classic Tee/.test(textOf(m))), sent.slice(before));
    out = await tap(C1, latest[2]);
    check('a button of a finished order does nothing', (await orders()).length === 1 && /no longer open/.test(textOf(out[0])), out);

    // ---------- returning customer, and questions about past orders ----------
    out = await say(C1, 'another tote please', wants('Canvas Tote', 1));
    check('a returning customer is offered their last address', /9 Mall Road, Lahore\n_\(same as your last order\)_/.test(textOf(out[0])) && buttonsOf(out[0]).length === 3, out);
    out = await tap(C1, buttonsOf(out[0])[2]);
    check('the cancel button cancels', /cancelled/.test(textOf(out[0])) && (await orders()).length === 1, out);
    await say(C1, 'where is my order?', { intent: 'question' });
    check('the AI sees the customer\'s own orders', calls.at(-1).prompt.includes(`${list[0].id.slice(0, 8).toUpperCase()} | `) && /received, not confirmed by the shop yet/.test(calls.at(-1).prompt), calls.at(-1).prompt);
    await say(C2, 'where is my order?', { intent: 'question' });
    check('and nobody else\'s', !calls.at(-1).prompt.includes('9 Mall Road') && /CUSTOMER'S ORDERS[^\n]*\n\(none\)/.test(calls.at(-1).prompt), calls.at(-1).prompt);

    // ---------- an address with a word that also means "a person" ----------
    await say(C3, 'a tote', wants('Canvas Tote', 1));
    out = await say(C3, 'Near the mosque, Banda Daud Shah, Karak', { intent: 'give_address', delivery_address: 'Near the mosque, Banda Daud Shah, Karak', address_complete: true });
    check('a place name does not hand the chat to a person', /Deliver to/.test(textOf(out[0])) && !(await q('SELECT 1 FROM tickets')).length, out);
    await say(C3, 'no', null);

    // ---------- photos ----------
    out = await say(C2, 'show me the tee and the tote', (refs) => ({ intent: 'question', reply: 'Here they are.', show_products: [refs['Classic Tee'], refs['Canvas Tote'], 'P99', refs['Classic Tee']] }));
    check('a product with a picture is sent as a photo with its details', out.length === 2 && out[1].type === 'image' && out[1].image.link === `${local}/pic.png` &&
      out[1].image.caption === '*Classic Tee*\nRs. 1,500.00 · In stock\nCotton, S to XL', out);
    check('one without a picture is described in the reply, and internal fields stay private',
      /Here they are\.\n\n\*Canvas Tote\*\nRs\. 900\.00\nNatural colour/.test(textOf(out[0])) && !JSON.stringify(out).includes('"900"') && !calls.at(-1).prompt.includes('cost'), out);
    check('the photo is kept in the chat history', (await q(`SELECT 1 FROM chatbot_messages WHERE message_type='image' AND body LIKE '*Classic Tee*%'`)).length === 1);
    failImages = true;
    out = await say(C2, 'show me the tee', (refs) => ({ intent: 'question', reply: 'Sure.', show_products: [refs['Classic Tee']] }));
    failImages = false;
    check('if the photo fails the answer and the details still arrive, as one text', out.length === 1 && /^Sure\.\n\n\*Classic Tee\*/.test(out[0].text?.body || ''), out);

    // Meta charges for each message
    const showTee = (reply) => say(C2, 'show me the tee', (refs) => ({ intent: 'question', reply, show_products: [refs['Classic Tee']] }));
    out = await showTee('Here it is.');
    check('an answer about one product is a single message', out.length === 1 && out[0].type === 'image' && /^Here it is\.\n\n\*Classic Tee\*/.test(out[0].image.caption), out);
    const photoId = `wamid.DOUT${sent.length}`;
    out = await showTee('Long. '.repeat(170));
    check('an answer too long for a caption stays its own message', out.length === 2 && out[0].type === 'text' && /^\*Classic Tee\*/.test(out[1].image?.caption || ''), out);

    const receipt = async (id, status, code) => {
      const raw = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
        metadata: { phone_number_id: PHONE_ID }, statuses: [{ id, status, timestamp: String(Math.floor(Date.now() / 1000)), ...(code ? { errors: [{ code, title: 'x' }] } : {}) }] } }] }] });
      await fetch(`${BASE}/api/webhook/whatsapp`, { method: 'POST', body: raw, headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(raw).digest('hex') } });
      await sleep(250);
    };
    const sentBefore = sent.length;
    await receipt(photoId, 'failed', 131053);
    await receipt(photoId, 'failed', 131053);
    check('a photo Meta could not use later is replaced by its words, once', sent.length === sentBefore + 1 && /^Here it is\.\n\n\*Classic Tee\*/.test(sent.at(-1).text?.body || ''), sent.slice(sentBefore));

    // ---------- Meta's free messages ----------
    const { monthStart } = require(path.join(backend, 'services', 'metaUsageService.js'));
    check('the month starts at midnight in Pakistan', monthStart(new Date('2026-12-31T19:30:00Z')).toISOString() === '2026-12-31T19:00:00.000Z' && monthStart(new Date('2026-12-31T18:30:00Z')).toISOString() === '2026-11-30T19:00:00.000Z');
    const metaUsed = async () => (await api('GET', `/api/overview/${A}/meta`)).json.data;
    const start = await metaUsed();
    await receipt(`wamid.DOUT${sent.length}`, 'delivered');
    await receipt(`wamid.DOUT${sent.length}`, 'read');
    await q(`INSERT INTO chatbot_messages (conversation_id, user_uuid, sender, direction, body, provider, status, created_at)
      SELECT conversation_id, user_uuid, 'bot', 'outgoing', 'old', 'cloud_api', 'read', now() - interval '40 days' FROM chatbot_messages LIMIT 1`);
    const after = await metaUsed();
    check('only messages delivered this month count, once each', start.used === 0 && after.used === 1 && after.free === 1000, { start, after });
    check('a shop without the official connection has no Meta counter', (await api('GET', `/api/overview/${B}/meta`, null, B)).json.data === null);

    const { downloadImage } = require(path.join(backend, 'services', 'imageService.js'));
    const refused = async (url) => downloadImage(url).then(() => null, (e) => e.message);
    check('QR connection: pictures on private addresses are refused', /not allowed|must start with https/.test(await refused('https://127.0.0.1/x.png')) && /not allowed/.test(await refused('https://169.254.169.254/x.png')));
    process.env.WEBHOOK_ALLOW_PRIVATE_URLS = 'true';
    check('QR connection: a real picture downloads, other files do not', (await downloadImage(`${local}/pic.png`)).toString() === 'PNGDATA' && /JPEG or PNG/.test(await refused(`${local}/page.html`)));
    const whatsappService = require(path.join(backend, 'services', 'whatsappService.js'));
    const qr = [];
    whatsappService.sendMessage = async (t, to, content) => { qr.push(content); return { externalId: `Q${qr.length}` }; };
    const messagingService = require(path.join(backend, 'services', 'messagingService.js'));
    next = (refs) => ({ intent: 'question', reply: 'Sure.', show_products: [refs['Classic Tee']] });
    await messagingService.handleInbound({ tenant: A, provider: 'baileys', contactPhone: '923004444444', replyTo: '923004444444@s.whatsapp.net', body: 'show tee', externalId: 'QIN1' });
    delete process.env.WEBHOOK_ALLOW_PRIVATE_URLS;
    check('QR connection: the photo itself is sent with its caption', qr.length === 1 && Buffer.isBuffer(qr[0]?.image) && /^Sure\.\n\n\*Classic Tee\*/.test(qr[0].caption), qr);

    // ---------- settings ----------
    r = await api('GET', `/api/bot-settings/${A}`);
    check('defaults: friendly, asks for the address, no status messages', r.status === 200 && r.json.data.style === 'friendly' && r.json.data.ask_address === true && r.json.data.notify_status === false && r.json.data.available === true, r.json);
    check("another account's settings are off limits", (await api('GET', `/api/bot-settings/${A}`, null, B)).status === 403 && (await api('PUT', `/api/bot-settings/${A}`, { style: 'brief' }, B)).status === 403);
    for (const bad of [{ style: 'rude' }, { style: 'constructor' }, { instructions: 'x'.repeat(1001) }, { ask_address: 'yes' }, {}]) {
      check(`rejected: ${JSON.stringify(bad).slice(0, 40)}`, (await api('PUT', `/api/bot-settings/${A}`, bad)).status === 400);
    }
    r = await api('PUT', `/api/bot-settings/${A}`, { style: 'professional', instructions: 'Our shop is called Tee House.' });
    check('style and notes saved, other settings untouched', r.status === 200 && r.json.data.style === 'professional' && r.json.data.ask_address === true, r.json);
    out = await say(C2, 'one tee to 5 Park Lane Karachi', wants('Classic Tee', 1, { delivery_address: '5 Park Lane, Karachi', address_complete: true }));
    check('professional: the AI gets the tone and the notes, our own messages lose the emoji',
      /Professional and polite/.test(calls.at(-1).systemInstruction) && /Tee House/.test(calls.at(-1).systemInstruction) && !/\p{Extended_Pictographic}/u.test(textOf(out[0])), textOf(out[0]));
    check('items and address in one message go straight to confirmation', /5 Park Lane, Karachi/.test(textOf(out[0])) && buttonsOf(out[0]).length === 3, out);
    await tap(C2, buttonsOf(out[0])[0]);

    r = await api('PUT', `/api/bot-settings/${A}`, { ask_address: false });
    out = await say(C3, 'a tote', wants('Canvas Tote', 1, { delivery_address: 'made up', address_complete: true }));
    check('address question switched off: straight to YES, no address', /Reply \*YES\*/.test(textOf(out[0])) && !/Deliver to|deliver it/.test(textOf(out[0])), out);
    await say(C3, 'YES', null);
    list = await orders();
    check('and the order is saved without one', list.length === 3 && list[2].delivery_address === null, list);

    // ---------- status messages ----------
    const target = list[1];
    let b = sent.length;
    r = await api('PATCH', `/api/orders/${target.id}/status`, { status: 'confirmed' });
    check('status messages off: nobody is messaged', r.status === 200 && r.json.notified === null && sent.length === b, r.json);
    await api('PUT', `/api/bot-settings/${A}`, { notify_status: true });
    r = await api('PATCH', `/api/orders/${target.id}/status`, { status: 'processing' });
    check('switched on: the customer is told', r.json.notified?.sent === true && sent.at(-1).to === C2 && textOf(sent.at(-1)) === `Your order *${target.id.slice(0, 8).toUpperCase()}* is being prepared.`, r.json);
    b = sent.length;
    r = await api('PATCH', `/api/orders/${target.id}/status`, { status: 'processing' });
    check('setting the same status again sends nothing', r.status === 200 && r.json.notified === null && sent.length === b, r.json);
    windowClosed = true;
    r = await api('PATCH', `/api/orders/${target.id}/status`, { status: 'completed' });
    windowClosed = false;
    check('after 24 hours the order still updates and the reason is reported', r.status === 200 && r.json.data.status === 'completed' && r.json.notified.sent === false && /24 hours/.test(r.json.notified.reason), r.json);
    check("someone else's order can't be changed", (await api('PATCH', `/api/orders/${target.id}/status`, { status: 'cancelled' }, B)).status === 404 && (await api('PATCH', '/api/orders/abc/status', { status: 'cancelled' })).status === 404);

    // ---------- test chat, from order to confirmation ----------
    await api('PUT', `/api/bot-settings/${A}`, { ask_address: true, style: 'friendly' });
    const count = (await q('SELECT 1 FROM orders')).length;
    const chat = async (message, draft, understood) => { next = understood; return (await api('POST', `/api/chat/${A}`, { message, draft, history: [] })).json.data; };
    let d = await chat('2 tees', null, wants('Classic Tee', 2));
    check('test chat asks for the address too', /Where should we deliver/.test(d.message) && d.draft?.items.length === 1, d);
    d = await chat('5 Park Lane Karachi', d.draft, { intent: 'give_address', delivery_address: '5 Park Lane, Karachi', address_complete: true });
    check('test chat shows the address back', /5 Park Lane, Karachi/.test(d.message) && /YES/.test(d.message), d);
    d = await chat('YES', d.draft, null);
    check('test chat finishes the order without saving it', /Order placed/.test(d.message) && /not saved/.test(d.message) && d.draft === null && (await q('SELECT 1 FROM orders')).length === count, d);
    d = await chat('show tee', { items: 'nonsense' }, (refs) => ({ intent: 'question', show_products: [refs['Classic Tee']] }));
    check('test chat returns photos, and ignores a broken draft', d.cards?.length === 1 && d.cards[0].image_url.endsWith('/pic.png'), d);

    // ---------- catalog import keeps picture links ----------
    const { toProduct } = require(path.join(backend, 'services', 'catalogImportService.js'));
    check('import: picture links are kept, other text is not taken for one',
      toProduct({ name: 'A', price: 1, image: 'https://x.test/a.png' }, 'f').image_url === 'https://x.test/a.png' && !('image_url' in toProduct({ name: 'A', price: 1, image: 'a.png' }, 'f')));
  } catch (e) {
    console.error(e);
    failures++;
  }

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})();
