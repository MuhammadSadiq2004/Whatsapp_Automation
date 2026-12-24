const supabase = require('../config/supabase');
const stores = require('./shopifyStoreService');
const { cleanCategory } = require('./categoryService');

/**
 * Copies products, prices and stock from a brand's Shopify shop. Shopify is
 * always right: whatever it says replaces what is here. Only the category
 * belongs to us.
 *
 * Changes come in at once through Shopify's webhooks when this backend has a
 * public address, and a full read at intervals catches whatever was missed.
 */

const PAGE = 1000;
const BATCH = 200;
const VARIANTS_PER_CALL = 100;
const QUEUE_DELAY_MS = 2000;      // a burst of changes to one product becomes one read
const MANY = 30;                  // with more changed products than this, read everything instead
const FULL_EVERY_MS = 60 * 60 * 1000;
const FULL_EVERY_NO_WEBHOOKS_MS = 15 * 60 * 1000;
const RETRY_AFTER_MS = 5 * 60 * 1000;
const MAX_PRICE = 99999999;       // what the products table can hold
const DEFAULT_CURRENCY = process.env.DEFAULT_CURRENCY || 'Rs.';

const TOPICS = ['PRODUCTS_CREATE', 'PRODUCTS_UPDATE', 'PRODUCTS_DELETE', 'INVENTORY_LEVELS_UPDATE', 'APP_UNINSTALLED'];

const PRODUCT_FIELDS = `id title handle status productType description(truncateAt: 2000) hasOnlyDefaultVariant category { name } featuredMedia { preview { image { url } } }`;
const VARIANT_FIELDS = `id title price inventoryQuantity inventoryPolicy inventoryItem { id tracked } media(first: 1) { nodes { preview { image { url } } } }`;
const ALL_VARIANTS = `query($after: String) { productVariants(first: ${VARIANTS_PER_CALL}, after: $after) { pageInfo { hasNextPage endCursor } nodes { ${VARIANT_FIELDS} product { ${PRODUCT_FIELDS} } } } }`;
const ONE_PRODUCT = `query($id: ID!, $after: String) { product(id: $id) { ${PRODUCT_FIELDS} variants(first: ${VARIANTS_PER_CALL}, after: $after) { pageInfo { hasNextPage endCursor } nodes { ${VARIANT_FIELDS} } } } }`;
const SUBSCRIBE = `mutation($topic: WebhookSubscriptionTopic!, $input: WebhookSubscriptionInput!) { webhookSubscriptionCreate(topic: $topic, webhookSubscription: $input) { userErrors { message } } }`;

/** "gid://shopify/Product/123" -> "123" */
const numericId = (gid) => String(gid).split('/').pop();
/** How prices in the shop's currency are written here */
const currencyLabel = (code) => (code === 'PKR' ? DEFAULT_CURRENCY : code);

const loadProducts = async (tenant) => {
  const all = [];
  for (;;) {
    const { data, error } = await supabase.from('products').select('*').eq('user_uuid', tenant)
      .order('id', { ascending: true }).range(all.length, all.length + PAGE - 1);
    if (error) throw new Error(error.message || 'Failed to load products');
    all.push(...data);
    if (data.length < PAGE) return all;
  }
};

/** What our products row should say for a Shopify variant */
const toFields = (store, variant) => {
  const { product } = variant;
  const quantity = Number(variant.inventoryQuantity) || 0;
  const suffix = product.hasOnlyDefaultVariant ? '' : ` - ${variant.title}`;
  return {
    name: `${product.title.trim().slice(0, Math.max(60, 200 - suffix.length))}${suffix}`.slice(0, 300),
    description: (product.description || '').trim() || null,
    price: Math.round(Number(variant.price) * 100) / 100,
    image_url: variant.media?.nodes?.[0]?.preview?.image?.url || product.featuredMedia?.preview?.image?.url || null,
    stock_quantity: Math.max(0, quantity),
    always_in_stock: !variant.inventoryItem.tracked || variant.inventoryPolicy === 'CONTINUE',
    shopify_product_id: numericId(product.id),
    shopify_variant_id: numericId(variant.id),
    shopify_inventory_id: numericId(variant.inventoryItem.id)
  };
};

const pageUrl = (store, product) => `https://${store.site_host}/products/${product.handle}`;

/** "https://www.shop.pk/products/tee?variant=1" -> "shop.pk/products/tee", to recognise what the website import added */
const pageKey = (url) => {
  try {
    const { hostname, pathname } = new URL(url);
    return `${hostname.replace(/^www\./, '')}${decodeURIComponent(pathname).replace(/\/+$/, '')}`.toLowerCase();
  } catch { return null; }
};

const isSame = (row, fields) => Object.entries(fields).every(([k, v]) => (k === 'price' ? Number(row[k]) === v : (row[k] ?? null) === v));

const removeRows = async (tenant, ids) => {
  for (let i = 0; i < ids.length; i += BATCH) {
    const { error } = await supabase.from('products').delete().eq('user_uuid', tenant).in('id', ids.slice(i, i + BATCH));
    if (error) throw new Error(error.message || 'Failed to remove products');
  }
};

