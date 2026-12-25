const crypto = require('crypto');
const supabase = require('../config/supabase');
const { currency: CURRENCY, trial: TRIAL, plans: PLANS } = require('../config/plans.json');
const { pictureType } = require('./paymentService');

/**
 * What an account may use, and what it pays.
 *
 * Every account starts with a free trial (days or messages, whichever ends
 * first). Then it needs a paid plan: the shop pays outside the app, sends a
 * screenshot, and one of our admins (ADMIN_EMAILS) approves it. A payment
 * gateway can later do the same by calling billing_approve().
 *
 * One bot answer or one campaign message counts as one message. Staff replies
 * and order updates are free, and never stop.
 *
 * The rules that must hold when two things happen at once are in the database
 * (migration 015). Before that migration, or when the database can't be asked,
 * nothing is limited: a shop must not lose customers because of our billing.
 */

const BUCKET = 'billing-proofs';
const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const LINK_SECONDS = 10 * 60;
const DAY = 24 * 60 * 60 * 1000;
const WARN_DAYS = 3;
const WARN_SHARE = 0.8;
const NAMES = { trial: 'Free trial', enterprise: 'Enterprise', ...Object.fromEntries(PLANS.map((p) => [p.id, p.name])) };

// The migration hasn't run: unknown function or unknown table
const MISSING = ['PGRST202', '42883', 'PGRST205', '42P01'];

const PROBLEMS = {
  unknown: 'This promo code isn’t valid.',
  expired: 'This promo code has expired.',
  wrong_plan: 'This promo code is for a different plan.',
  used_up: 'This promo code has been used up.',
  already_used: 'You already used this promo code.',
  pending_exists: 'You already sent a payment. We’ll check it first.',
  price_changed: 'The price has changed. Close this window and try again.',
  proof_missing: 'Add a screenshot of your payment.'
};

const userError = (message, status = 400) => Object.assign(new Error(message), { status });

const ask = async (query) => {
  const { data, error } = await query;
  if (error?.code === '23514' && /_plan_check/.test(error.message)) throw userError('This plan can’t be chosen yet. The database update 017_growth_plan.sql has to run first.', 503);
  if (error) throw Object.assign(new Error(error.message || 'Billing: the database refused'), { code: error.code, missing: MISSING.includes(error.code) });
  return data;
};

