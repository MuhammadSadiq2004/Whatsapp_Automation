const supabase = require('../config/supabase');
const stores = require('./shopifyStoreService');
const { currencyLabel } = require('./shopifySyncService');

/**
 * Creates orders placed on WhatsApp in the brand's Shopify shop, and cancels
 * them there when they are cancelled here. The customer never waits for this:
 * an order is saved here first and marked 'waiting'.
 *
 * An order must not end up in Shopify twice. Every try claims the order first,
 * and after a try whose outcome is unknown we look for the order by our own id
 * before creating it.
 */

const MAX_ATTEMPTS = 8;
const FIRST_WAIT_MS = 2 * 60 * 1000;   // also long enough for Shopify's search to find a new order
const MAX_WAIT_MS = 60 * 60 * 1000;

const CREATE = `mutation($order: OrderCreateOrderInput!, $options: OrderCreateOptionsInput) { orderCreate(order: $order, options: $options) { order { id name } userErrors { code field message } } }`;
const FIND = `query($query: String!) { orders(first: 5, query: $query) { nodes { id name sourceIdentifier } } }`;
const CANCELLED = `query($id: ID!) { order(id: $id) { cancelledAt } }`;
const CANCEL = `mutation($id: ID!) { orderCancel(orderId: $id, reason: OTHER, restock: true, notifyCustomer: false, staffNote: "Cancelled in Karoobaat") { orderCancelUserErrors { message } } }`;

const load = async (id) => {
  const { data, error } = await supabase.from('orders').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
};

/** Update the order if it is still in the state we expect. */
const move = async (order, from, patch) => {
  const { data, error } = await supabase.from('orders').update(patch).eq('id', order.id).eq('shopify_status', from).select();
  if (error) throw new Error(error.message);
  return data[0] || null;
};

/** The columns a new order needs: none unless a shop is connected. */
const newOrderFields = async (tenant) => {
  try {
    return (await stores.forTenant(tenant)) ? { shopify_status: 'waiting' } : {};
  } catch (error) {
    // The customer's order matters more than Shopify
    console.error('❌ Shopify shop not checked for a new order:', error.message);
    return {};
  }
};

