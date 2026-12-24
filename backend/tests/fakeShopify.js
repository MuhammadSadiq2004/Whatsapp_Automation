// A stand-in for Shopify: answers the app's calls to *.myshopify.com from memory.
// Everything else goes to the real fetch, so the tests can still call the backend.
const crypto = require('crypto');

const createFakeShopify = ({ clientId, clientSecret }) => {
  const shops = new Map();
  const realFetch = global.fetch;
  const log = [];            // { shop, op, variables }
  const state = { failNext: [], pageSize: null };
  let counter = 1000;
  const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const issue = (shop) => {
    shop.token = `shpat_${crypto.randomBytes(8).toString('hex')}`;
    shop.refresh = `shprt_${crypto.randomBytes(8).toString('hex')}`;
    return reply(200, { access_token: shop.token, refresh_token: shop.refresh, expires_in: shop.expiresIn, refresh_token_expires_in: 7776000, scope: shop.scope });
  };

  /** products: [{ id, title, handle, status, productType, description, image, variants: [{ id, title, price, stock, tracked, policy }] }] */
  const addShop = (domain, products = [], extra = {}) => {
    const shop = { domain, name: 'Demo Shop', currency: 'PKR', host: `www.${domain.split('.')[0]}.pk`, country: 'PK', scope: 'read_products,read_inventory,write_orders', expiresIn: 3600, codes: new Set(['good-code']), products, orders: [], webhooks: [], ...extra };
    shops.set(domain, shop);
    return shop;
  };

  const productNode = (p) => ({
    id: `gid://shopify/Product/${p.id}`, title: p.title, handle: p.handle, status: p.status || 'ACTIVE', productType: p.productType || '', description: p.description || '',
    hasOnlyDefaultVariant: p.variants.length === 1 && p.variants[0].title === 'Default Title', category: p.category ? { name: p.category } : null,
    featuredMedia: p.image ? { preview: { image: { url: p.image } } } : null
  });
  const variantNode = (v) => ({
    id: `gid://shopify/ProductVariant/${v.id}`, title: v.title, price: v.price, inventoryQuantity: v.stock, inventoryPolicy: v.policy || 'DENY',
    inventoryItem: { id: `gid://shopify/InventoryItem/${v.id}9`, tracked: v.tracked !== false }, media: { nodes: v.image ? [{ preview: { image: { url: v.image } } }] : [] }
  });
  const pageOf = (list, first, after) => {
    const from = after ? Number(after) : 0, size = state.pageSize || first;
    return { nodes: list.slice(from, from + size), pageInfo: { hasNextPage: from + size < list.length, endCursor: String(from + size) } };
  };

  const operations = {
    shop: (shop) => ({ shop: { name: shop.name, currencyCode: shop.currency, primaryDomain: { host: shop.host }, shopAddress: { countryCodeV2: shop.country } } }),
    productVariants: (shop, { after }) => ({ productVariants: pageOf(shop.products.flatMap((p) => p.variants.map((v) => ({ ...variantNode(v), product: productNode(p) }))), 100, after) }),
    product: (shop, { id, after }) => {
      const p = shop.products.find((x) => `gid://shopify/Product/${x.id}` === id);
      return { product: p ? { ...productNode(p), variants: pageOf(p.variants.map(variantNode), 100, after) } : null };
    },
    webhookSubscriptionCreate: (shop, { topic, input }) => {
      const taken = shop.webhooks.some((w) => w.topic === topic && w.uri === input.uri);
      if (!taken) shop.webhooks.push({ topic, ...input });
      return { webhookSubscriptionCreate: { userErrors: taken ? [{ message: 'Address for this topic has already been taken' }] : [] } };
    },
    orderCreate: (shop, { order, options }) => {
      const refuse = (code, field, message) => ({ orderCreate: { order: null, userErrors: [{ code, field, message }] } });
      if (shop.badPhone && (order.phone || order.shippingAddress?.phone)) return refuse('INVALID', ['order', 'phone'], 'Phone is invalid');
      const lines = order.lineItems.map((l) => ({ l, v: shop.products.flatMap((p) => p.variants).find((v) => `gid://shopify/ProductVariant/${v.id}` === l.variantId) }));
      if (lines.some(({ l, v }) => l.variantId && !v)) return refuse('INVALID', ['order', 'lineItems'], 'Variant not found');
      if (options.inventoryBehaviour === 'DECREMENT_OBEYING_POLICY') {
        const counted = lines.filter(({ v }) => v && v.tracked !== false);
        if (counted.some(({ l, v }) => (v.policy || 'DENY') === 'DENY' && v.stock < l.quantity)) return refuse('INVENTORY_CLAIM_FAILED', ['order'], 'Unable to claim inventory');
        for (const { l, v } of counted) v.stock -= l.quantity;
      }
      const created = { id: `gid://shopify/Order/${++counter}`, name: `#${counter}`, input: order, options, cancelledAt: null };
      shop.orders.push(created);
      return { orderCreate: { order: { id: created.id, name: created.name }, userErrors: [] } };
    },
    orders: (shop, { query }) => ({ orders: { nodes: shop.orders.filter((o) => query === `source_identifier:"${o.input.sourceIdentifier}"`).map((o) => ({ id: o.id, name: o.name, sourceIdentifier: o.input.sourceIdentifier })) } }),
    order: (shop, { id }) => ({ order: shop.orders.find((o) => o.id === id) || null }),
    orderCancel: (shop, { id }) => {
      const order = shop.orders.find((o) => o.id === id);
      if (!order || order.cancelledAt) return { orderCancel: { orderCancelUserErrors: [{ message: order ? 'Order is already cancelled' : 'Order not found' }] } };
      order.cancelledAt = new Date().toISOString();
      for (const l of order.input.lineItems) {
        const v = shop.products.flatMap((p) => p.variants).find((x) => `gid://shopify/ProductVariant/${x.id}` === l.variantId);
        if (v && v.tracked !== false) v.stock += l.quantity;
      }
      return { orderCancel: { orderCancelUserErrors: [] } };
    }
  };

  const handle = async (url, options) => {
    const shop = shops.get(url.hostname);
    if (!shop) return reply(404, { errors: 'Not Found' });
    if (url.pathname === '/admin/oauth/access_token') {
      const body = new URLSearchParams(options.body);
      log.push({ shop: shop.domain, op: `token:${body.get('grant_type') || 'code'}`, variables: Object.fromEntries(body) });
      if (body.get('client_id') !== clientId || body.get('client_secret') !== clientSecret) return reply(400, { error: 'invalid_client' });
      if (body.get('grant_type') === 'refresh_token') return body.get('refresh_token') === shop.refresh ? issue(shop) : reply(401, { error: 'invalid_grant' });
      // A code works once
      return body.get('expiring') === '1' && shop.codes.delete(body.get('code')) ? issue(shop) : reply(400, { error: 'invalid_request' });
    }
    if (options.headers['X-Shopify-Access-Token'] !== shop.token) return reply(401, { errors: '[API] Invalid API key or access token' });
    const { query, variables = {} } = JSON.parse(options.body);
    const op = /\{\s*(\w+)/.exec(query)[1];
    log.push({ shop: shop.domain, op, variables });
    // failNext: { op, how }. 'lost' does the work but loses the answer
    const i = state.failNext.findIndex((f) => f.op === op);
    const fail = i >= 0 ? state.failNext.splice(i, 1)[0].how : null;
    if (fail === 'down') return reply(503, {});
    if (fail === 'throttled') return reply(200, { errors: [{ message: 'Throttled', extensions: { code: 'THROTTLED' } }], extensions: { cost: { requestedQueryCost: 50, throttleStatus: { currentlyAvailable: 0, restoreRate: 100 } } } });
    if (fail === 'denied') return reply(200, { errors: [{ message: 'Access denied for this field', extensions: { code: 'ACCESS_DENIED' } }] });
    const data = operations[op](shop, variables);
    if (fail === 'lost') throw new TypeError('fetch failed');
    return reply(200, { data });
  };

  global.fetch = (input, options = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url || input);
    return url.hostname.endsWith('.myshopify.com') ? handle(url, options) : realFetch(input, options);
  };

  const sign = (text, encoding) => crypto.createHmac('sha256', clientSecret).update(text).digest(encoding);
  /** What Shopify adds to the return address after the owner approves */
  const callback = (shop, state, code = 'good-code') => {
    const pairs = [['code', code], ['host', Buffer.from(`admin.shopify.com/store/${shop.split('.')[0]}`).toString('base64')], ['shop', shop], ['state', state], ['timestamp', String(Math.floor(Date.now() / 1000))]];
    return `?${new URLSearchParams([...pairs, ['hmac', sign(pairs.map(([k, v]) => `${k}=${v}`).join('&'), 'hex')]])}`;
  };
  return { shops, addShop, log, state, callback, sign };
};

module.exports = { createFakeShopify };
