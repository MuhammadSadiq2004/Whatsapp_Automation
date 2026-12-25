const supabase = require('../config/supabase');
const webPush = require('../config/webPush');

/**
 * Tells the shop owner about a new order or a customer who needs a person, as a
 * notification on each phone or computer they switched alerts on for.
 */

const MAX_DEVICES = 10;

const userError = (message, status = 400) => Object.assign(new Error(message), { status });
const isMissingTable = (error) => error?.code === '42P01' || error?.code === 'PGRST205';
const check = (error) => {
  if (isMissingTable(error)) throw userError('Alerts need a database update first: run backend/migrations/018_owner_alerts.sql', 503);
  if (error) throw new Error(error.message);
};

const listDevices = async (tenant) => {
  const { data, error } = await supabase.from('push_subscriptions').select('*').eq('user_uuid', tenant).order('created_at', { ascending: false });
  check(error);
  return data;
};

const forget = async (tenant, endpoint) => {
  const { error } = await supabase.from('push_subscriptions').delete().eq('user_uuid', tenant).eq('endpoint', endpoint);
  check(error);
};

/** Send to one device. Returns whether its push server took it. */
const sendTo = async (device, message) => {
  const status = await webPush.send(device, message);
  // Alerts were blocked or the browser was removed
  if (status === 404 || status === 410) await forget(device.user_uuid, device.endpoint);
  else if (status >= 300) console.warn(`⚠️ Alert for ${device.user_uuid} refused by ${new URL(device.endpoint).hostname}: ${status}`);
  return status < 300;
};

/** In the background: neither the customer nor the bot waits for it, and it never throws. */
const alert = async (tenant, message) => {
  try {
    const devices = await listDevices(tenant);
    await Promise.all(devices.map((device) => sendTo(device, message).catch((error) => console.error(`❌ Alert for ${tenant} not sent:`, error.message))));
  } catch (error) {
    if (error.status !== 503) console.error(`❌ Alert for ${tenant} not sent:`, error.message);
  }
};

const short = (text) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, 140);

const newOrder = (order) => alert(order.user_uuid, {
  title: `New order: ${order.currency ? `${order.currency} ` : ''}${Number(order.total_price || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })}`,
  body: short(`${order.customer_name || `+${order.contact}`}: ${order.description}`),
  url: '/dashboard/orders',
  tag: `order-${order.id}`
});

const needsPerson = (ticket) => alert(ticket.user_uuid, {
  title: 'A customer needs you',
  body: short(`${ticket.contact_name || `+${ticket.contact_phone}`}: ${ticket.summary}`),
  url: `/dashboard/inbox?conversation=${ticket.conversation_id}`,
  tag: `ticket-${ticket.id}`
});

/** What a browser needs to sign up. `available` is false until migration 018 has run. */
const getState = async () => {
  const keys = webPush.vapidKeys();
  const { error } = await supabase.from('push_subscriptions').select('endpoint').limit(1);
  if (error && !isMissingTable(error)) throw new Error(error.message);
  return { available: Boolean(keys) && !error, public_key: keys?.publicKey || null };
};

/** Keep a browser's address and send it a first alert, so the owner sees that it works. */
const addDevice = async (tenant, { endpoint, keys } = {}) => {
  if (!webPush.vapidKeys()) throw userError('Alerts need TOKEN_ENCRYPTION_KEY to be set on the server.', 503);
  if (typeof endpoint !== 'string' || !webPush.isPushAddress(endpoint)) throw userError('Alerts don’t work in this browser. Try Chrome, Edge, Firefox or Safari.');
  const device = { endpoint, user_uuid: tenant, p256dh: String(keys?.p256dh || ''), auth: String(keys?.auth || '') };
  try {
    if (Buffer.from(device.auth, 'base64url').length !== 16 || device.p256dh.length > 100) throw new Error('wrong size');
    webPush.encrypt('', device);
  } catch {
    throw userError('Your browser sent keys we can’t use. Turn alerts off and on again.');
  }
  // The address belongs to the browser: whoever logged in there last gets the alerts
  const { error } = await supabase.from('push_subscriptions').upsert({ ...device, created_at: new Date().toISOString() }, { onConflict: 'endpoint' });
  check(error);
  for (const old of (await listDevices(tenant)).slice(MAX_DEVICES)) await forget(tenant, old.endpoint);

  const sent = await sendTo(device, { title: 'Alerts are on', body: 'New orders and customers who need you show up here.', url: '/dashboard', tag: 'alerts-on' })
    .catch((failure) => { console.error(`❌ First alert for ${tenant} not sent:`, failure.message); return false; });
  return { sent };
};

module.exports = { newOrder, needsPerson, getState, addDevice, forget };
