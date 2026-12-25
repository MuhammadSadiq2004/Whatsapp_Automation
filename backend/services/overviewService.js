const supabase = require('../config/supabase');
const { fetchAll } = require('./dbUtil');
const whatsappAccountService = require('./whatsappAccountService');
const whatsappService = require('./whatsappService');
const billing = require('./billingService');
const { getMetaUsage } = require('./metaUsageService');

/**
 * Everything the dashboard home page shows for one brand: headline numbers for
 * the last 30 days, what's still to set up, and recent activity.
 */

const DAYS = 30;

const fail = (error, what) => {
  throw new Error(`Failed to load ${what}: ${error.message || error}`);
};

/** Count rows; `build` adds filters to a head-only count query. */
const count = async (table, build) => {
  const { count: n, error } = await build(supabase.from(table).select('id', { count: 'exact', head: true }));
  if (error) fail(error, table);
  return n || 0;
};

const latest = async (table, cols, tenant, orderCol, n) => {
  const { data, error } = await supabase
    .from(table)
    .select(cols)
    .eq('user_uuid', tenant)
    .order(orderCol, { ascending: false })
    .limit(n);
  if (error) fail(error, table);
  return data || [];
};

const whatsappState = async (tenant) => {
  const account = await whatsappAccountService.getAccountForTenant(tenant);
  if (account && account.status === 'active') {
    return { connected: true, via: 'cloud_api', number: account.display_phone_number || null };
  }
  const demo = whatsappService.getConnectionStatus(tenant);
  if (demo?.isConnected) return { connected: true, via: 'baileys', number: demo.whatsappNumber || null };
  return { connected: false, via: null, number: null };
};

