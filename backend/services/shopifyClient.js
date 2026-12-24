const crypto = require('crypto');

/**
 * Talks to Shopify: the permission screen, tokens, signatures and the GraphQL
 * Admin API. Knows nothing about our database.
 *
 * Needs SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET, from the app registered at
 * dev.shopify.com.
 */

const API_VERSION = '2026-10';
const SCOPES = ['read_products', 'read_inventory', 'write_orders'];
const TIMEOUT_MS = 20000;
const STATE_TTL_MS = 15 * 60 * 1000;
const SHOP_PATTERN = /^[a-z0-9][a-z0-9-]{0,60}\.myshopify\.com$/;

const userError = (message, status = 400) => Object.assign(new Error(message), { status });

/**
 * kind: 'auth'       the shop has to connect again
 *       'transient'  may work later (network, limits, Shopify down)
 *       'refused'    trying again won't help
 */
const shopifyError = (kind, message) => Object.assign(new Error(message), { kind });

const clientSecret = () => process.env.SHOPIFY_CLIENT_SECRET || '';
const isConfigured = () => !!(process.env.SHOPIFY_CLIENT_ID && clientSecret());

const sameText = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const hmac = (text, encoding, key = clientSecret()) => crypto.createHmac('sha256', key).update(text).digest(encoding);

/** "myshop", "myshop.myshopify.com" or "admin.shopify.com/store/myshop" -> "myshop.myshopify.com" */
const cleanShop = (input) => {
  const typed = String(input || '').trim().toLowerCase().replace(/^https?:\/\//, '');
  const name = /^admin\.shopify\.com\/store\/([a-z0-9-]+)/.exec(typed)?.[1] || typed.split(/[/?#]/)[0];
  const shop = /^[a-z0-9-]+$/.test(name) ? `${name}.myshopify.com` : name;
  if (!SHOP_PATTERN.test(shop)) throw userError('Enter your Shopify address, like yourshop.myshopify.com. You find it in Shopify under Settings > Domains.');
  return shop;
};

// ---------------------------------------------------------------------------
// Connecting (OAuth). Shopify sends the shop owner back to a dashboard page,
// which passes the answer on with the owner's login. So the answer only counts
// for the account that asked, and nobody can be tricked into connecting their
// shop to someone else's account.
// ---------------------------------------------------------------------------

const redirectUri = () => `${(process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '')}/dashboard/shopify`;
const stateSignature = (body) => hmac(`connect:${body}`, 'base64url');

const authorizeUrl = (tenant, shop) => {
  const body = Buffer.from(JSON.stringify({ t: tenant, s: shop, e: Date.now() + STATE_TTL_MS, n: crypto.randomBytes(12).toString('hex') })).toString('base64url');
  const query = new URLSearchParams({ client_id: process.env.SHOPIFY_CLIENT_ID, scope: SCOPES.join(','), redirect_uri: redirectUri(), state: `${body}.${stateSignature(body)}` });
  return `https://${shop}/admin/oauth/authorize?${query}`;
};

/** Check what Shopify sent back ("?code=...&hmac=..."). Returns { shop, code } or throws. */
const readCallback = (tenant, rawQuery) => {
  const invalid = () => userError("Shopify's answer couldn't be verified. Start the connection again.");
  const params = new URLSearchParams(String(rawQuery || '').replace(/^\?/, ''));
  const given = params.get('hmac') || '';
  const pairs = [...params].filter(([k]) => k !== 'hmac').sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  // Shopify signs the values as sent; its own libraries differ on whether that is before or after URL encoding
  const signed = [pairs.map(([k, v]) => `${k}=${v}`).join('&'), new URLSearchParams(pairs).toString()];
  if (!signed.some((text) => sameText(hmac(text, 'hex'), given))) throw invalid();

  const [body, signature] = (params.get('state') || '').split('.');
  if (!body || !signature || !sameText(stateSignature(body), signature)) throw invalid();
  const state = JSON.parse(Buffer.from(body, 'base64url').toString());
  const shop = params.get('shop') || '';
  if (state.t !== tenant || state.s !== shop || !SHOP_PATTERN.test(shop) || !params.get('code')) throw invalid();
  if (state.e < Date.now()) throw userError('That took too long. Start the connection again.');
  return { shop, code: params.get('code') };
};

const isFromShopify = (rawBody, header) => !!clientSecret() && !!rawBody && sameText(hmac(rawBody, 'base64'), header || '');

const post = async (url, options) => {
  try {
    return await fetch(url, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(TIMEOUT_MS), ...options });
  } catch {
    throw shopifyError('transient', "Shopify didn't answer");
  }
};

const requestTokens = async (shop, fields) => {
  const res = await post(`https://${shop}/admin/oauth/access_token`, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ client_id: process.env.SHOPIFY_CLIENT_ID, client_secret: clientSecret(), ...fields }).toString()
  });
  if (res.status === 429 || res.status >= 500) throw shopifyError('transient', `Shopify is busy (${res.status})`);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.access_token) throw shopifyError('auth', 'Shopify no longer accepts this connection');
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token || null,
    expires_at: data.expires_in ? new Date(Date.now() + data.expires_in * 1000).toISOString() : null,
    scopes: String(data.scope || '').split(',').map((s) => s.trim())
  };
};

const exchangeCode = async (shop, code) => {
  const tokens = await requestTokens(shop, { code, expiring: '1' });
  const missing = SCOPES.filter((s) => !tokens.scopes.includes(s) && !tokens.scopes.includes(s.replace(/^read_/, 'write_')));
  if (missing.length) throw userError(`Shopify didn't give every permission (missing: ${missing.join(', ')}). Connect again and approve all of them.`);
  return tokens;
};
const refreshTokens = (shop, refreshToken) => requestTokens(shop, { grant_type: 'refresh_token', refresh_token: refreshToken });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** One GraphQL call. Waits when Shopify says we are going too fast. */
const graphql = async (shop, token, query, variables = {}) => {
  for (let attempt = 1; ; attempt++) {
    const res = await post(`https://${shop}/admin/api/${API_VERSION}/graphql.json`, {
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
      body: JSON.stringify({ query, variables })
    });
    if (res.status === 401) throw shopifyError('auth', 'Shopify no longer accepts this connection');
    if (res.status >= 500) throw shopifyError('transient', `Shopify is having problems (${res.status})`);
    const json = res.status === 429 ? null : await res.json().catch(() => null);
    const errors = Array.isArray(json?.errors) ? json.errors : json?.errors ? [{ message: String(json.errors) }] : [];
    if (res.status === 429 || errors.some((e) => e.extensions?.code === 'THROTTLED')) {
      if (attempt >= 5) throw shopifyError('transient', 'Shopify is limiting requests');
      const { requestedQueryCost = 0, throttleStatus } = json?.extensions?.cost || {};
      const missing = requestedQueryCost - (throttleStatus?.currentlyAvailable || 0);
      await sleep(Math.min(20000, Math.max(1000, throttleStatus?.restoreRate ? (missing / throttleStatus.restoreRate) * 1000 : 2000 * attempt)));
      continue;
    }
    if (errors.some((e) => e.extensions?.code === 'INTERNAL_SERVER_ERROR')) throw shopifyError('transient', 'Shopify is having problems');
    if (!res.ok || errors.length || !json?.data) throw shopifyError('refused', errors[0]?.message || `Shopify refused the request (${res.status})`);
    return json.data;
  }
};

module.exports = {
  SCOPES, isConfigured, cleanShop, redirectUri, authorizeUrl, readCallback, isFromShopify,
  exchangeCode, refreshTokens, graphql, userError, shopifyError
};
