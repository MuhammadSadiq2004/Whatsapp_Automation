const supabase = require('../config/supabase');
const { encryptSecret, decryptSecret, isEncryptionConfigured } = require('../config/crypto');
const client = require('./shopifyClient');

/** The Shopify shop of each brand (table: shopify_stores) and calls made on its behalf. */

const REFRESH_BEFORE_MS = 5 * 60 * 1000;

// Postgres / PostgREST codes for "this table does not exist" (migration 012 not run yet)
const isMissingTable = (error) => error?.code === '42P01' || error?.code === 'PGRST205';

const find = async (column, value) => {
  const { data, error } = await supabase.from('shopify_stores').select('*').eq(column, value).maybeSingle();
  if (isMissingTable(error)) return null;
  if (error) throw new Error(error.message || 'Failed to load the Shopify shop');
  return data || null;
};
const forTenant = (tenant) => find('user_uuid', tenant);
const forShop = (shop) => find('shop_domain', shop);

const update = async (store, patch) => {
  const { error } = await supabase.from('shopify_stores').update(patch).eq('id', store.id);
  if (error) throw new Error(error.message || 'Failed to update the Shopify shop');
  Object.assign(store, patch);
};

/** The public https address of this backend, which Shopify needs to tell us about changes at once. */
const webhookUrl = () => {
  const base = (process.env.PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  return /^https:\/\/[^/]+/.test(base) ? `${base}/api/shopify/webhooks` : null;
};

const tokenFields = (tokens) => ({
  access_token_encrypted: encryptSecret(tokens.access_token),
  access_expires_at: tokens.expires_at,
  refresh_token_encrypted: tokens.refresh_token ? encryptSecret(tokens.refresh_token) : null,
  status: 'active'
});

// store id -> the refresh under way, so parallel calls share one
const refreshing = new Map();

const refresh = (store) => {
  if (!refreshing.has(store.id)) {
    refreshing.set(store.id, (async () => {
      // Another process may have just done it
      const latest = await find('id', store.id);
      if (!latest) throw client.shopifyError('auth', 'This shop is no longer connected');
      if (latest.access_token_encrypted === store.access_token_encrypted) {
        if (!latest.refresh_token_encrypted) throw client.shopifyError('auth', 'Shopify no longer accepts this connection');
        await update(latest, tokenFields(await client.refreshTokens(latest.shop_domain, decryptSecret(latest.refresh_token_encrypted))));
      }
      return latest;
    })().finally(() => refreshing.delete(store.id)));
  }
  return refreshing.get(store.id).then((latest) => Object.assign(store, latest));
};

/** Call the shop's API, renewing the token when needed. A dead connection is marked for the dashboard. */
const call = async (store, query, variables) => {
  try {
    if (store.access_expires_at && new Date(store.access_expires_at) - Date.now() < REFRESH_BEFORE_MS) await refresh(store);
    try {
      return await client.graphql(store.shop_domain, decryptSecret(store.access_token_encrypted), query, variables);
    } catch (error) {
      if (error.kind !== 'auth') throw error;
      await refresh(store);
      return await client.graphql(store.shop_domain, decryptSecret(store.access_token_encrypted), query, variables);
    }
  } catch (error) {
    if (error.kind === 'auth') await update(store, { status: 'needs_reconnect' }).catch(() => {});
    throw error;
  }
};

/** Where to send the shop owner to approve the connection. */
const startConnect = async (tenant, input) => {
  if (!client.isConfigured() || !isEncryptionConfigured()) throw client.userError('Shopify is not set up on this server yet.', 503);
  const shop = client.cleanShop(input);
  const { error } = await supabase.from('shopify_stores').select('id').limit(1);
  if (isMissingTable(error)) throw client.userError('Run migration 012_shopify.sql first.', 503);
  const current = await forTenant(tenant);
  if (current && current.shop_domain !== shop) throw client.userError(`${current.shop_domain} is connected. Disconnect it first.`, 409);
  return client.authorizeUrl(tenant, shop);
};

const TAKEN = 'This shop is connected to another account here. Disconnect it there first.';

/** The owner approved: swap the code for tokens and save the shop. */
const finishConnect = async (tenant, rawQuery) => {
  if (!client.isConfigured()) throw client.userError('Shopify is not set up on this server yet.', 503);
  const { shop, code } = client.readCallback(tenant, rawQuery);
  const other = await forShop(shop);
  if (other && other.user_uuid !== tenant) throw client.userError(TAKEN, 409);

  let tokens, info;
  try {
    tokens = await client.exchangeCode(shop, code);
    info = (await client.graphql(shop, tokens.access_token, '{ shop { name currencyCode primaryDomain { host } shopAddress { countryCodeV2 } } }')).shop;
  } catch (error) {
    if (error.kind) throw client.userError(`${error.message}. Start the connection again.`, 502);
    throw error;
  }
  const { data, error } = await supabase
    .from('shopify_stores')
    .upsert({
      user_uuid: tenant,
      shop_domain: shop,
      shop_name: info.name,
      site_host: info.primaryDomain?.host || shop,
      currency: info.currencyCode,
      country: info.shopAddress?.countryCodeV2 || null,
      sync_error: null,
      ...tokenFields(tokens)
    }, { onConflict: 'user_uuid' })
    .select()
    .single();
  if (error?.code === '23505') throw client.userError(TAKEN, 409);
  if (error) throw new Error(error.message || 'Failed to save the Shopify shop');
  return data;
};

const activeStores = async () => {
  const { data, error } = await supabase.from('shopify_stores').select('*').eq('status', 'active').order('created_at', { ascending: true });
  if (isMissingTable(error)) return [];
  if (error) throw new Error(error.message);
  return data;
};

/** Forget the shop. Its products stay as ordinary ones, which can be edited here again. */
const disconnect = async (tenant) => {
  const { data, error } = await supabase.from('shopify_stores').delete().eq('user_uuid', tenant).select('id');
  if (error) throw new Error(error.message);
  if (!data.length) return false;
  // Nothing sends these any more. Marked as failed, so the owner sees them.
  for (const [from, to, message] of [
    ['waiting', 'failed', 'The shop was disconnected before this order reached it.'],
    ['cancelling', 'cancel_failed', 'The shop was disconnected before the order was cancelled there.']
  ]) {
    const { error: orderError } = await supabase.from('orders').update({ shopify_status: to, shopify_error: message }).eq('user_uuid', tenant).eq('shopify_status', from);
    if (orderError) throw new Error(orderError.message);
  }
  for (;;) {
    const { data: linked, error: readError } = await supabase.from('products').select('id').eq('user_uuid', tenant).neq('shopify_variant_id', '').limit(100);
    if (readError) throw new Error(readError.message);
    if (!linked.length) return true;
    const { error: unlinkError } = await supabase.from('products')
      .update({ shopify_product_id: null, shopify_variant_id: null, shopify_inventory_id: null, always_in_stock: false })
      .in('id', linked.map((p) => p.id));
    if (unlinkError) throw new Error(unlinkError.message);
  }
};

module.exports = { forTenant, forShop, activeStores, update, call, startConnect, finishConnect, disconnect, webhookUrl, isMissingTable };
