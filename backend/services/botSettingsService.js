const supabase = require('../config/supabase');

/**
 * How a brand's bot talks and what it asks for. One row per brand in
 * bot_settings; brands without a row get the defaults.
 */

// emoji: whether our own fixed messages (order summary, confirmation) use emojis
const STYLES = {
  friendly: { emoji: true, prompt: 'Warm and friendly, like a helpful shop assistant. An emoji now and then is fine.' },
  professional: { emoji: false, prompt: 'Professional and polite. Full sentences, no slang, no emojis.' },
  casual: { emoji: true, prompt: 'Relaxed and chatty, like texting a friend. Contractions and a few emojis are welcome.' },
  brief: { emoji: false, prompt: 'As short as possible: one or two plain sentences, no small talk, no emojis.' },
  // One of the brand's own styles: its text (custom_style) is added to the prompt by botService
  custom: { emoji: false, prompt: 'As described under HOW TO CHAT below.' }
};

const PRODUCT_DEFAULTS = { track_stock: false, send_photos: true, suggest_products: false };
const PAYMENT_DEFAULTS = { ask_payment: false, payment_details: null, allow_cod: true, remind_unconfirmed: false }; // migration 013
const PHOTO_DEFAULTS = { match_photos: false }; // migration 016
const DEFAULTS = { style: 'friendly', custom_style: null, saved_styles: [], instructions: null, ask_address: true, notify_status: false, ...PRODUCT_DEFAULTS, ...PAYMENT_DEFAULTS, ...PHOTO_DEFAULTS };
const MAX_INSTRUCTIONS = 1000; // also the limit for the text of a saved style
const MAX_SAVED = 10;
const MAX_NAME = 40;

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

const cleanText = (value, name) => {
  if (value !== null && typeof value !== 'string') throw badRequest(`${name} must be text`);
  const text = (value || '').trim();
  if (text.length > MAX_INSTRUCTIONS) throw badRequest(`${name} is too long (${MAX_INSTRUCTIONS} characters at most)`);
  return text || null;
};

// Postgres / PostgREST codes for "this table does not exist"
const isMissingTable = (error) => error?.code === '42P01' || error?.code === 'PGRST205';

/** Check the brand's own styles: [{ id, name, text }] */
const cleanStyles = (input) => {
  if (!Array.isArray(input)) throw badRequest('Styles must be a list');
  if (input.length > MAX_SAVED) throw badRequest(`You can save ${MAX_SAVED} styles at most`);
  const seen = new Set();
  return input.map((s) => {
    const name = cleanText(s?.name ?? null, 'The name');
    const text = cleanText(s?.text ?? null, 'The description');
    if (typeof s?.id !== 'string' || !/^[\w-]{1,40}$/.test(s.id)) throw badRequest('Each style needs an id');
    if (!name) throw badRequest('Give the style a name');
    if (name.length > MAX_NAME) throw badRequest(`The name is too long (${MAX_NAME} characters at most)`);
    if (!text) throw badRequest('Describe how the bot should chat');
    // The style in use is recognised by its text, so no two may be the same
    for (const [key, message] of [[`id ${s.id}`, 'Two styles have the same id'], [`name ${name.toLowerCase()}`, `You already have a style called ${name}`], [`text ${text}`, 'Another style already has this description']]) {
      if (seen.has(key)) throw badRequest(message);
      seen.add(key);
    }
    return { id: s.id, name, text };
  });
};

/** `custom_style_id` says which saved style is in use, if any. */
const pickFields = (row) => {
  const fields = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, row[k] ?? DEFAULTS[k]]));
  const inUse = fields.style === 'custom' ? fields.saved_styles.find((s) => s.text === fields.custom_style) : null;
  return { ...fields, custom_style_id: inUse?.id ?? null };
};

/**
 * A brand's settings. `available` is false until migration 008 has been run;
 * the bot then behaves as it did before (there is nowhere to save an address).
 */
const getSettings = async (tenant) => {
  const { data, error } = await supabase.from('bot_settings').select('*').eq('user_uuid', tenant).maybeSingle();
  if (isMissingTable(error)) return { ...DEFAULTS, ask_address: false, available: false };
  if (error) throw new Error(error.message || 'Failed to load bot settings');
  return { ...pickFields(data || {}), available: true };
};

/**
 * Check and save the fields present in `input`. Returns the full settings.
 * To use a saved style, send { style: 'custom', custom_style_id }.
 */
const saveSettings = async (tenant, input = {}) => {
  const row = {};
  if (input.style !== undefined) {
    if (!Object.hasOwn(STYLES, input.style)) throw badRequest(`Style must be one of: ${Object.keys(STYLES).join(', ')}`);
    row.style = input.style;
  }
  if (input.instructions !== undefined) row.instructions = cleanText(input.instructions, 'The notes text');
  if (input.saved_styles !== undefined) row.saved_styles = cleanStyles(input.saved_styles);
  if (input.payment_details !== undefined) row.payment_details = cleanText(input.payment_details, 'The payment details');
  for (const key of ['ask_address', 'notify_status', 'ask_payment', 'allow_cod', 'remind_unconfirmed', ...Object.keys(PRODUCT_DEFAULTS), ...Object.keys(PHOTO_DEFAULTS)]) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== 'boolean') throw badRequest(`${key} must be true or false`);
    row[key] = input[key];
  }
  if (!Object.keys(row).length) throw badRequest('Nothing to change');
  if ('ask_payment' in row || 'payment_details' in row) {
    const next = { ...(await getSettings(tenant)), ...row };
    if (next.ask_payment && !next.payment_details) throw badRequest('Write down how customers can pay you first');
  }
  // Keep custom_style the text of the saved style in use, also after an edit
  if (row.style === 'custom' || row.saved_styles) {
    const current = await getSettings(tenant);
    const next = { ...current, ...row };
    const inUse = next.style === 'custom' ? next.saved_styles.find((s) => s.id === (input.custom_style_id ?? current.custom_style_id)) : null;
    if (next.style === 'custom' && !inUse) throw badRequest('Choose one of your saved styles');
    row.custom_style = inUse?.text ?? null;
  }

  const { data, error } = await supabase
    .from('bot_settings')
    .upsert({ user_uuid: tenant, ...row }, { onConflict: 'user_uuid' })
    .select()
    .single();
  if (isMissingTable(error)) {
    throw Object.assign(new Error('Bot settings need a database update first: run backend/migrations/008_bot_settings_and_delivery.sql'), { status: 503 });
  }
  // Column or style value not known yet: migration 009, 010, 011, 013 or 016 hasn't been run
  if (error && ['PGRST204', '42703', '23514'].includes(error.code)) {
    const message = 'match_photos' in row
      ? 'Finding products by picture needs a database update first: run backend/migrations/016_photo_search.sql'
      : Object.keys(PAYMENT_DEFAULTS).some((key) => key in row)
      ? 'Payment and reminder settings need a database update first: run backend/migrations/013_delivery_payments_reminders.sql'
      : Object.keys(PRODUCT_DEFAULTS).some((key) => key in row)
      ? 'Product settings need a database update first: run backend/migrations/011_product_settings.sql'
      : 'Your own styles need a database update first: run migrations 009 and 010 in backend/migrations';
    throw Object.assign(new Error(message), { status: 503 });
  }
  if (error) throw new Error(error.message || 'Failed to save bot settings');
  return { ...pickFields(data), available: true };
};

module.exports = { STYLES, DEFAULTS, MAX_INSTRUCTIONS, getSettings, saveSettings };
