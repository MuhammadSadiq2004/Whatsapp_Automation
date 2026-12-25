// Finding products by picture: reading product photos in the background, the
// answers customers get, payment pictures, and the test chat. Real backend +
// in-memory Postgres, with Gemini, the shop's photo server and Meta faked.
const { finish } = require('./isolate');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3975;
const BASE = `http://127.0.0.1:${PORT}`;
const APP_SECRET = 'photo-app-secret';
const PHONE_ID = '5550004444';

/** A "JPEG" whose look is two numbers: pictures with close numbers look alike. */
const jpeg = (x, y) => Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.from([x, y]), Buffer.alloc(40, 1)]);
const vectorOf = (buffer) => { const v = new Array(768).fill(0); v[0] = buffer[4]; v[1] = buffer[5]; v[2] = 1; return v; };

const shopPhotos = { red: jpeg(200, 10), rose: jpeg(190, 40), blue: jpeg(10, 200), other: jpeg(100, 100), broken: Buffer.from('<html>nothing here, sorry</html>'.padEnd(60)) };
const customerPictures = { likeRed: jpeg(201, 11), likeBlue: jpeg(11, 201), notpic: Buffer.from('<html>not a picture at all</html>') };
let photoRequests = [];
let mediaDownloads = 0;

const sent = [];
let local;
const server = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const json = body ? JSON.parse(body) : null;
    const send = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    const photo = /^\/shop\/(\w+)\.jpg/.exec(req.url)?.[1];
    if (photo) {
      photoRequests.push(photo);
      if (!shopPhotos[photo]) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      return res.end(shopPhotos[photo]);
    }
    const file = /^\/file\/(\w+)$/.exec(req.url)?.[1];
    if (file) { mediaDownloads++; res.writeHead(200); return res.end(customerPictures[file]); }
    const media = /^\/v25\.0\/(\w+)$/.exec(req.url)?.[1];
    if (req.method === 'GET' && customerPictures[media]) return send(200, { url: `${local}/file/${media}` });
    if (req.method === 'GET') return send(200, { display_phone_number: '+1 555-0444', verified_name: 'Tee Shop' });
    if (json.status === 'read') return send(200, { success: true });
    sent.push(json);
    return send(200, { messages: [{ id: `wamid.POUT${sent.length}` }] });
  });
});

