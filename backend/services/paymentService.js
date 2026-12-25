const crypto = require('crypto');
const supabase = require('../config/supabase');
const { textsFor } = require('./botTexts');

/**
 * Payments made before delivery (Easypaisa, JazzCash, bank). The bot sends the
 * shop's payment details after an order, the customer sends a screenshot, and
 * a person at the shop decides whether the money arrived. Nothing here ever
 * marks an order as paid on its own: a screenshot is easy to fake.
 *
 * orders.payment_status: empty (not asked) | awaiting | review | rejected | paid
 */

const BUCKET = 'payment-proofs';
const MAX_BYTES = 5 * 1024 * 1024; // WhatsApp's own limit for a picture
const MAX_PROOFS = 5;              // per order
const LOOK_BACK_MS = 30 * 24 * 60 * 60 * 1000;
const LINK_SECONDS = 10 * 60;

// A picture with a longer caption about something else ("this one came broken") is not a payment
const ABOUT_PAYMENT = /\b(pa(y|id)\w*|sent|done|transfer\w*|screen ?shots?|receipts?|slips?|proof|bhej\w*|ras+eed|jazz ?cash|easy ?paisa|raast|bank|amount|raqam|paise|paisay)\b|رسید|ادائیگی|اسکرین|بھیج|پیسے|رقم/i;
const isAboutSomethingElse = (caption) => (caption.match(/\p{L}{2,}/gu) || []).length >= 3 && !ABOUT_PAYMENT.test(caption);

const notFound = () => Object.assign(new Error('Order not found'), { status: 404 });

/** The real type of a picture, read from its first bytes. */
const pictureType = (b) => {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return { ext: 'png', mime: 'image/png' };
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  return null;
};

/** The customer's newest order that is still waiting for its payment. */
const orderToPay = async (tenant, contactPhone) => {
  const { data, error } = await supabase
    .from('orders')
    .select('*')
    .eq('user_uuid', tenant)
    .eq('contact', contactPhone)
    .in('payment_status', ['awaiting', 'review', 'rejected'])
    .neq('status', 'cancelled')
    .gte('created_at', new Date(Date.now() - LOOK_BACK_MS).toISOString())
    .order('created_at', { ascending: false })
    .limit(1);
  // Also before migration 013: then no order waits for a payment
  if (error) return null;
  return data[0] || null;
};

/** Does the customer say this picture is a payment, and is there an order to pay? */
const waitsForPayment = async ({ tenant, contactPhone, caption }) =>
  ABOUT_PAYMENT.test(caption || '') && Boolean(await orderToPay(tenant, contactPhone));

/**
 * Keep a customer's picture as proof of payment. Returns the text to answer
 * with, or null if the picture isn't about a payment we are waiting for.
 */
const receivePicture = async ({ tenant, contactPhone, caption, download, language }) => {
  const order = await orderToPay(tenant, contactPhone);
  if (!order || (caption && isAboutSomethingElse(caption))) return null;
  const T = textsFor(language);
  const number = require('./botService').orderNumber(order);

  const { count, error: countError } = await supabase.from('payment_proofs').select('id', { count: 'exact', head: true }).eq('order_id', order.id);
  if (countError) throw new Error(countError.message || 'Failed to load payment pictures');
  if (count >= MAX_PROOFS) return T.proofEnough(number);

  try {
    const buffer = await download(MAX_BYTES);
    const type = pictureType(buffer);
    if (!type) throw new Error('Not a JPEG, PNG or WebP picture');
    const path = `${order.id}/${crypto.randomUUID()}.${type.ext}`;
    const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, buffer, { contentType: type.mime });
    if (uploadError) throw new Error(uploadError.message);
    const { error } = await supabase.from('payment_proofs').insert([{ user_uuid: tenant, order_id: order.id, path, mime_type: type.mime }]);
    if (error) {
      await supabase.storage.from(BUCKET).remove([path]);
      throw new Error(error.message);
    }
    // Not when the shop marked it paid a moment ago
    const { error: orderError } = await supabase.from('orders').update({ payment_status: 'review' }).eq('id', order.id).in('payment_status', ['awaiting', 'rejected']);
    if (orderError) throw new Error(orderError.message);
  } catch (error) {
    console.error(`❌ Payment picture for order ${order.id} not saved:`, error.message);
    return T.proofFailed;
  }
  return T.proofReceived(number);
};

/** The pictures sent for an order, newest first, with links that work for ten minutes. */
const listProofs = async (tenant, orderId) => {
  const { data, error } = await supabase
    .from('payment_proofs')
    .select('*')
    .eq('user_uuid', tenant)
    .eq('order_id', orderId)
    .order('created_at', { ascending: false });
  if (error?.code === '22P02') throw notFound();
  if (error) throw new Error(error.message || 'Failed to load payment pictures');
  if (!data.length) return [];
  const { data: links, error: linkError } = await supabase.storage.from(BUCKET).createSignedUrls(data.map((p) => p.path), LINK_SECONDS);
  if (linkError) throw new Error(linkError.message);
  return data.map((p, i) => ({ id: p.id, created_at: p.created_at, url: links[i]?.signedUrl || null }));
};

/** A person at the shop decides: the money arrived, or it didn't. Returns the order. */
const decide = async (tenant, orderId, paid) => {
  const { data, error } = await supabase
    .from('orders')
    .update({ payment_status: paid ? 'paid' : 'rejected', updated_at: new Date().toISOString() })
    .eq('id', orderId)
    .eq('user_uuid', tenant)
    // Paid can also be set without a picture; "not received" only answers a picture
    .in('payment_status', paid ? ['awaiting', 'review', 'rejected'] : ['review'])
    .select()
    .maybeSingle();
  if (error && error.code !== '22P02') throw new Error(error.message || 'Failed to update the payment');
  if (data) return data;
  const { data: order } = await supabase.from('orders').select('id').eq('id', orderId).eq('user_uuid', tenant).maybeSingle();
  throw order ? Object.assign(new Error('This payment was just changed somewhere else. Refresh and try again.'), { status: 409 }) : notFound();
};

/** What the customer is told after placing an order. */
const howToPay = (settings, T) =>
  `*${T.howToPay}*\n${settings.payment_details}\n\n${T.sendProof}${settings.allow_cod ? `\n${T.orCod}` : ''}`;

const isAsked = (settings) => Boolean(settings.ask_payment && settings.payment_details);

module.exports = { pictureType, waitsForPayment, receivePicture, listProofs, decide, howToPay, isAsked, MAX_PROOFS };
