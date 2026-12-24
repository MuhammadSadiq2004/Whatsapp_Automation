// Product settings and stock tracking: real backend + in-memory Postgres, Gemini faked.
const { finish } = require('./isolate');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3986;
const BASE = `http://127.0.0.1:${PORT}`;
let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const migration = (f) => path.join(backend, 'migrations', f);

(async () => {
  Object.assign(process.env, {
    PORT: String(PORT), JWT_SECRET: 'jwt-product-secret-'.padEnd(48, 'q'),
    SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused', TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
  });
  const fake = createFakeSupabase(['001_initial_schema.sql', '002_whatsapp_cloud_api.sql', '003_structured_bot.sql', '004_tickets.sql',
    '005_campaigns.sql', '006_webhooks.sql', '008_bot_settings_and_delivery.sql'].map(migration));
  await fake.ready;
  const stub = (rel, exportsObj) => {
    const file = require.resolve(path.join(backend, rel));
    const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exportsObj;
    require.cache[file] = m;
  };
  let system = '', prompt = '', answer = {};
  stub('config/supabase.js', fake.client);
  stub('services/geminiService.js', { generateStructured: async (a) => { system = a.systemInstruction; prompt = a.prompt; return { intent: 'question', reply: 'ok', sentiment: 'neutral', ...answer }; } });
  stub('services/ragService.js', { retrieveContext: async () => ({ context: '', chunks: [], found: false }) });
  require(path.join(backend, 'server.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }

  const jwt = require('jsonwebtoken');
  const A = 'a@example.com', B = 'b@example.com';
  const api = async (method, url, body, email = A) => {
    const token = jwt.sign({ sub: '1', email, role: 'owner' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
    const res = await fetch(BASE + url, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  const save = (body, email = A) => api('PUT', `/api/bot-settings/${email}`, body, email);
  try {
    await save({ ask_address: false });
    let r = await save({ track_stock: true });
    check('before the migration, product settings explain what is missing', r.status === 503 && /011_product_settings/.test(r.json.message), r);
    check('and other settings still save', (await save({ style: 'brief' })).status === 200);
    for (const f of ['009_custom_bot_style.sql', '010_saved_bot_styles.sql', '011_product_settings.sql', '011_product_settings.sql']) await fake.db.exec(fs.readFileSync(migration(f), 'utf8'));
    r = await api('GET', `/api/bot-settings/${A}`);
    check('defaults keep the bot as it was', r.json.data.track_stock === false && r.json.data.send_photos === true && r.json.data.suggest_products === false, r.json.data);
    check('only true or false is accepted', (await save({ track_stock: 'yes' })).status === 400 && (await save({ send_photos: 1 })).status === 400);
    check("another account's settings are off limits", (await api('PUT', `/api/bot-settings/${A}`, { track_stock: true }, B)).status === 403);

    const bot = require(path.join(backend, 'services/botService.js'));
    const add = async (name, stock) => (await fake.db.query(`INSERT INTO products (user_uuid,name,price,stock_quantity,image_url) VALUES ($1,$2,100,$3,'https://x.test/p.jpg') RETURNING id`, [A, name, stock])).rows[0].id;
    // In name order, so these are P1 to P4
    const ids = { belt: await add('A Belt', 0), cap: await add('B Cap', 3), mug: await add('C Mug', 50), tee: await add('D Tee', 1) };
    const stock = async (k) => (await fake.db.query('SELECT stock_quantity s FROM products WHERE id=$1', [ids[k]])).rows[0].s;
    const chat = async (phone) => (await fake.db.query(`INSERT INTO chatbot_conversations (user_uuid, contact_phone) VALUES ($1,$2) RETURNING *`, [A, phone])).rows[0];
    const say = async (conv, body, ai = {}) => {
      answer = ai;
      const conversation = (await fake.db.query('SELECT * FROM chatbot_conversations WHERE id=$1', [conv.id])).rows[0];
      return bot.generateReply({ tenant: A, conversation, contactPhone: conv.contact_phone, body });
    };
    const want = (...items) => ({ intent: 'order', order_items: items.map(([product_ref, quantity]) => ({ product_ref, quantity })) });
    const setStatus = (id, status) => api('PATCH', `/api/orders/${id}/status`, { status });
    const c1 = await chat('923001'), c2 = await chat('923002');

    // ---------- off ----------
    let o = await say(c1, 'a belt', want(['P1', 1]));
    check('off: a product at 0 can still be ordered', o.draft?.items.length === 1 && !/sold out/i.test(prompt + system), o.text);
    o = await say(c1, 'yes');
    check('off: stock does not move', o.order && (await stock('belt')) === 0 && !('stock_taken' in o.order.items[0]), o.order);
    await setStatus(o.order.id, 'cancelled');
    check('off: cancelling moves nothing either', (await stock('belt')) === 0);
    o = await say(c1, 'show belt', { show_products: ['P1'] });
    check('photos are sent by default', o.cards.length === 1 && /P1 .*\| photo/.test(prompt));
    check('no suggestions by default', !/suggesting one other/.test(system));

    // ---------- on ----------
    await save({ track_stock: true });
    o = await say(c1, 'what do you have', { show_products: ['P1', 'P2', 'P3'] });
    check('on: the bot is told what is left', /A Belt .*\| sold out/.test(prompt) && /B Cap .*\| only 3 left/.test(prompt) && /C Mug .*\| in stock/.test(prompt) && /marked "sold out"/.test(system), prompt);
    check('on: product messages say it too', /Sold out/.test(o.cards[0].text) && /Only 3 left/.test(o.cards[1].text) && /In stock/.test(o.cards[2].text), o.cards);
    o = await say(c1, 'a belt', want(['P1', 1]));
    check('sold out: refused', !o.draft && /A Belt\* is sold out/.test(o.text), o.text);
    o = await say(c1, '4 caps', want(['P2', 4]));
    check('more than there is: refused, with the number left', !o.draft && /only have 3 of \*B Cap/.test(o.text), o.text);
    o = await say(c1, '2 caps and 2 more', want(['P2', 2], ['P2', 2]));
    check('the same product twice counts together', !o.draft && /only have 3/.test(o.text), o.text);
    o = await say(c1, '3 caps and a mug', want(['P2', 3], ['P3', 1]));
    check('exactly what is left: accepted, nothing taken yet', o.draft && (await stock('cap')) === 3, o.text);
    o = await say(c1, 'yes');
    const first = o.order;
    check('placing the order lowers the stock', first && (await stock('cap')) === 0 && (await stock('mug')) === 49, o.text);

    r = await setStatus(first.id, 'confirmed');
    check('other statuses leave it alone', r.status === 200 && (await stock('cap')) === 0);
    await setStatus(first.id, 'cancelled');
    check('cancelling puts it back', (await stock('cap')) === 3 && (await stock('mug')) === 50);
    await setStatus(first.id, 'cancelled');
    check('cancelling again does not put it back twice', (await stock('cap')) === 3);
    await setStatus(first.id, 'confirmed');
    check('un-cancelling takes it again', (await stock('cap')) === 0 && (await stock('mug')) === 49);
    const both = await Promise.all([setStatus(first.id, 'cancelled'), setStatus(first.id, 'cancelled')]);
    check('two cancels at once put it back once', (await stock('cap')) === 3 && both.some((x) => x.status === 200), both.map((x) => [x.status, x.json.message]));

    // ---------- two customers, one tee ----------
    await say(c1, 'a tee and a mug', want(['P3', 1], ['P4', 1]));
    await say(c2, 'a tee', want(['P4', 1]));
    const mugs = await stock('mug');
    const [a, b] = await Promise.all([say(c1, 'yes'), say(c2, 'yes')]);
    check('only one of two customers gets the last one', [a, b].filter((x) => x.order).length === 1 && (await stock('tee')) === 0, [a.text, b.text]);
    const loser = a.order ? b : a;
    check('the other is told, not ignored', /D Tee\* is sold out/.test(loser.text) && !/placed/i.test(loser.text), loser.text);
    check('and nothing of a refused order stays taken', (await stock('mug')) === (a.order ? mugs - 1 : mugs));
    check('an order from before tracking puts nothing back', (await fake.db.query(`SELECT count(*)::int n FROM orders WHERE items::text LIKE '%stock_taken%'`)).rows[0].n === 2);

    // A failed save must not lose stock
    await fake.db.exec(`CREATE FUNCTION no() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'down'; END $$ LANGUAGE plpgsql; CREATE TRIGGER no BEFORE INSERT ON orders FOR EACH ROW EXECUTE FUNCTION no();`);
    await say(c2, 'a mug', want(['P3', 1]));
    const before = await stock('mug');
    const failed = await say(c2, 'yes').catch((e) => e);
    check('if the order cannot be saved, the stock comes back', failed instanceof Error && (await stock('mug')) === before);
    await fake.db.exec('DROP TRIGGER no ON orders');
    check('and the customer can say yes again', !!(await say(c2, 'yes')).order && (await stock('mug')) === before - 1);

    // ---------- test chat, photos, suggestions ----------
    r = await (answer = want(['P1', 1]), api('POST', `/api/chat/${A}`, { message: 'a belt' }));
    check('the test chat says sold out too', /sold out/.test(JSON.stringify(r.json)), r.json);
    await save({ send_photos: false, suggest_products: true });
    o = await say(c1, 'show mug', { show_products: ['P3'], reply: 'Here it is' });
    check('photos off: details are sent as text', o.cards.length === 0 && /C Mug/.test(o.text) && !/\| photo\n/.test(prompt), o);
    check('suggestions on: the bot is told', /10\. When the customer asks about a product/.test(system));
    await save({ track_stock: false });
    await say(c1, 'hi');
    check('rules are numbered without a gap', /9\. When the customer asks about a product/.test(system) && !/sold out/.test(system));
  } catch (e) {
    console.error(e);
    failures++;
  }
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})();