/**
 * Make our products match these variants. `gone(row)` says which linked rows
 * would have been in the list if they still existed.
 */
const apply = async (store, variants, gone) => {
  const tenant = store.user_uuid;
  const rows = await loadProducts(tenant);
  // Reading can take a while, and the shop may have been disconnected since
  if ((await stores.forTenant(tenant))?.id !== store.id) return { added: 0, updated: 0, removed: 0 };
  const byVariant = new Map(rows.filter((r) => r.shopify_variant_id).map((r) => [r.shopify_variant_id, r]));
  const hosts = [store.site_host, store.shop_domain].map((h) => h.replace(/^www\./, '').toLowerCase());

  // Products that were already here, typed in or imported from the same website, are taken over and not doubled
  const free = rows.filter((r) => !r.shopify_variant_id);
  const byName = new Map(), byPage = new Map();
  for (const row of free) {
    const name = row.name.trim().toLowerCase();
    if (!byName.has(name)) byName.set(name, row);
    const page = pageKey(row.metadata?.source_url);
    if (page) byPage.set(page, [...(byPage.get(page) || []), row]);
  }
  const taken = new Set();
  const categories = new Map();
  for (const r of rows) if (r.shopify_product_id && r.metadata?.category) categories.set(r.shopify_product_id, r.metadata.category);

  const selling = variants.filter((v) => {
    const price = Number(v.price);
    return v.product.status === 'ACTIVE' && Number.isFinite(price) && price >= 0 && price <= MAX_PRICE;
  });
  const pagesOf = (product) => hosts.map((h) => `${h}/products/${product.handle}`.toLowerCase());
  // First by name, so that every version finds its own row before one of the page is picked
  const matches = new Map();
  for (const v of selling) {
    const linked = byVariant.get(numericId(v.id));
    const named = !linked && byName.get(toFields(store, v).name.trim().toLowerCase());
    const row = linked || (named && !taken.has(named.id) ? named : null);
    if (row) { matches.set(v, row); taken.add(row.id); }
  }
  const inserts = [], updates = [];
  const syncedPages = new Set();
  for (const v of selling) {
    const fields = toFields(store, v);
    const samePage = pagesOf(v.product).flatMap((p) => { syncedPages.add(p); return byPage.get(p) || []; });
    let row = matches.get(v);
    if (!row && (row = samePage.find((r) => !taken.has(r.id)))) taken.add(row.id);

    const category = row?.metadata?.category || categories.get(fields.shopify_product_id) || samePage.find((r) => r.metadata?.category)?.metadata.category
      || cleanCategory(v.product.productType || v.product.category?.name || '');
    if (category) categories.set(fields.shopify_product_id, category);
    const metadata = { ...(row?.metadata || {}), currency: currencyLabel(store.currency), source_url: pageUrl(store, v.product), ...(category ? { category } : {}) };
    if (!row) inserts.push({ user_uuid: tenant, ...fields, metadata });
    else {
      const sameMetadata = Object.entries(metadata).every(([k, value]) => row.metadata?.[k] === value);
      if (!isSame(row, fields) || !sameMetadata) updates.push({ id: row.id, fields: { ...fields, ...(sameMetadata ? {} : { metadata }) } });
    }
  }

  const seen = new Set(selling.map((v) => numericId(v.id)));
  const stale = [
    ...rows.filter((r) => r.shopify_variant_id && !seen.has(r.shopify_variant_id) && gone(r)),
    // Other copies from the same page of the website
    ...free.filter((r) => !taken.has(r.id) && syncedPages.has(pageKey(r.metadata?.source_url)))
  ].map((r) => r.id);

  const failures = [];
  for (let i = 0; i < updates.length; i += 10) {
    await Promise.all(updates.slice(i, i + 10).map(async ({ id, fields }) => {
      const { error } = await supabase.from('products').update(fields).eq('id', id).eq('user_uuid', tenant);
      if (error) failures.push(error.message);
    }));
  }
  for (let i = 0; i < inserts.length; i += BATCH) {
    const batch = inserts.slice(i, i + BATCH);
    const { error } = await supabase.from('products').insert(batch);
    if (!error) continue;
    // One bad row must not stop the rest
    for (const row of batch) {
      const { error: rowError } = await supabase.from('products').insert([row]);
      if (rowError) failures.push(rowError.message);
    }
  }
  await removeRows(tenant, stale);
  if (failures.length) throw new Error(`${failures.length} product${failures.length === 1 ? '' : 's'} could not be saved: ${failures[0]}`);
  return { added: inserts.length, updated: updates.length, removed: stale.length };
};

const readAll = async (store) => {
  const variants = [];
  for (let after = null; ;) {
    const { productVariants: page } = await stores.call(store, ALL_VARIANTS, { after });
    variants.push(...page.nodes);
    if (!page.pageInfo.hasNextPage) return variants;
    after = page.pageInfo.endCursor;
  }
};