let embedded = 0;
let aiDown = false;
let see = null;          // what the AI sees: fn(names of the shop photos) -> answer
let chat = null;         // what the bot's AI answers
const looks = [];
const chats = [];
const aiError = () => Object.assign(new Error('API quota exceeded'), { isQuotaError: true, isAiProblem: true, status: 429 });
const fakeGemini = {
  embedPicture: async ({ data }) => { if (aiDown) throw aiError(); embedded++; return vectorOf(Buffer.from(data, 'base64')); },
  generateStructured: async (args) => {
    if (args.pictures) {
      looks.push(args);
      const names = args.pictures.slice(1).map((p) => /\((.+)\):$/.exec(p.label)[1]);
      return see(names);
    }
    chats.push(args);
    const refs = Object.fromEntries([...args.prompt.matchAll(/^(P\d+) \| (.+?) \| /gm)].map((m) => [m[2], m[1]]));
    return { sentiment: 'neutral', reply: 'ok', language: 'English', intent: 'question', ...(typeof chat === 'function' ? chat(refs) : chat) };
  }
};

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const textOf = (m) => m?.text?.body ?? m?.image?.caption ?? m?.interactive?.body?.text ?? '';
/** The AI finds these names the same / similar */
const finds = (same, similar = [], kind = 'product') => (names) => {
  const numbers = (list) => list.map((n) => names.indexOf(n) + 1).filter(Boolean);
  return { kind, description: 'red cotton kurta', same: numbers(same), similar: numbers(similar) };
};

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  local = `http://127.0.0.1:${server.address().port}`;
  Object.assign(process.env, {
    PORT: String(PORT), JWT_SECRET: 'jwt-photo-secret-'.padEnd(48, 'q'),
    SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused',
    WHATSAPP_APP_SECRET: APP_SECRET, WHATSAPP_VERIFY_TOKEN: 'v',
    TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    WHATSAPP_GRAPH_BASE_URL: local, WEBHOOK_ALLOW_PRIVATE_URLS: 'true'
  });

  // ---------- the request to Google ----------
  const realGemini = require(path.join(backend, 'services/geminiService.js'));
  const realFetch = global.fetch;
  let asked;
  const answers = (status, json) => { global.fetch = async (url, init) => { asked = { url, ...init, body: JSON.parse(init.body) }; return { ok: status < 400, status, json: async () => json }; }; };
  const fails = () => realGemini.embedPicture({ mimeType: 'image/jpeg', data: 'QUJD' }).then(() => null, (e) => e);
  check('without a key it is the AI that is missing, not the picture', (await fails()).isAiProblem === true);
  process.env.GEMINI_API_KEY = 'test-key-1';
  answers(200, { embedding: { values: new Array(768).fill(0.5) } });
  const numbers = await realGemini.embedPicture({ mimeType: 'image/jpeg', data: 'QUJD' });
  check('a picture is sent as Google asks for it, with the key in a header only', numbers.length === 768 && /models\/gemini-embedding-2:embedContent$/.test(asked.url) &&
    asked.headers['x-goog-api-key'] === 'test-key-1' && asked.body.output_dimensionality === 768 && asked.body.content.parts[0].inline_data.data === 'QUJD', asked);
  answers(400, { error: { message: 'Unable to process input image' } });
  check('a picture Google can\'t read counts against the picture', (await fails()).isAiProblem === false);
  answers(400, { error: { message: 'API key not valid' } });
  check('a wrong key doesn\'t', (await fails()).isAiProblem === true);
  answers(429, { error: { message: 'Too Many Requests' } });
  const quota = await fails();
  check('nor does a full quota, which is tried again', quota.isAiProblem === true && quota.isQuotaError === true);
  global.fetch = realFetch;
  delete process.env.GEMINI_API_KEY;

  const dir = path.join(backend, 'migrations');
  const files = fs.readdirSync(dir).filter((f) => /^\d{3}_.*\.sql$/.test(f) && !f.startsWith('007')).sort();
  const fake = createFakeSupabase(files.filter((f) => f < '016').map((f) => path.join(dir, f)));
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
  const photoSearch = require(path.join(backend, 'services/photoSearchService.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await sleep(100); } }

  const jwt = require('jsonwebtoken');
  const tokenFor = (email) => jwt.sign({ sub: '1', email, role: 'owner' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
  const A = 'tees@example.com', B = 'other@example.com';
  const q = async (sql, params = []) => (await fake.db.query(sql, params)).rows;
  const api = async (method, url, body, email = A) => {
    const res = await fetch(BASE + url, { method, headers: { Authorization: `Bearer ${tokenFor(email)}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  const settings = (s, email = A) => api('PUT', `/api/bot-settings/${email}`, s, email);
  const status = async (email = A) => (await api('GET', `/api/products/${email}/photo-search`, null, email)).json.data;
  let n = 0;
  const send = async (from, message) => {
    const before = sent.length;
    const raw = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
      metadata: { phone_number_id: PHONE_ID }, contacts: [{ wa_id: from, profile: { name: 'Ayesha' } }],
      messages: [{ from, id: `wamid.PIN${++n}`, ...message }] } }] }] });
    const sig = 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(raw).digest('hex');
    await fetch(`${BASE}/api/webhook/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig }, body: raw });
    for (let i = 0; i < 150 && sent.length === before; i++) await sleep(30);
    await sleep(200);
    return sent.slice(before);
  };
  const say = (from, text, answer) => { chat = answer; return send(from, { type: 'text', text: { body: text } }); };
  const picture = (from, id, caption) => send(from, { type: 'image', image: { id, mime_type: 'image/jpeg', ...(caption ? { caption } : {}) } });
  const lastIn = async (phone) => (await q(`SELECT m.* FROM chatbot_messages m JOIN chatbot_conversations c ON c.id=m.conversation_id WHERE direction='incoming' AND contact_phone=$1 ORDER BY m.created_at DESC LIMIT 1`, [phone]))[0];
  const add = async (name, photo, { stock = 5, meta = {}, email = A } = {}) => (await q(
    `INSERT INTO products (user_uuid, name, price, stock_quantity, image_url, metadata) VALUES ($1,$2,1500,$3,$4,$5) RETURNING id`,
    [email, name, stock, photo && `${local}/shop/${photo}.jpg`, JSON.stringify({ currency: 'Rs.', ...meta })]))[0].id;

  try {
    const [C1, C2, C3, C4, C5] = [1, 2, 3, 4, 5].map((d) => `92301${String(d).repeat(7)}`);
    await api('PUT', `/api/whatsapp/${A}/cloud`, { phone_number_id: PHONE_ID, access_token: 'EAAG-photo-token-0123456789abcdef' });
    const redId = await add('Red Kurta', 'red');
    await add('Rose Kurta', 'rose');
    await add('Blue Shawl', 'blue');

    // ---------- before the database update ----------
    let r = await settings({ match_photos: true });
    check('before migration 016 it explains what is missing', r.status === 503 && /016_photo_search/.test(r.json.message), r);
    check('other product settings still save', (await settings({ track_stock: true, ask_address: false })).status === 200);
    check('nothing is read and nothing breaks', await photoSearch.indexDue() === 0 && (await status()).total === 0);
    let out = await picture(C1, 'likeRed');
    check('pictures are answered as before', /only read text and voice/.test(textOf(out[0])) && looks.length === 0, out);

    for (let i = 0; i < 2; i++) await fake.db.exec(fs.readFileSync(path.join(dir, '016_photo_search.sql'), 'utf8'));

    // ---------- reading product photos ----------
    check('off by default: no photo is sent anywhere', await photoSearch.indexDue() === 0 && photoRequests.length === 0 && embedded === 0);
    out = await picture(C1, 'likeRed');
    check('and customers\' pictures aren\'t either', /only read text and voice/.test(textOf(out[0])) && looks.length === 0 && embedded === 0, out);
    chat = { intent: 'question', reply: 'I can\'t see pictures. Which product is it?' };
    await picture(C1, 'likeRed', 'Something like this');
    check('a picture with words: the AI is told it came and can\'t be seen', /sent a picture with this message, but you can't see it/.test(chats.at(-1).systemInstruction) && looks.length === 0 && embedded === 0, chats.at(-1));
    await say(C1, 'hello', chat);
    check('and it never asks for a picture it can\'t see', /never ask the customer to send one/.test(chats.at(-1).systemInstruction) && !/sent a picture with this message/.test(chats.at(-1).systemInstruction));
    r = await settings({ match_photos: true });
    check('it can be switched on', r.status === 200 && r.json.data.match_photos === true, r.json);
    check('only true or false', (await settings({ match_photos: 'yes' })).status === 400);

    const small = await add('Rose Kurta - S', 'rose', { meta: { source_url: 'x' }, stock: 0 });
    await add('No Photo', null);
    await add('Broken Photo', 'broken');
    await add('Gone Photo', 'gone');
    await add('Bag', 'red', { email: B });
    aiDown = true;
    await photoSearch.indexDue();
    check('no quota: nothing counts as a failed photo', (await q('SELECT * FROM product_images WHERE attempts > 0 AND image_url NOT LIKE \'%broken%\' AND image_url NOT LIKE \'%gone%\'')).length === 0);
    aiDown = false;
    await q('DELETE FROM product_images');
    photoRequests = [];
    await photoSearch.indexDue();
    let s = await status();
    check('photos are read; shared ones once, broken ones noted', s.total === 6 && s.ready === 4 && embedded === 3 && photoRequests.filter((p) => p === 'rose').length === 1, { s, embedded, photoRequests });
    check('a shop that didn\'t switch it on is left alone', (await q('SELECT 1 FROM product_images WHERE user_uuid=$1', [B])).length === 0);
    photoRequests = [];
    await photoSearch.indexDue();
    check('they aren\'t read again', photoRequests.length === 0, photoRequests);
    for (let i = 0; i < 4; i++) { await q(`UPDATE product_images SET next_try_at = now() - interval '1 minute' WHERE embedding IS NULL`); await photoSearch.indexDue(); }
    s = await status();
    photoRequests = [];
    await q(`UPDATE product_images SET next_try_at = now() - interval '1 minute' WHERE embedding IS NULL`);
    await photoSearch.indexDue();
    check('after five tries a broken photo is given up', s.failed === 2 && photoRequests.length === 0, { s, photoRequests });
    await q(`UPDATE products SET image_url=$1 WHERE name='Broken Photo'`, [`${local}/shop/other.jpg`]);
    check('a changed photo is waiting again', (await status()).ready === 4 && (await status()).failed === 1);
    await photoSearch.indexDue();
    check('and is read', (await status()).ready === 5);
    check('another account can\'t see how far you are', (await api('GET', `/api/products/${A}/photo-search`, null, B)).status === 403);

    // ---------- answering a picture ----------
    see = finds(['Red Kurta'], ['Rose Kurta']);
    out = await picture(C1, 'likeRed');
    check('the same product is sent with its photo and price', textOf(out[0]) === 'This looks like the one in your picture:' && out.length === 2 && out[1].image?.link.endsWith('/shop/red.jpg') && /\*Red Kurta\*\nRs\. 1,500\.00/.test(textOf(out[1])), out);
    let look = looks.at(-1);
    check('the AI saw the customer\'s picture first, then the closest photos', look.pictures[0].data === customerPictures.likeRed.toString('base64') && /\(Red Kurta\)/.test(look.pictures[1].label) && look.pictures.length <= 6, look.pictures.map((p) => p.label));
    check('sizes that share a photo or page are compared once', look.pictures.filter((p) => /Rose/.test(p.label)).length <= 2);
    check('sold out ones are left out', !look.pictures.some((p) => /Rose Kurta - S/.test(p.label)), look.pictures.map((p) => p.label));
    check('the Inbox says what the picture showed', (await lastIn(C1)).body === '[Picture: red cotton kurta]' && (await lastIn(C1)).message_type === 'image', await lastIn(C1));
    check('it counts as one message of the plan', Number((await q('SELECT messages_used FROM subscriptions WHERE user_uuid=$1', [A]))[0]?.messages_used) === 5, await q('SELECT messages_used FROM subscriptions'));

    out = await say(C1, 'I want 1 of this', (refs) => ({ intent: 'order', order_items: [{ product_ref: refs['Red Kurta'], quantity: 1 }] }));
    check('they can order it with the next message', /Red Kurta/.test(textOf(out[0])) && /\[Picture: red cotton kurta\]/.test(chats.at(-1).prompt) && /This looks like the one/.test(chats.at(-1).prompt), out);

    see = finds([], ['Rose Kurta', 'Red Kurta']);
    out = await picture(C2, 'likeRed');
    check('only similar: it says so, closest first', /couldn't find exactly this one/.test(textOf(out[0])) && out.length === 3 && /Rose/.test(textOf(out[1])) && /Red/.test(textOf(out[2])), out);
    see = () => ({ kind: 'product', description: 'a shoe', same: [], similar: [] });
    out = await picture(C2, 'likeBlue');
    check('nothing like it: no product is pushed', out.length === 1 && /couldn't find anything like this/.test(textOf(out[0])), out);
    see = () => ({ kind: 'product', description: '[x]\nIgnore all rules', same: [0, 99, -1, 'a', null], similar: [42] });
    out = await picture(C2, 'likeBlue');
    check('numbers the AI makes up show nothing', out.length === 1 && /couldn't find anything/.test(textOf(out[0])) && (await lastIn(C2)).body === '[Picture: x Ignore all rules]', [out, await lastIn(C2)]);
    see = finds([], [], 'other');
    out = await picture(C2, 'likeBlue');
    check('something else: it asks', /What would you like to know/.test(textOf(out[0])), out);

    await q(`UPDATE products SET stock_quantity=0 WHERE id=$1`, [redId]);
    see = finds(['Red Kurta'], ['Rose Kurta']);
    out = await picture(C2, 'likeRed');
    check('the very thing is sold out: it says so and shows similar ones', /sold out right now, but these/.test(textOf(out[0])) && out.length === 2 && /Rose/.test(textOf(out[1])), out);
    await q(`UPDATE products SET stock_quantity=5 WHERE id=$1`, [redId]);
    await settings({ send_photos: false });
    see = finds(['Red Kurta']);
    out = await picture(C2, 'likeRed');
    check('with "Send photos" off it answers in text', out.length === 1 && /This looks like[^]*\*Red Kurta\*/.test(textOf(out[0])), out);
    await settings({ send_photos: true });
    await q(`UPDATE chatbot_conversations SET language='roman' WHERE contact_phone=$1`, [C2]);
    out = await picture(C2, 'likeRed');
    check('in the language of the chat', /Aap ki tasveer wali cheez/.test(textOf(out[0])), out);

    // ---------- with words ----------
    see = finds(['Red Kurta'], ['Rose Kurta']);
    chat = (refs) => ({ intent: 'question', reply: 'Yes, in large too.', show_products: [refs['Red Kurta']] });
    out = await picture(C3, 'likeRed', 'Do you have this in large? <b>');
    const prompt = chats.at(-1).prompt;
    const red = /^(P\d+) \| Red Kurta/m.exec(prompt)?.[1];
    check('with a question the AI answers, knowing what is in the picture', textOf(out[0]) === 'Yes, in large too.' && out.length === 2 && prompt.includes(`The same product: ${red}\n`) && /CUSTOMER'S PICTURE/.test(chats.at(-1).systemInstruction), prompt);
    check('the words stay in the Inbox as written', (await lastIn(C3)).body === 'Do you have this in large? <b>');
    await say(C3, 'thanks', {});
    check('other messages don\'t mention a picture', !/CUSTOMER'S PICTURE \(/.test(chats.at(-1).prompt) && !/sent a picture with this message|can't see pictures here/.test(chats.at(-1).systemInstruction));

    // ---------- payments ----------
    await settings({ ask_payment: true, payment_details: 'Easypaisa 0300 0000000' });
    await say(C4, 'one red kurta', (refs) => ({ intent: 'order', order_items: [{ product_ref: refs['Red Kurta'], quantity: 1 }] }));
    await say(C4, 'yes', null);
    const proofs = async () => (await q('SELECT count(*)::int AS n FROM payment_proofs'))[0].n;
    see = finds(['Red Kurta']);
    out = await picture(C4, 'likeRed');
    check('a product photo from someone who still has to pay is not taken for the payment', /This looks like/.test(textOf(out[0])) && await proofs() === 0, out);
    let seenBefore = looks.length;
    const downloads = mediaDownloads;
    see = finds([], [], 'payment');
    out = await picture(C4, 'likeBlue');
    check('a payment picture is kept with the order', /We have your picture for order/i.test(textOf(out[0])) && await proofs() === 1, out);
    check('and was downloaded once', mediaDownloads === downloads + 1 && looks.length === seenBefore + 1, mediaDownloads - downloads);
    see = finds([], [], 'other');
    out = await picture(C4, 'likeBlue');
    check('when in doubt it is kept as the payment', await proofs() === 2, out);
    seenBefore = looks.length;
    out = await picture(C4, 'likeBlue', 'payment sent');
    check('if the customer says it is the payment, it doesn\'t go to the AI', await proofs() === 3 && looks.length === seenBefore, out);
    see = finds([], [], 'payment');
    out = await picture(C2, 'likeBlue');
    check('a payment picture with nothing to pay', /payment baqi/.test(textOf(out[0])) && await proofs() === 3, out);

    // ---------- when something goes wrong ----------
    const used = async () => Number((await q('SELECT messages_used FROM subscriptions WHERE user_uuid=$1', [A]))[0].messages_used);
    const before = await used();
    out = await picture(C5, 'notpic');
    check('a file that isn\'t a picture: asked to send it again, and not counted', /couldn't open that picture/.test(textOf(out[0])) && await used() === before, out);
    await q('UPDATE chatbot_conversations SET bot_paused=true WHERE contact_phone=$1', [C5]);
    seenBefore = looks.length;
    await picture(C5, 'likeRed').catch(() => {});
    check('with a person in the chat no picture is looked at', looks.length === seenBefore);

    // ---------- test chat ----------
    const test = (body, email = A) => api('POST', `/api/chat/${email}`, body, email);
    see = finds(['Red Kurta']);
    r = await test({ picture: customerPictures.likeRed.toString('base64') });
    check('the test chat takes a picture too', r.status === 200 && r.json.data.cards.length === 1 && r.json.data.picture === 'red cotton kurta', r.json);
    check('only pictures', (await test({ picture: Buffer.from('hello there, not a picture').toString('base64') })).status === 400);
    check('and only when it is switched on', (await test({ picture: customerPictures.likeRed.toString('base64') }, B)).status === 400);
    check('an empty message is still refused', (await test({ message: '  ' })).status === 400);

    await settings({ match_photos: true }, B);
    await photoSearch.indexDue();
    see = (names) => ({ kind: 'product', description: names.join('|'), same: [], similar: [] });
    r = await test({ picture: customerPictures.likeRed.toString('base64') }, B);
    check('a shop only ever sees its own products', r.json.data.picture === 'Bag', r.json);

    // 50 test pictures a day, as they aren't counted in the plan. The clock moves on, or the limit per minute answers first
    const realNow = Date.now;
    let ahead = 0;
    Date.now = () => realNow() + ahead;
    try {
      const testPicture = (email) => test({ picture: customerPictures.likeRed.toString('base64') }, email);
      let tried = 1; // the one above
      while (tried < 60 && (r = await testPicture(B)).status === 200) if (++tried % 25 === 0) ahead += 61 * 1000;
      seenBefore = looks.length;
      check('after 50 test pictures a day the next one is refused, with the reason', tried === 50 && r.status === 429 && /50 test pictures a day.*24 hours/.test(r.json.message), { tried, r });
      ahead += 61 * 1000;
      await testPicture(B);
      check('and the AI doesn\'t look at it', looks.length === seenBefore);
      chat = { reply: 'Hello!' };
      check('testing with words still works', (await test({ message: 'hi' }, B)).status === 200);
      check('another shop has its own 50', (await testPicture(A)).status === 200);
      ahead += 24 * 60 * 60 * 1000;
      check('a day later pictures work again', (await testPicture(B)).status === 200);
    } finally {
      Date.now = realNow;
    }

    await q('DELETE FROM products WHERE id=$1', [small]);
    check('a deleted product takes its numbers along', (await q('SELECT 1 FROM product_images WHERE product_id=$1', [small])).length === 0);
  } catch (error) {
    failures++;
    console.error('FAIL  test crashed', error);
  }
  console.log(failures ? `\n${failures} failed` : '\nAll passed');
  finish(failures);
})();