const money = (amount, currency) => `${currency ? `${currency} ` : ''}${Number(amount || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

const getOverview = async (tenant) => {
  const since = new Date(Date.now() - DAYS * 24 * 60 * 60 * 1000).toISOString();
  const forTenant = (q) => q.eq('user_uuid', tenant);

  const [
    whatsapp,
    meta,
    products,
    documents,
    contacts,
    templates,
    incoming,
    replies,
    customers,
    openTickets,
    needsHuman,
    resolvedTickets,
    sendingCampaigns,
    paymentsToCheck,
    orders,
    recentOrders,
    recentTickets,
    recentCampaigns
  ] = await Promise.all([
    whatsappState(tenant),
    metaUsage(tenant),
    count('products', forTenant),
    count('documents', (q) => forTenant(q).eq('status', 'completed')),
    count('contacts', (q) => forTenant(q).eq('opted_in', true).is('opted_out_at', null)),
    count('whatsapp_templates', (q) => forTenant(q).eq('status', 'APPROVED')),
    count('chatbot_messages', (q) => forTenant(q).eq('direction', 'incoming').gte('created_at', since)),
    count('chatbot_messages', (q) => forTenant(q).eq('direction', 'outgoing').gte('created_at', since)),
    count('chatbot_conversations', (q) => forTenant(q).gte('last_inbound_at', since)),
    count('tickets', (q) => forTenant(q).neq('status', 'resolved')),
    count('tickets', (q) => forTenant(q).neq('status', 'resolved').eq('needs_human', true)),
    count('tickets', (q) => forTenant(q).eq('status', 'resolved').gte('resolved_at', since)),
    count('campaigns', (q) => forTenant(q).eq('status', 'sending')),
    count('orders', (q) => forTenant(q).eq('payment_status', 'review').neq('status', 'cancelled')).catch(() => 0), // before migration 013
    fetchAll(
      () => supabase.from('orders').select('id, total_price, currency, status').eq('user_uuid', tenant).gte('created_at', since).order('created_at', { ascending: false }).order('id'),
      { max: 20000, what: 'orders' }
    ),
    latest('orders', 'id, customer_name, contact, total_price, currency, status, created_at', tenant, 'created_at', 5),
    latest('tickets', 'id, conversation_id, contact_name, contact_phone, summary, status, needs_human, resolved_by, created_at, updated_at', tenant, 'updated_at', 5),
    latest('campaigns', 'id, name, status, recipient_count, created_at, updated_at', tenant, 'updated_at', 3)
  ]);

  const live = orders.filter((o) => o.status !== 'cancelled');
  // Show revenue in the brand's most used currency
  const byCurrency = new Map();
  for (const o of live) byCurrency.set(o.currency || '', (byCurrency.get(o.currency || '') || 0) + Number(o.total_price || 0));
  const [currency, revenue] = [...byCurrency.entries()].sort((a, b) => b[1] - a[1])[0] || ['', 0];

  const activity = [
    ...recentOrders.map((o) => ({
      type: 'order',
      title: `Order from ${o.customer_name || `+${o.contact}`}`,
      detail: `${money(o.total_price, o.currency)} · ${o.status}`,
      status: o.status,
      at: o.created_at,
      href: '/dashboard/orders'
    })),
    ...recentTickets.map((t) => ({
      type: 'ticket',
      title: t.summary,
      detail: `${t.contact_name || `+${t.contact_phone}`} · ${
        t.status === 'resolved' ? `resolved${t.resolved_by === 'bot' ? ' by the bot' : ''}` : t.needs_human ? 'needs a person' : 'open'
      }`,
      status: t.status === 'resolved' ? 'resolved' : t.needs_human ? 'needs_human' : 'open',
      at: t.updated_at || t.created_at,
      href: `/dashboard/inbox?conversation=${t.conversation_id}`
    })),
    ...recentCampaigns.map((c) => ({
      type: 'campaign',
      title: `Campaign “${c.name}”`,
      detail: `${c.recipient_count} recipient${c.recipient_count === 1 ? '' : 's'} · ${c.status}`,
      status: c.status,
      at: c.updated_at || c.created_at,
      href: '/dashboard/campaigns'
    }))
  ]
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 8);

  const setup = [
    { key: 'whatsapp', label: 'Connect your WhatsApp number', done: whatsapp.connected, href: '/dashboard/chatbot' },
    { key: 'products', label: 'Add your products', done: products > 0, href: '/dashboard/products' },
    { key: 'knowledge', label: 'Upload FAQs and policies for the bot', done: documents > 0, href: '/dashboard/upload' },
    { key: 'contacts', label: 'Import your customer contacts', done: contacts > 0, href: '/dashboard/bulk-upload' },
    { key: 'templates', label: 'Sync approved message templates', done: templates > 0, href: '/dashboard/templates' }
  ];

  return {
    days: DAYS,
    whatsapp,
    meta,
    numbers: {
      customers,
      incoming,
      replies,
      orders: live.length,
      pending_orders: live.filter((o) => o.status === 'pending').length,
      payments_to_check: paymentsToCheck,
      revenue: Math.round(revenue * 100) / 100,
      currency: currency || null,
      open_tickets: openTickets,
      needs_human: needsHuman,
      resolved_tickets: resolvedTickets,
      contacts,
      sending_campaigns: sendingCampaigns,
      products
    },
    setup,
    activity
  };
};

/** Menu badge counts, the WhatsApp connection and the plan, for the app shell. Polled often. */
const getBadges = async (tenant) => {
  const [needsHuman, whatsapp, plan, paymentsToApprove] = await Promise.all([
    count('tickets', (q) => q.eq('user_uuid', tenant).neq('status', 'resolved').eq('needs_human', true)),
    whatsappState(tenant).catch(() => ({ connected: false, via: null, number: null })),
    billing.getSubscription(tenant).catch(() => null),
    billing.isAdmin(tenant) ? billing.countPending() : null // null: not an admin
  ]);
  return { needs_human: needsHuman, whatsapp, plan, payments_to_approve: paymentsToApprove };
};

/** Meta's free messages, for shops on the official connection; null for the others. */
const metaUsage = async (tenant) => ((await whatsappState(tenant)).via === 'cloud_api' ? getMetaUsage(tenant) : null);

module.exports = { getOverview, getBadges, metaUsage };
