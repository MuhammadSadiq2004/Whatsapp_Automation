// Shopify connection: real backend + in-memory Postgres, Shopify and Gemini faked.
const { finish } = require('./isolate');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');
const { createFakeShopify } = require('./fakeShopify');

const backend = path.join(__dirname, '..');
const PORT = 3984;
const BASE = `http://127.0.0.1:${PORT}`;
let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const migration = (f) => path.join(backend, 'migrations', f);
const until = async (test, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 40))) { const v = await test(); if (v) return v; } return null; };

(async () => {
  const clientSecret = 'shopify-test-secret';
  Object.assign(process.env, {
    PORT: String(PORT), JWT_SECRET: 'jwt-shopify-secret-'.padEnd(48, 'q'), FRONTEND_URL: 'http://localhost:3000', PUBLIC_API_URL: 'https://api.karoobaat.test', DEFAULT_CURRENCY: 'Rs.',
    SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused', TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'), SHOPIFY_CLIENT_ID: 'client-1', SHOPIFY_CLIENT_SECRET: clientSecret
  });
  const fake = createFakeSupabase(['001_initial_schema.sql', '002_whatsapp_cloud_api.sql', '003_structured_bot.sql', '004_tickets.sql', '005_campaigns.sql', '006_webhooks.sql',
    '008_bot_settings_and_delivery.sql', '009_custom_bot_style.sql', '010_saved_bot_styles.sql', '011_product_settings.sql'].map(migration));
  await fake.ready;
  const stub = (rel, exportsObj) => {
    const file = require.resolve(path.join(backend, rel));
    const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exportsObj;
    require.cache[file] = m;
  };
  let answer = {}, prompt = '';
  stub('config/supabase.js', fake.client);
  stub('services/geminiService.js', { generateStructured: async (a) => { prompt = a.prompt; return { intent: 'question', reply: 'ok', sentiment: 'neutral', ...answer }; } });
  stub('services/ragService.js', { retrieveContext: async () => ({ context: '', chunks: [], found: false }) });
  const shopify = createFakeShopify({ clientId: 'client-1', clientSecret });
  require(path.join(backend, 'server.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }

  const jwt = require('jsonwebtoken');
  const A = 'a@example.com', B = 'b@example.com';
  const api = async (method, url, body, email = A) => {
    const token = jwt.sign({ sub: '1', email, role: 'owner' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
    const res = await fetch(BASE + url, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  const q = async (sql, params) => (await fake.db.query(sql, params)).rows;
  const SHOP = 'demo-shop.myshopify.com';
  const bot = require(path.join(backend, 'services/botService.js'));
  const say = async (phone, body, ai = {}) => {
    answer = ai;
    const conversation = (await q(`INSERT INTO chatbot_conversations (user_uuid, contact_phone) VALUES ($1,$2) ON CONFLICT (user_uuid, contact_phone) DO UPDATE SET contact_phone = EXCLUDED.contact_phone RETURNING *`, [A, phone]))[0];
    return bot.generateReply({ tenant: A, conversation, contactPhone: phone, contactName: 'Sana Malik', body });
  };
  /** The ref of a product, or of one size of it: "Linen Shirt - L" */
  const refOf = (name) => {
    const [item, version] = name.replace(/[()]/g, '\\$&').split(' - ');
    const line = new RegExp(`^(P\\d+) \\| ${item} \\|.*$`, 'm').exec(prompt);
    const versions = line?.[0].split('| versions: ')[1];
    return versions ? new RegExp(`(P\\d+\\.\\d+) ${version}(?= \\(|;|$)`).exec(versions)?.[1] : line?.[1];
  };
  /** Order through the bot, from the first message to the YES */
  const order = async (phone, name, quantity, address = 'House 12, Street 4, Gulberg, Lahore') => {
    await say(phone, 'hello');
    await say(phone, `${quantity} ${name}`, { intent: 'order', order_items: [{ product_ref: refOf(name), quantity }], delivery_address: address, address_complete: true });
    const done = await say(phone, 'yes');
    if (!done.order) throw new Error(`no order: ${done.text}`);
    return done.order;
  };
  const orderRow = async (id) => (await q('SELECT * FROM orders WHERE id=$1', [id]))[0];
  const settled = (id, ...states) => until(async () => { const o = await orderRow(id); return states.includes(o.shopify_status) && o; });
  const product = async (name) => (await q('SELECT * FROM products WHERE user_uuid=$1 AND name=$2', [A, name]))[0];

  try {
    // ---------- before the migration ----------
    await q(`INSERT INTO products (user_uuid, name, price, stock_quantity) VALUES ($1,'Old Cap',500,5)`, [A]);
    let o = await order('923000000001', 'Old Cap', 1);
    check('before the migration, ordering works as before', !!o && !('shopify_status' in o), o);
    let r = await api('GET', `/api/shopify/${A}`);
    check('and the status says no shop', r.status === 200 && r.json.data.store === null && r.json.data.configured === true, r);
    check('connecting explains what is missing', (r = await api('POST', `/api/shopify/${A}/connect`, { shop: 'demo-shop' })).status === 503 && /012_shopify/.test(r.json.message), r);
    for (let i = 0; i < 2; i++) await fake.db.exec(fs.readFileSync(migration('012_shopify.sql'), 'utf8'));

    // ---------- connecting ----------
    for (const bad of ['', 'demo shop', 'evil.com', 'demo-shop.myshopify.com.evil.com', 'evil.com/demo.myshopify.com', 'x@demo.myshopify.com']) {
      r = await api('POST', `/api/shopify/${A}/connect`, { shop: bad });
      check(`refuses the address "${bad}"`, r.status === 400, r);
    }
    const connectUrl = async (email = A, shop = 'demo-shop') => new URL((await api('POST', `/api/shopify/${email}/connect`, { shop }, email)).json.data.url);
    let url = await connectUrl(A, 'https://admin.shopify.com/store/demo-shop/products');
    check('sends the owner to their own shop to approve', url.origin === `https://${SHOP}` && url.pathname === '/admin/oauth/authorize' && url.searchParams.get('redirect_uri') === 'http://localhost:3000/dashboard/shopify' && url.searchParams.get('scope') === 'read_products,read_inventory,write_orders', url.toString());
    const state = url.searchParams.get('state');
    check('the secret never leaves the server', !url.toString().includes(clientSecret));

    const shop = shopify.addShop(SHOP, [
      { id: 1, title: 'Linen Shirt', handle: 'linen-shirt', productType: 'Shirts', description: 'Soft linen.', image: 'https://cdn.test/linen.jpg', variants: [
        { id: 11, title: 'S', price: '2500.00', stock: 4 }, { id: 12, title: 'M', price: '2500.00', stock: 0 }, { id: 13, title: 'L', price: '2700.00', stock: 9, image: 'https://cdn.test/l.jpg' }] },
      { id: 2, title: 'Canvas Tote', handle: 'canvas-tote', variants: [{ id: 21, title: 'Default Title', price: '900.00', stock: 6 }] },
      { id: 3, title: 'Gift Card', handle: 'gift-card', variants: [{ id: 31, title: 'Default Title', price: '1000.00', stock: 0, tracked: false }] },
      { id: 4, title: 'Secret Draft', handle: 'secret-draft', status: 'DRAFT', variants: [{ id: 41, title: 'Default Title', price: '10.00', stock: 5 }] },
      { id: 5, title: 'Preorder Mug', handle: 'preorder-mug', variants: [{ id: 51, title: 'Default Title', price: '700.00', stock: -2, policy: 'CONTINUE' }] }
    ]);
    const good = shopify.callback(SHOP, state);
    const finishWith = (query, email = A) => api('POST', `/api/shopify/${email}/finish`, { query }, email);
    check('a changed answer is refused', (await finishWith(good.replace('good-code', 'other-code'))).status === 400);
    check('an answer without a signature is refused', (await finishWith(good.replace(/&hmac=\w+/, ''))).status === 400);
    check("an answer for someone else's account is refused", (await finishWith(good, B)).status === 400);
    check('an answer for another shop is refused', (await finishWith(shopify.callback('other.myshopify.com', state))).status === 400);
    check('a made-up request is refused', (await finishWith(shopify.callback(SHOP, 'e30.abc'))).status === 400);
    const realNow = Date.now; Date.now = () => realNow() + 16 * 60 * 1000;
    const late = await require(path.join(backend, 'services/shopifyStoreService.js')).finishConnect(A, good).catch((e) => e);
    Date.now = realNow;
    check('an answer after 15 minutes is refused', /too long/.test(late.message), late.message);
    check('nothing was asked of Shopify so far', shopify.log.length === 0, shopify.log);
    shop.scope = 'read_products,write_orders';
    r = await finishWith(good);
    check('missing permissions are explained', r.status === 400 && /read_inventory/.test(r.json.message) && !(await q('SELECT 1 FROM shopify_stores')).length, r);
    shop.scope = 'read_products,read_inventory,write_orders'; shop.codes.add('good-code');

    // Already here: from the website import (one row for all sizes), and typed in by hand
    const [web] = await q(`INSERT INTO products (user_uuid,name,price,stock_quantity,metadata) VALUES ($1,'Linen Shirt',2500,10,'{"category":"Kurtas","source_url":"https://demo-shop.pk/products/linen-shirt","currency":"Rs."}') RETURNING id`, [A]);
    const [tote] = await q(`INSERT INTO products (user_uuid,name,price,stock_quantity,metadata) VALUES ($1,'canvas tote',100,1,'{"category":"Bags"}') RETURNING id`, [A]);
    await q(`INSERT INTO products (user_uuid,name,price) VALUES ($1,'Canvas Tote',1)`, [B]);
    shopify.state.pageSize = 2; // several pages
    r = await finishWith(good);
    check('connects', r.status === 200 && r.json.data.store.shop_name === 'Demo Shop' && r.json.data.store.status === 'active', r);
    check('no token reaches the dashboard', !/shpat|shprt|token/i.test(JSON.stringify(r.json)), r.json);
    const stored = (await q('SELECT * FROM shopify_stores'))[0];
    check('tokens are stored encrypted', stored.access_token_encrypted.startsWith('v1:') && !JSON.stringify(stored).includes(shop.token) && !JSON.stringify(stored).includes(shop.refresh));
    const synced = async (after) => until(async () => { const s = (await api('GET', `/api/shopify/${A}`)).json.data.store; return s && !s.syncing && s.last_synced_at && s.last_synced_at !== after && s; });
    let store = await synced();
    check('the bot now keeps to the stock', (await api('GET', `/api/bot-settings/${A}`)).json.data.track_stock === true);

    // ---------- products ----------
    const rows = await q('SELECT * FROM products WHERE user_uuid=$1 ORDER BY name', [A]);
    check('every version is a product, drafts are not', rows.map((p) => p.name).join('|') === ['Canvas Tote', 'Gift Card', 'Linen Shirt - L', 'Linen Shirt - M', 'Linen Shirt - S', 'Old Cap', 'Preorder Mug'].join('|'), rows.map((p) => p.name));
    check('and counted for the dashboard', store.products === 6 && store.live_updates === true && store.sync_error === null, store);
    const large = await product('Linen Shirt - L');
    check('price, stock, photo and currency come along', Number(large.price) === 2700 && large.stock_quantity === 9 && large.image_url === 'https://cdn.test/l.jpg' && large.metadata.currency === 'Rs.' && large.description === 'Soft linen.', large);
    check('products already here are taken over, not doubled', (await product('Canvas Tote')).id === tote.id && rows.some((p) => p.id === web.id && p.shopify_variant_id), rows);
    check('their category stays, for every size', (await product('Canvas Tote')).metadata.category === 'Bags' && rows.filter((p) => p.name.startsWith('Linen')).every((p) => p.metadata.category === 'Kurtas'), rows);
    check('products Shopify does not have are left alone', Number((await product('Old Cap')).price) === 500);
    check("another account's products are untouched", (await q('SELECT * FROM products WHERE user_uuid=$1', [B])).every((p) => p.name === 'Canvas Tote' && Number(p.price) === 1 && !p.shopify_variant_id));
    check('Shopify was asked to send changes', shop.webhooks.length === 5 && shop.webhooks.every((w) => w.uri === 'https://api.karoobaat.test/api/shopify/webhooks'), shop.webhooks);

    const stamp = store.last_synced_at, before = (await q('SELECT id, updated_at FROM products WHERE user_uuid=$1 ORDER BY id', [A]));
    await api('POST', `/api/shopify/${A}/sync`); store = await synced(stamp);
    check('syncing again changes nothing', JSON.stringify(before) === JSON.stringify(await q('SELECT id, updated_at FROM products WHERE user_uuid=$1 ORDER BY id', [A])) && shop.webhooks.length === 5);

    const mug = await product('Preorder Mug');
    r = await api('PUT', `/api/products/${A}/${large.id}`, { name: 'Mine', price: 1 });
    check('a Shopify product is not edited here', r.status === 409 && /Shopify/.test(r.json.message), r);
    check('only its category is', (await api('PUT', `/api/products/${A}/${large.id}`, { category: 'Shirts' })).status === 200 && (await product('Linen Shirt - L')).metadata.category === 'Shirts');
    check('nor deleted here', (await api('DELETE', `/api/products/${A}/${large.id}`)).status === 409 && !!(await product('Linen Shirt - L')));
    const imported = await require(path.join(backend, 'services/catalogImportService.js')).importFromFile(A, 'json', Buffer.from(JSON.stringify([{ name: 'Canvas Tote', price: 5 }, { name: 'New Belt', price: 50 }])), 'x.json');
    check('a file import skips them too', imported.skipped === 1 && imported.imported === 1 && Number((await product('Canvas Tote')).price) === 900, imported);

    // ---------- changes ----------
    const hook = (topic, body, { domain = SHOP, signature } = {}) => {
      const raw = JSON.stringify(body);
      return fetch(`${BASE}/api/shopify/webhooks`, { method: 'POST', body: raw, headers: { 'Content-Type': 'application/json', 'X-Shopify-Topic': topic, 'X-Shopify-Shop-Domain': domain, 'X-Shopify-Hmac-Sha256': signature ?? shopify.sign(raw, 'base64') } }).then((x) => x.status);
    };
    check('messages without a valid signature are refused', (await hook('products/update', { id: 1 }, { signature: 'nope' })) === 401 && (await hook('app/uninstalled', {}, { signature: '' })) === 401);
    check('messages for unknown shops are ignored', (await hook('products/update', { id: 1 }, { domain: 'nobody.myshopify.com' })) === 200);
    shop.products[1].variants[0].price = '950.00';
    const reads = shopify.log.filter((l) => l.op === 'product').length;
    await Promise.all([1, 2, 3, 4].map(() => hook('products/update', { id: 2 })));
    check('a new price arrives by itself', !!(await until(async () => Number((await product('Canvas Tote')).price) === 950)));
    check('a burst of messages is one read', shopify.log.filter((l) => l.op === 'product').length === reads + 1);
    shop.products[0].variants[1].stock = 3;
    await hook('inventory_levels/update', { inventory_item_id: 129, available: 3 });
    check('new stock arrives by itself', !!(await until(async () => (await product('Linen Shirt - M')).stock_quantity === 3)));
    shop.products[0].variants.splice(0, 1);
    await hook('products/update', { id: 1 });
    check('a size that is gone is removed, the others stay', !!(await until(async () => !(await product('Linen Shirt - S')))) && !!(await product('Linen Shirt - M')));
    shop.products.push({ id: 6, title: 'Wool Cap', handle: 'wool-cap', productType: 'Caps', variants: [{ id: 61, title: 'Default Title', price: '600', stock: 2 }] });
    await hook('products/create', { id: 6 });
    check('a new product appears, with its type as category', !!(await until(async () => (await product('Wool Cap'))?.metadata.category === 'Caps')));
    const removed = shop.products.splice(shop.products.findIndex((p) => p.id === 6), 1)[0];
    await hook('products/delete', { id: 6 });
    check('a deleted one goes', !!(await until(async () => !(await product('Wool Cap')))));
    const keep = shop.products.splice(0);
    await api('POST', `/api/shopify/${A}/sync`); store = await synced(store.last_synced_at);
    check('an empty answer does not empty the list', (await q('SELECT 1 FROM products WHERE user_uuid=$1 AND shopify_variant_id IS NOT NULL', [A])).length === 5);
    shop.products.push(...keep);
    shopify.state.failNext.push({ op: 'productVariants', how: 'down' });
    await api('POST', `/api/shopify/${A}/sync`);
    store = await until(async () => { const s = (await api('GET', `/api/shopify/${A}`)).json.data.store; return s.sync_error && !s.syncing && s; });
    check('a failed read is reported and removes nothing', /problems/.test(store?.sync_error) && !!(await product('Canvas Tote')), store);
    shopify.state.failNext.push({ op: 'productVariants', how: 'throttled' });
    await api('POST', `/api/shopify/${A}/sync`); store = await synced(store.last_synced_at);
    check('it waits when Shopify says slow down', store?.sync_error === null, store);

    // ---------- orders ----------
    const variant = (id) => shop.products.flatMap((p) => p.variants).find((v) => v.id === id);
    o = await order('923001234567', 'Linen Shirt - L', 2);
    let row = await settled(o.id, 'sent');
    const made = shop.orders[0];
    check('an order on WhatsApp is created in Shopify', row?.shopify_order_name === made.name && shop.orders.length === 1, row);
    check('with the right item, price and amount', made.input.lineItems.length === 1 && made.input.lineItems[0].variantId === 'gid://shopify/ProductVariant/13' && made.input.lineItems[0].quantity === 2 && made.input.lineItems[0].priceSet.shopMoney.amount === '2700' && made.input.currency === 'PKR', made.input);
    check('unpaid, with address, phone and name', made.input.financialStatus === 'PENDING' && made.input.shippingAddress.address1 === 'House 12, Street 4, Gulberg, Lahore' && made.input.shippingAddress.city === 'Lahore' && made.input.shippingAddress.countryCode === 'PK' && made.input.shippingAddress.phone === '+923001234567' && made.input.shippingAddress.firstName === 'Sana' && made.input.shippingAddress.lastName === 'Malik', made.input);
    check('Shopify does not message the customer', made.options.sendReceipt === false);
    check('stock goes down in both', variant(13).stock === 7 && (await product('Linen Shirt - L')).stock_quantity === 7);
    r = await api('PATCH', `/api/orders/${o.id}/status`, { status: 'cancelled' });
    row = await settled(o.id, 'cancelled');
    check('cancelling here cancels there and returns the stock', r.status === 200 && !!row && !!made.cancelledAt && variant(13).stock === 9 && (await product('Linen Shirt - L')).stock_quantity === 9, row);
    r = await api('PATCH', `/api/orders/${o.id}/status`, { status: 'confirmed' });
    check('and that is final', r.status === 409 && /Shopify/.test(r.json.message), r);

    const orders = require(path.join(backend, 'services/shopifyOrderService.js'));
    const later = () => q(`UPDATE orders SET shopify_tried_at = now() - interval '3 hours', created_at = now() - interval '3 hours' WHERE shopify_status IN ('waiting','cancelling')`);
    shopify.state.failNext.push({ op: 'orderCreate', how: 'lost' });
    o = await order('923001234568', 'Canvas Tote', 1);
    row = await until(async () => { const x = await orderRow(o.id); return x.shopify_error && x; });
    check('a lost answer leaves the order waiting', row.shopify_status === 'waiting' && shop.orders.length === 2, row);
    await orders.processDue();
    check('it is not tried again right away', (await orderRow(o.id)).shopify_attempts === 1);
    await later(); await orders.processDue();
    row = await orderRow(o.id);
    check('then it is found, not created twice', row.shopify_status === 'sent' && shop.orders.length === 2 && row.shopify_order_name === shop.orders[1].name, row);

    shopify.state.failNext.push({ op: 'orderCreate', how: 'down' });
    o = await order('923001234569', 'Canvas Tote', 1);
    await until(async () => (await orderRow(o.id)).shopify_error);
    await later(); await Promise.all([orders.processDue(), orders.processDue(), orders.processDue()]);
    check('three workers at once create one order', (await orderRow(o.id)).shopify_status === 'sent' && shop.orders.length === 3, shop.orders.length);

    variant(21).stock = 0; // sold in the shop a second ago
    o = await order('923001234570', 'Canvas Tote', 1);
    row = await settled(o.id, 'failed');
    check('too little stock in Shopify is reported', /less in stock/.test(row?.shopify_error) && shop.orders.length === 3, row);
    check('only the owner can try again', (await api('POST', `/api/shopify/${B}/orders/${o.id}/retry`, {}, B)).status === 404);
    variant(21).stock = 5;
    r = await api('POST', `/api/shopify/${A}/orders/${o.id}/retry`);
    check('trying again works', r.json.data.shopify_status === 'sent' && shop.orders.length === 4, r);
    check('and not twice', (await api('POST', `/api/shopify/${A}/orders/${o.id}/retry`)).status === 409);

    shop.badPhone = true;
    o = await order('923001234571', 'Gift Card', 3, 'near the big mosque');
    row = await settled(o.id, 'sent');
    const plain = shop.orders[shop.orders.length - 1].input;
    check('a phone number Shopify refuses moves to the note', !!row && !plain.phone && /\+923001234571/.test(plain.note) && plain.shippingAddress.city === undefined, plain);
    check('a product without counted stock can always be ordered', (await product('Gift Card')).always_in_stock && (await product('Gift Card')).stock_quantity === 0 && mug.always_in_stock);
    shop.badPhone = false;
    await say('923001234572', 'hello');
    o = await say('923001234572', 'a belt', { intent: 'order', order_items: [{ product_ref: refOf('New Belt'), quantity: 1 }] });
    check('stock is kept for products from here as well', !o.draft && /sold out/i.test(o.text), o.text);
    await q(`UPDATE products SET stock_quantity=5 WHERE name='New Belt'`);
    o = await order('923001234572', 'New Belt', 1);
    await settled(o.id, 'sent');
    check('a product Shopify does not know goes in by name', shop.orders[shop.orders.length - 1].input.lineItems[0].title === 'New Belt');

    // ---------- tokens ----------
    const refreshes = () => shopify.log.filter((l) => l.op === 'token:refresh_token').length;
    await q(`UPDATE shopify_stores SET access_expires_at = now()`);
    const oldToken = shop.token;
    await Promise.all([api('POST', `/api/shopify/${A}/sync`), order('923001234573', 'Gift Card', 1).then((x) => settled(x.id, 'sent'))]);
    await synced(store.last_synced_at);
    check('an old token is renewed once', refreshes() === 1 && shop.token !== oldToken && new Date((await q('SELECT * FROM shopify_stores'))[0].access_expires_at) > new Date(), refreshes());
    shop.token = 'x'; shop.refresh = 'y';
    o = await order('923001234574', 'Gift Card', 1);
    await until(async () => (await q('SELECT status FROM shopify_stores'))[0].status === 'needs_reconnect');
    row = await until(async () => { const x = await orderRow(o.id); return x.shopify_error && x; });
    check('a dead connection is shown, and the order waits for it', (await api('GET', `/api/shopify/${A}`)).json.data.store.status === 'needs_reconnect' && row.shopify_status === 'waiting', row);
    shop.codes.add('good-code');
    r = await finishWith(shopify.callback(SHOP, (await connectUrl()).searchParams.get('state')));
    await later(); await orders.processDue();
    check('after connecting again it is sent', r.status === 200 && (await orderRow(o.id)).shopify_status === 'sent' && (await q('SELECT 1 FROM shopify_stores')).length === 1, r);

    // ---------- other accounts, leaving ----------
    shop.codes.add('good-code');
    r = await finishWith(shopify.callback(SHOP, (await connectUrl(B)).searchParams.get('state')), B);
    check('a shop belongs to one account', r.status === 409, r);
    check("another account's shop is off limits", (await api('GET', `/api/shopify/${A}`, null, B)).status === 403 && (await api('DELETE', `/api/shopify/${A}`, null, B)).status === 403);
    check('a second shop needs a disconnect first', (await api('POST', `/api/shopify/${A}/connect`, { shop: 'second' })).status === 409);
    const sent = (await q(`SELECT * FROM orders WHERE shopify_status='sent' LIMIT 1`))[0];
    await hook('customers/redact', { orders_to_redact: [Number(sent.shopify_order_id.split('/').pop())] });
    row = await orderRow(sent.id);
    check('a request to forget a customer is carried out', row.contact === null && row.customer_name === null && row.delivery_address === null && Number(row.total_price) > 0 && (await q('SELECT 1 FROM orders WHERE contact IS NULL')).length === 1, row);
    await hook('app/uninstalled', {});
    check('an old "removed" message does not cut a working connection', (await q('SELECT 1 FROM shopify_stores')).length === 1);
    shop.token = 'x'; shop.refresh = 'y';
    const [stuck, there] = await q(`SELECT id FROM orders WHERE shopify_status='sent' LIMIT 2`);
    await q(`UPDATE orders SET shopify_status='waiting' WHERE id=$1`, [stuck.id]);
    await hook('app/uninstalled', {});
    check('orders that were still waiting are shown as not sent', (await orderRow(stuck.id)).shopify_status === 'failed' && /disconnected/.test((await orderRow(stuck.id)).shopify_error));
    r = await api('PATCH', `/api/orders/${there.id}/status`, { status: 'cancelled' });
    row = await settled(there.id, 'cancel_failed');
    check('cancelling later says it is still open in Shopify', r.status === 200 && /No Shopify shop/.test(row?.shopify_error), row);
    const left = await q('SELECT * FROM products WHERE user_uuid=$1', [A]);
    check('removing the app disconnects, and the products stay', !(await q('SELECT 1 FROM shopify_stores')).length && left.length >= 7 && left.every((p) => !p.shopify_variant_id), left.length);
    check('and can be edited here again', (await api('PUT', `/api/products/${A}/${large.id}`, { price: 1 })).status === 200);
    o = await order('923001234575', 'New Belt', 1);
    check('orders are ordinary ones again', (await orderRow(o.id)).shopify_status === null);
    delete process.env.SHOPIFY_CLIENT_SECRET;
    check('without the app keys it is off', (await api('GET', `/api/shopify/${A}`)).json.data.configured === false && (await api('POST', `/api/shopify/${A}/connect`, { shop: 'demo-shop' })).status === 503 && (await hook('app/uninstalled', {}, { signature: crypto.createHmac('sha256', '').update('{}').digest('base64') })) === 500);
    void removed;
  } catch (error) {
    check('no unexpected error', false, error.stack);
  }
  console.log(failures ? `\n${failures} FAILED` : '\nAll passed');
  finish(failures ? 1 : 0);
})();
