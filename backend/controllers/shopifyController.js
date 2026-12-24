const supabase = require('../config/supabase');
const client = require('../services/shopifyClient');
const stores = require('../services/shopifyStoreService');
const sync = require('../services/shopifySyncService');
const orders = require('../services/shopifyOrderService');
const botSettings = require('../services/botSettingsService');
const { isEncryptionConfigured } = require('../config/crypto');

const handle = (fn) => async (req, res) => {
  try {
    res.status(200).json({ success: true, data: await fn(req) });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ success: false, message: error.message });
    console.error('Shopify error:', error.message);
    res.status(500).json({ success: false, message: 'Something went wrong. Try again.' });
  }
};

/** What the dashboard may see (never the tokens) */
const status = async (tenant) => {
  const store = await stores.forTenant(tenant);
  let products = 0;
  if (store) {
    const { count, error } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('user_uuid', tenant).neq('shopify_variant_id', '');
    if (error) throw new Error(error.message);
    products = count;
  }
  return {
    configured: client.isConfigured() && isEncryptionConfigured(),
    // For whoever sets up the server: what to enter in the Shopify app
    redirect_url: client.redirectUri(),
    store: store && {
      shop_domain: store.shop_domain,
      shop_name: store.shop_name,
      status: store.status,
      products,
      syncing: sync.isReading(tenant),
      live_updates: store.live_updates,
      last_synced_at: store.last_synced_at,
      sync_error: store.sync_error
    }
  };
};

const connected = async (tenant) => {
  const store = await stores.forTenant(tenant);
  if (!store) throw client.userError('No Shopify shop is connected', 404);
  return store;
};

/** customers/redact: Shopify asks us to forget the person behind these orders */
const forgetCustomer = async (store, payload) => {
  const ids = (Array.isArray(payload.orders_to_redact) ? payload.orders_to_redact : []).map((id) => `gid://shopify/Order/${id}`);
  if (!ids.length) return;
  const { error } = await supabase.from('orders').update({ contact: null, customer_name: null, delivery_address: null })
    .eq('user_uuid', store.user_uuid).in('shopify_order_id', ids);
  if (error) throw new Error(error.message);
};

/** The shop removed the app. Shopify may repeat this for hours, so check it wasn't installed again since. */
const uninstalled = async (store) => {
  try {
    await stores.call(store, '{ shop { name } }');
  } catch (error) {
    if (error.kind !== 'auth') throw error;
    await stores.disconnect(store.user_uuid);
    console.log(`🛍️ Shopify ${store.shop_domain} removed the app`);
  }
};

const TOPICS = {
  'products/create': (store, p) => sync.productChanged(store.user_uuid, p.id),
  'products/update': (store, p) => sync.productChanged(store.user_uuid, p.id),
  'products/delete': (store, p) => sync.productChanged(store.user_uuid, p.id),
  'inventory_levels/update': (store, p) => sync.stockChanged(store.user_uuid, p.inventory_item_id),
  'app/uninstalled': uninstalled,
  'shop/redact': uninstalled,
  'customers/redact': forgetCustomer
  // shortcut: customers/data_request is only acknowledged. Needed before listing in the Shopify App Store.
};

/** Shopify's messages. Anything but a 200 makes Shopify send it again. */
const webhook = async (req, res) => {
  if (!process.env.SHOPIFY_CLIENT_SECRET) return res.sendStatus(500);
  if (!client.isFromShopify(req.rawBody, req.get('x-shopify-hmac-sha256'))) return res.sendStatus(401);
  try {
    const action = TOPICS[req.get('x-shopify-topic')];
    const store = action && await stores.forShop(String(req.get('x-shopify-shop-domain') || '').toLowerCase());
    if (store) await action(store, req.body || {});
    res.sendStatus(200);
  } catch (error) {
    console.error('❌ Shopify webhook failed:', error.message);
    res.sendStatus(500);
  }
};

module.exports = {
  getStatus: handle((req) => status(req.tenant)),
  connect: handle(async (req) => ({ url: await stores.startConnect(req.tenant, req.body?.shop) })),
  finish: handle(async (req) => {
    const store = await stores.finishConnect(req.tenant, req.body?.query);
    // From now on the stock numbers are real, so the bot keeps to them
    await botSettings.saveSettings(req.tenant, { track_stock: true });
    sync.syncAll(store).catch((error) => console.error('❌ Shopify sync failed:', error.message));
    return status(req.tenant);
  }),
  syncNow: handle(async (req) => {
    const store = await connected(req.tenant);
    if (store.status !== 'active') throw client.userError('Connect the shop again first', 409);
    sync.syncAll(store).catch((error) => console.error('❌ Shopify sync failed:', error.message));
    return status(req.tenant);
  }),
  disconnect: handle(async (req) => {
    await connected(req.tenant);
    await stores.disconnect(req.tenant);
    return status(req.tenant);
  }),
  retryOrder: handle((req) => orders.retry(req.tenant, req.params.order_id)),
  webhook
};