/** All versions of one product; empty when it was deleted. */
const readProduct = async (store, productId) => {
  const variants = [];
  for (let after = null; ;) {
    const { product } = await stores.call(store, ONE_PRODUCT, { id: `gid://shopify/Product/${productId}`, after });
    if (!product) return variants;
    const { variants: page, ...fields } = product;
    variants.push(...page.nodes.map((v) => ({ ...v, product: fields })));
    if (!page.pageInfo.hasNextPage) return variants;
    after = page.pageInfo.endCursor;
  }
};

/** Ask Shopify to tell us about changes. Asking again for one we already have does nothing. */
const subscribe = async (store) => {
  const uri = stores.webhookUrl();
  let ok = !!uri;
  for (const topic of uri ? TOPICS : []) {
    // Only the ids: what changed is read from Shopify, so an old or repeated message does no harm
    const includeFields = topic.startsWith('PRODUCTS') ? ['id'] : undefined;
    const { webhookSubscriptionCreate: result } = await stores.call(store, SUBSCRIBE, { topic, input: { uri, format: 'JSON', includeFields } });
    const refused = result.userErrors.find((e) => !/already been taken/i.test(e.message));
    if (refused) { ok = false; console.error(`❌ Shopify webhook ${topic} not set up for ${store.shop_domain}: ${refused.message}`); }
  }
  if (store.live_updates !== ok) await stores.update(store, { live_updates: ok });
};

// ---------------------------------------------------------------------------
// When: one job at a time per shop
// ---------------------------------------------------------------------------

const lanes = new Map();        // store id -> promise of the last job
const reading = new Set();      // tenants with a full read queued or under way
const lastTry = new Map();      // store id -> time of the last full read
const changed = new Map();      // tenant -> { ids, timer }

const inLane = (store, job) => {
  const next = (lanes.get(store.id) || Promise.resolve()).then(job, job);
  lanes.set(store.id, next.catch(() => {}));
  return next;
};

/** Read the whole shop. Resolves to { added, updated, removed }, or null when it failed (the reason is saved). */
const syncAll = (store) => {
  const tenant = store.user_uuid;
  if (reading.has(tenant)) return lanes.get(store.id);
  reading.add(tenant);
  lastTry.set(store.id, Date.now());
  return inLane(store, async () => {
    const current = await stores.forTenant(tenant);
    if (!current || current.id !== store.id) return null; // disconnected meanwhile
    try {
      await subscribe(current);
      const variants = await readAll(current);
      // An empty answer is more likely a hiccup than a shop that sold up, so nothing is removed
      const result = await apply(current, variants, () => variants.length > 0);
      await stores.update(current, { last_synced_at: new Date().toISOString(), sync_error: null });
      console.log(`🛍️ Shopify ${current.shop_domain}: ${result.added} added, ${result.updated} updated, ${result.removed} removed`);
      return result;
    } catch (error) {
      console.error(`❌ Shopify sync failed for ${current.shop_domain}: ${error.message}`);
      await stores.update(current, { sync_error: error.message.slice(0, 300) }).catch(() => {});
      return null;
    }
  }).finally(() => reading.delete(tenant));
};

const readChanged = async (tenant) => {
  const ids = [...(changed.get(tenant)?.ids || [])];
  changed.delete(tenant);
  const store = await stores.forTenant(tenant);
  if (!store || store.status !== 'active') return;
  if (ids.length > MANY) return syncAll(store);
  await inLane(store, async () => {
    for (const id of ids) await apply(store, await readProduct(store, id), (row) => row.shopify_product_id === id);
  });
};

/** A product changed in Shopify: read it again shortly. */
const productChanged = (tenant, productId) => {
  const entry = changed.get(tenant) || { ids: new Set() };
  entry.ids.add(String(productId));
  entry.timer ||= setTimeout(() => readChanged(tenant).catch((error) => console.error('❌ Shopify product not updated:', error.message)), QUEUE_DELAY_MS);
  changed.set(tenant, entry);
};

/** A stock number changed. Shopify only names the inventory item. */
const stockChanged = async (tenant, inventoryId) => {
  const { data, error } = await supabase.from('products').select('shopify_product_id').eq('user_uuid', tenant).eq('shopify_inventory_id', String(inventoryId)).limit(1);
  if (error) throw new Error(error.message);
  if (data[0]) productChanged(tenant, data[0].shopify_product_id);
};

const isReading = (tenant) => reading.has(tenant);

/** Read the shops whose last full read is too long ago, one after the other. */
const syncDue = async () => {
  for (const store of await stores.activeStores()) {
    const every = store.live_updates && stores.webhookUrl() ? FULL_EVERY_MS : FULL_EVERY_NO_WEBHOOKS_MS;
    const since = (time) => Date.now() - new Date(time || 0).getTime();
    if (since(store.last_synced_at) > every && since(lastTry.get(store.id)) > RETRY_AFTER_MS) await syncAll(store);
  }
};

module.exports = { syncAll, syncDue, productChanged, stockChanged, isReading, currencyLabel };