const adminEmails = () => (process.env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
/** Only the addresses in ADMIN_EMAILS. Never users.role: everybody picks that at sign-up. */
const isAdmin = (email) => adminEmails().includes(String(email || '').toLowerCase());

// ---------------------------------------------------------------------------
// What an account may use
// ---------------------------------------------------------------------------

/** Start the free trial, unless the account already has a plan. */
const startTrial = (tenant) => ask(supabase.from('subscriptions').upsert([{
  user_uuid: tenant,
  plan: 'trial',
  message_limit: TRIAL.messages,
  period_end: new Date(Date.now() + TRIAL.days * DAY).toISOString()
}], { onConflict: 'user_uuid', ignoreDuplicates: true }));

const describe = (row) => {
  const end = new Date(row.period_end);
  const status = end <= Date.now() ? 'ended' : row.messages_used >= row.message_limit ? 'limit' : 'active';
  const daysLeft = Math.max(0, Math.ceil((end - Date.now()) / DAY));
  return {
    plan: row.plan,
    name: NAMES[row.plan],
    status,
    used: row.messages_used,
    limit: row.message_limit,
    period_end: row.period_end,
    days_left: daysLeft,
    ended_reason: row.ended_reason,
    running_out: status === 'active' && (daysLeft <= WARN_DAYS || row.messages_used >= row.message_limit * WARN_SHARE)
  };
};

/** The account's plan as the dashboard shows it, or null while billing isn't set up. */
const getSubscription = async (tenant) => {
  const read = () => ask(supabase.from('subscriptions').select('*').eq('user_uuid', tenant).maybeSingle());
  try {
    let row = await read();
    if (!row) {
      await startTrial(tenant);
      row = await read();
    }
    return describe(row);
  } catch (error) {
    if (error.missing) return null;
    throw error;
  }
};

/** Count one message. False when the trial or plan is used up: then don't send it. */
const use = async (tenant) => {
  try {
    let answer = await ask(supabase.rpc('billing_use', { p_tenant: tenant }));
    if (answer === 'none') {
      await startTrial(tenant);
      answer = await ask(supabase.rpc('billing_use', { p_tenant: tenant }));
    }
    return answer === 'ok';
  } catch (error) {
    if (!error.missing) console.error('❌ Billing: message not counted:', error.message);
    return true;
  }
};

/** The message was counted, but the customer never got it. */
const giveBack = async (tenant) => {
  try {
    await ask(supabase.rpc('billing_give_back', { p_tenant: tenant }));
  } catch (error) {
    if (!error.missing) console.error('❌ Billing: message not given back:', error.message);
  }
};

/** How many messages the account can still send now. */
const messagesLeft = async (tenant) => {
  try {
    const plan = await getSubscription(tenant);
    if (!plan) return Infinity;
    return plan.status === 'active' ? plan.limit - plan.used : 0;
  } catch (error) {
    console.error('❌ Billing: plan not read:', error.message);
    return Infinity;
  }
};

/** A WhatsApp number was connected. Each number gets one free trial, whatever the account. */
const claimNumber = async (tenant, number) => {
  const phone = String(number || '').replace(/\D/g, '');
  if (!phone) return;
  try {
    await startTrial(tenant);
    if (await ask(supabase.rpc('billing_claim_number', { p_tenant: tenant, p_phone: phone }))) {
      console.log(`💳 ${tenant}: trial ended, this WhatsApp number already had one`);
    }
  } catch (error) {
    if (!error.missing) console.error('❌ Billing: WhatsApp number not checked:', error.message);
  }
};

// ---------------------------------------------------------------------------
// Paying
// ---------------------------------------------------------------------------

const findPlan = (id) => {
  const plan = PLANS.find((p) => p.id === id);
  if (!plan) throw userError('Choose a plan.');
  return plan;
};
const cleanCode = (code) => String(code ?? '').trim().toUpperCase().slice(0, 40) || null;
const PAYMENT_FIELDS = 'id, plan, message_limit, currency, price, discount, amount, reference, status, note, created_at, decided_at';

const getPaymentDetails = async () => (await ask(supabase.from('billing_settings').select('payment_details').eq('id', 1).maybeSingle()))?.payment_details || '';

/** Everything the "Plan and billing" page shows. */
const getBilling = async (tenant) => {
  const subscription = await getSubscription(tenant);
  if (!subscription) return { enabled: false };
  const [payments, paymentDetails] = await Promise.all([
    ask(supabase.from('billing_payments').select(PAYMENT_FIELDS).eq('user_uuid', tenant).order('created_at', { ascending: false }).limit(24)),
    getPaymentDetails()
  ]);
  return { enabled: true, subscription, currency: CURRENCY, plans: PLANS, payment_details: paymentDetails, payments };
};

const quote = async (tenant, planId, code) => {
  const plan = findPlan(planId);
  const [deal] = await ask(supabase.rpc('billing_quote', { p_tenant: tenant, p_plan: plan.id, p_price: plan.price, p_code: cleanCode(code) }));
  if (deal.problem) throw userError(PROBLEMS[deal.problem]);
  return { plan: plan.id, currency: CURRENCY, price: plan.price, discount: deal.discount, amount: deal.amount, code: cleanCode(code) };
};

/**
 * The shop says it paid. `amount` is what the page showed, so nobody pays one
 * price and is recorded with another. Returns the saved payment.
 */
const submitPayment = async (tenant, { plan: planId, code, amount, reference }, file) => {
  const plan = findPlan(planId);
  const deal = await quote(tenant, plan.id, code);

  let path = null;
  if (deal.amount > 0) {
    if (!file) throw userError(PROBLEMS.proof_missing);
    const type = file.data.length <= MAX_PROOF_BYTES && pictureType(file.data);
    if (!type) throw userError('The screenshot must be a JPG, PNG or WebP picture of up to 5 MB.');
    path = `${crypto.randomUUID()}.${type.ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file.data, { contentType: type.mime });
    if (error) throw new Error(`Screenshot not saved: ${error.message}`);
  }

  try {
    const [result] = await ask(supabase.rpc('billing_submit', {
      p_tenant: tenant, p_plan: plan.id, p_limit: plan.messages, p_price: plan.price, p_currency: CURRENCY,
      p_code: cleanCode(code), p_amount: Number.isInteger(Number(amount)) ? Number(amount) : -1,
      p_proof: path, p_reference: String(reference ?? '').trim().slice(0, 100) || null
    }));
    if (result.problem) throw userError(PROBLEMS[result.problem], 409);
    console.log(`💳 ${tenant}: ${plan.name} for ${CURRENCY} ${deal.amount}, ${deal.amount ? 'waiting for approval' : 'started with a promo code'}`);
    return await ask(supabase.from('billing_payments').select(PAYMENT_FIELDS).eq('id', result.payment_id).single());
  } catch (error) {
    // Only a refusal: after a database error the payment may still have been saved
    if (path && error.status) await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }
};

/** The shop takes back a payment nobody has decided on yet. */
const cancelPayment = async (tenant, id) => {
  const rows = await decided(supabase.from('billing_payments').update({ status: 'cancelled', decided_at: new Date().toISOString() })
    .eq('id', id).eq('user_uuid', tenant).eq('status', 'pending').select('id'));
  if (!rows.length) throw userError('This payment was already checked. Refresh the page.', 409);
};

// An id that isn't one is simply not found
const decided = async (query) => {
  try {
    return await ask(query);
  } catch (error) {
    if (error.code === '22P02') return [];
    throw error;
  }
};

// ---------------------------------------------------------------------------
// For our admins
// ---------------------------------------------------------------------------

const countPending = async () => {
  const { count, error } = await supabase.from('billing_payments').select('id', { count: 'exact', head: true }).eq('status', 'pending');
  return error ? 0 : count;
};

const listCodes = async () => {
  const [codes, used] = await Promise.all([
    ask(supabase.from('promo_codes').select('*').order('created_at', { ascending: false }).limit(200)),
    // shortcut: counts the newest 1000 uses; the limit itself is checked in the database over all of them
    ask(supabase.from('billing_payments').select('promo_code_id').in('status', ['pending', 'approved']).neq('discount', 0).order('created_at', { ascending: false }).limit(1000))
  ]);
  return codes.map((c) => ({ ...c, used: used.filter((u) => u.promo_code_id === c.id).length }));
};

const adminOverview = async () => {
  const list = () => supabase.from('billing_payments').select('*');
  let pending, recent, codes, paymentDetails;
  try {
    [pending, recent, codes, paymentDetails] = await Promise.all([
      ask(list().eq('status', 'pending').order('created_at', { ascending: true }).limit(200)),
      ask(list().in('status', ['approved', 'rejected']).order('decided_at', { ascending: false }).limit(30)),
      listCodes(),
      getPaymentDetails()
    ]);
  } catch (error) {
    if (error.missing) return { enabled: false };
    throw error;
  }
  const codeName = new Map(codes.map((c) => [c.id, c.code]));
  const show = ({ proof_path, promo_code_id, ...p }) => ({ ...p, plan_name: NAMES[p.plan], code: codeName.get(promo_code_id) || null, has_proof: Boolean(proof_path) });
  return { enabled: true, pending: pending.map(show), recent: recent.map(show), codes, payment_details: paymentDetails, plans: PLANS, currency: CURRENCY };
};

/** A link to the screenshot that works for ten minutes. */
const proofLink = async (id) => {
  const [payment] = await decided(supabase.from('billing_payments').select('proof_path').eq('id', id));
  if (!payment?.proof_path) throw userError('There is no screenshot for this payment.', 404);
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls([payment.proof_path], LINK_SECONDS);
  if (error || !data[0]?.signedUrl) throw new Error(`Screenshot not opened: ${error?.message || data[0]?.error}`);
  return data[0].signedUrl;
};

const decidePayment = async (id, approve, note, admin) => {
  let done;
  if (approve) {
    try {
      done = await ask(supabase.rpc('billing_approve', { p_payment: id, p_by: admin }));
    } catch (error) {
      if (error.code !== '22P02') throw error;
    }
  } else {
    const reason = String(note ?? '').trim();
    if (!reason) throw userError('Write why, so the shop knows what to do.');
    if (reason.length > 500) throw userError('The reason can have up to 500 characters.');
    done = (await decided(supabase.from('billing_payments')
      .update({ status: 'rejected', note: reason, decided_by: admin, decided_at: new Date().toISOString() })
      .eq('id', id).eq('status', 'pending').select('id'))).length > 0;
  }
  if (!done) throw userError('This payment was already decided or taken back. Refresh the page.', 409);
  console.log(`💳 Payment ${id} ${approve ? 'approved' : 'rejected'} by ${admin}`);
};

const wholeNumber = (value, { min = 1, max, what }) => {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) throw userError(`${what} must be a whole number from ${min} to ${max.toLocaleString('en-US')}.`);
  return n;
};
const optional = (value) => (value === undefined || value === null || value === '' ? null : value);

const createCode = async (input, admin) => {
  const code = String(input?.code ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9-]{3,30}$/.test(code)) throw userError('A code has 3 to 30 letters, numbers or dashes.');
  const kind = input.kind === 'amount' ? 'amount' : 'percent';
  const value = wholeNumber(input.value, { max: kind === 'percent' ? 100 : 1000000, what: 'The discount' });
  const plan = optional(input.plan);
  if (plan) findPlan(plan);
  const maxUses = optional(input.max_uses) && wholeNumber(input.max_uses, { max: 1000000, what: 'The number of uses' });
  const perAccount = optional(input.uses_per_account) ? wholeNumber(input.uses_per_account, { max: 24, what: 'The number of months' }) : 1;
  let expires = null;
  if (optional(input.expires_at)) {
    expires = new Date(input.expires_at);
    if (!(expires > Date.now())) throw userError('The last day must be in the future.');
  }
  try {
    const row = await ask(supabase.from('promo_codes').insert([{
      code, kind, value, plan, max_uses: maxUses, uses_per_account: perAccount, expires_at: expires?.toISOString() || null, created_by: admin
    }]).select().single());
    console.log(`🏷️ Promo code ${code} made by ${admin}`);
    return { ...row, used: 0 };
  } catch (error) {
    if (error.code === '23505') throw userError('This code already exists.', 409);
    throw error;
  }
};

const setCodeActive = async (id, active) => {
  if (typeof active !== 'boolean') throw userError('active must be true or false');
  const rows = await decided(supabase.from('promo_codes').update({ active }).eq('id', id).select('id'));
  if (!rows.length) throw userError('Promo code not found', 404);
};

const savePaymentDetails = async (text) => {
  const details = String(text ?? '').trim();
  if (details.length > 1000) throw userError('The payment details can have up to 1000 characters.');
  await ask(supabase.from('billing_settings').upsert([{ id: 1, payment_details: details || null }], { onConflict: 'id' }));
  return details;
};

/** Newest accounts, or those whose email or business name has the searched text. */
const listAccounts = async (search) => {
  let query = supabase.from('users').select('email, display_name, company, created_at');
  // These characters mean something in the filter itself
  const text = String(search ?? '').replace(/[,.()"'\\%*:]/g, ' ').trim().slice(0, 60);
  // The part before the @, as dots can't be searched for
  if (text) query = query.or(['email', 'display_name', 'company'].map((c) => `${c}.ilike.%${text.replace(/\s+/g, '%')}%`).join(','));
  const users = await ask(query.order('created_at', { ascending: false }).limit(50));
  if (!users.length) return [];
  const rows = await ask(supabase.from('subscriptions').select('*').in('user_uuid', users.map((u) => u.email)));
  const byEmail = new Map(rows.map((r) => [r.user_uuid, describe(r)]));
  return users.map((u) => ({ ...u, subscription: byEmail.get(u.email) || null }));
};

/** Set an account's plan by hand, e.g. an Enterprise deal or a longer trial. Starts now. */
const setPlan = async (email, input, admin) => {
  const tenant = String(email).trim().toLowerCase();
  if (!NAMES[input?.plan]) throw userError('Choose a plan.');
  const messages = wholeNumber(input.messages, { max: 10000000, what: 'Messages' });
  const days = wholeNumber(input.days, { max: 3660, what: 'Days' });
  if (!await ask(supabase.from('users').select('id').eq('email', tenant).maybeSingle())) throw userError('There is no account with this email.', 404);
  const row = await ask(supabase.from('subscriptions').upsert([{
    user_uuid: tenant, plan: input.plan, message_limit: messages, messages_used: 0,
    period_start: new Date().toISOString(), period_end: new Date(Date.now() + days * DAY).toISOString(), ended_reason: null
  }], { onConflict: 'user_uuid' }).select().single());
  console.log(`💳 ${tenant}: ${NAMES[input.plan]} set by ${admin} (${messages} messages, ${days} days)`);
  return describe(row);
};

module.exports = {
  isAdmin, startTrial, getSubscription, use, giveBack, messagesLeft, claimNumber,
  getBilling, quote, submitPayment, cancelPayment,
  countPending, adminOverview, proofLink, decidePayment, createCode, setCodeActive, savePaymentDetails, listAccounts, setPlan
};