/** "House 5, Gulberg, Lahore" -> "Lahore". The full text always goes in the address line too. */
const cityOf = (address) => {
  const parts = address.split(/[,\n]/).map((p) => p.trim()).filter((p) => p && !/^pakistan$/i.test(p));
  const last = parts.length > 1 ? parts[parts.length - 1] : '';
  return /^[\p{L} .'-]{2,40}$/u.test(last) ? last : undefined;
};

const buildOrder = async (store, order, { withPhone }) => {
  const items = Array.isArray(order.items) ? order.items : [];
  const { data: linked, error } = await supabase.from('products').select('id, shopify_variant_id')
    .eq('user_uuid', order.user_uuid).in('id', items.map((i) => i.product_id).filter(Boolean));
  if (error) throw new Error(error.message);
  const variantOf = new Map(linked.map((p) => [p.id, p.shopify_variant_id]));
  const name = order.customer_name || '';
  const [first, ...rest] = name.trim().split(/\s+/);
  const phone = /^\d{8,15}$/.test(order.contact || '') ? `+${order.contact}` : undefined;
  const address = order.delivery_address;
  return {
    currency: store.currency,
    // What the customer agreed to pay, also if the price changed since
    lineItems: items.map((i) => {
      const variant = variantOf.get(i.product_id);
      return {
        ...(variant ? { variantId: `gid://shopify/ProductVariant/${variant}` } : { title: i.name }),
        quantity: i.quantity,
        requiresShipping: true,
        priceSet: { shopMoney: { amount: String(i.unit_price), currencyCode: store.currency } }
      };
    }),
    financialStatus: 'PENDING',
    sourceIdentifier: order.id,
    tags: ['WhatsApp', 'Karoobaat'],
    note: [`WhatsApp order ${order.id.slice(0, 8).toUpperCase()}`, name, phone, address].filter(Boolean).join('\n'),
    ...(withPhone && phone ? { phone } : {}),
    ...(address ? {
      shippingAddress: {
        firstName: rest.length ? first : undefined,
        lastName: rest.length ? rest.join(' ') : first || 'WhatsApp customer',
        address1: address.replace(/\s*\n\s*/g, ', ').slice(0, 255),
        city: cityOf(address),
        countryCode: store.country || undefined,
        ...(withPhone && phone ? { phone } : {})
      }
    } : {})
  };
};

const NOT_SENT = 'It was cancelled before it reached Shopify.';
const refused = (message) => Object.assign(new Error(message), { kind: 'refused' });

const createInShopify = async (store, order) => {
  if (order.currency && ![store.currency, currencyLabel(store.currency)].includes(order.currency)) {
    throw refused(`This order is in ${order.currency}, but the shop sells in ${store.currency}. Add it in Shopify by hand.`);
  }
  if (order.shopify_attempts > 1) {
    const { orders } = await stores.call(store, FIND, { query: `source_identifier:"${order.id}"` });
    const found = orders.nodes.find((o) => o.sourceIdentifier === order.id);
    if (found) return found;
  }
  if (order.status === 'cancelled') throw refused(NOT_SENT);
  for (const withPhone of [true, false]) {
    const { orderCreate } = await stores.call(store, CREATE, {
      order: await buildOrder(store, order, { withPhone }),
      options: { inventoryBehaviour: 'DECREMENT_OBEYING_POLICY', sendReceipt: false }
    });
    if (orderCreate.order) return orderCreate.order;
    const problem = orderCreate.userErrors[0] || { message: 'Shopify gave no reason' };
    // The number is in the note anyway
    if (withPhone && /phone/i.test(`${problem.field} ${problem.message}`)) continue;
    if (problem.code === 'INVENTORY_CLAIM_FAILED') throw refused('Shopify has less in stock than this order needs.');
    if (/too many|limit|try again/i.test(problem.message)) throw Object.assign(new Error(problem.message), { kind: 'transient' });
    throw refused(problem.message);
  }
};

const cancelInShopify = async (store, order) => {
  const id = order.shopify_order_id;
  const { orderCancel } = await stores.call(store, CANCEL, { id });
  if (!orderCancel.orderCancelUserErrors.length) return;
  // Perhaps the owner already cancelled it there
  const { order: current } = await stores.call(store, CANCELLED, { id });
  if (current && !current.cancelledAt) throw refused(orderCancel.orderCancelUserErrors[0].message);
};

const JOBS = {
  waiting: { failed: 'failed', run: async (store, order) => {
    const created = await createInShopify(store, order);
    const saved = await move(order, 'waiting', { shopify_status: 'sent', shopify_order_id: created.id, shopify_order_name: created.name, shopify_error: null });
    console.log(`🛍️ Order ${order.id} is ${created.name} in Shopify`);
    // Cancelled here while it was being created there
    if (saved?.status === 'cancelled') await cancelled(saved);
  } },
  cancelling: { failed: 'cancel_failed', run: async (store, order) => {
    await cancelInShopify(store, order);
    await move(order, 'cancelling', { shopify_status: 'cancelled', shopify_error: null });
  } }
};

/** Try the next step of one order. Never throws. */
const advance = async (order) => {
  const state = order.shopify_status;
  const job = JOBS[state];
  if (!job) return;
  try {
    const store = await stores.forTenant(order.user_uuid);
    if (!store) {
      await move(order, state, { shopify_status: job.failed, shopify_error: 'No Shopify shop is connected.' });
      return;
    }
    if (store.status !== 'active') return; // sent once it is connected again
    // Only one try at a time: whoever raises the count has the order
    const { data, error } = await supabase.from('orders')
      .update({ shopify_attempts: order.shopify_attempts + 1, shopify_tried_at: new Date().toISOString() })
      .eq('id', order.id).eq('shopify_status', state).eq('shopify_attempts', order.shopify_attempts).select();
    if (error) throw new Error(error.message);
    if (!data.length) return;
    try {
      await job.run(store, data[0]);
    } catch (problem) {
      const over = problem.kind === 'refused' || data[0].shopify_attempts >= MAX_ATTEMPTS;
      // A dead connection isn't this order's fault, so it doesn't use up a try
      const lost = problem.kind === 'auth' ? { shopify_attempts: Math.max(1, data[0].shopify_attempts - 1) } : {};
      await move(order, state, { ...lost, shopify_status: over && problem.kind !== 'auth' ? job.failed : state, shopify_error: problem.message.slice(0, 300) });
      console.error(`❌ Order ${order.id} (${state}) not done in Shopify: ${problem.message}`);
    }
  } catch (error) {
    console.error(`❌ Order ${order.id} not handled for Shopify:`, error.message);
  }
};

/** An order was cancelled here: cancel it in Shopify too, which puts the stock back there. */
const cancelled = async (order) => {
  if (order.shopify_status !== 'sent') return;
  const next = await move(order, 'sent', { shopify_status: 'cancelling', shopify_attempts: 0, shopify_error: null });
  if (next) await advance(next);
};

/** "Try again" on the Orders page */
const retry = async (tenant, orderId) => {
  const { data: order, error } = await supabase.from('orders').select('*').eq('id', orderId).eq('user_uuid', tenant).maybeSingle();
  if (error && error.code !== '22P02') throw new Error(error.message);
  const notFound = !order && 'Order not found';
  const from = order?.shopify_status;
  if (notFound || !['failed', 'cancel_failed'].includes(from)) throw Object.assign(new Error(notFound || 'There is nothing to try again for this order'), { status: notFound ? 404 : 409 });
  // Counting from 1 makes it look for the order in Shopify first
  const next = await move(order, from, { shopify_status: from === 'failed' ? 'waiting' : 'cancelling', shopify_attempts: 1, shopify_error: null });
  if (next) await advance(next);
  return load(order.id);
};

/** Orders that are still waiting: after a restart, a network problem or a reconnect. */
const processDue = async () => {
  const tenants = (await stores.activeStores()).map((s) => s.user_uuid);
  if (!tenants.length) return;
  const { data, error } = await supabase.from('orders').select('*').in('shopify_status', ['waiting', 'cancelling']).in('user_uuid', tenants)
    .order('created_at', { ascending: true }).limit(200);
  if (error) throw new Error(error.message);
  for (const order of data) {
    const wait = Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** Math.max(0, order.shopify_attempts - 1));
    if (Date.now() - new Date(order.shopify_tried_at || order.created_at).getTime() >= wait) await advance(order);
  }
};

module.exports = { newOrderFields, advance, cancelled, retry, processDue };
