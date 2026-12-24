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
  brief: { emoji: false, prompt: 'As short as possible: one or two plain sentences, no small talk, no emojis.' }
};

const DEFAULTS = { style: 'friendly', instructions: null, ask_address: true, notify_status: false };
const MAX_INSTRUCTIONS = 1000;

const badRequest = (message) => Object.assign(new Error(message), { status: 400 });

// Postgres / PostgREST codes for "this table does not exist"
const isMissingTable = (error) => error?.code === '42P01' || error?.code === 'PGRST205';

const pickFields = (row) => Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, row[k] ?? DEFAULTS[k]]));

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

/** Check and save the fields present in `input`. Returns the full settings. */
const saveSettings = async (tenant, input = {}) => {
  const row = {};
  if (input.style !== undefined) {
    if (!Object.hasOwn(STYLES, input.style)) throw badRequest(`Style must be one of: ${Object.keys(STYLES).join(', ')}`);
    row.style = input.style;
  }
  if (input.instructions !== undefined) {
    const text = input.instructions === null ? '' : input.instructions;
    if (typeof text !== 'string') throw badRequest('Instructions must be text');
    if (text.trim().length > MAX_INSTRUCTIONS) throw badRequest(`Instructions are too long (${MAX_INSTRUCTIONS} characters at most)`);
    row.instructions = text.trim() || null;
  }
  for (const key of ['ask_address', 'notify_status']) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== 'boolean') throw badRequest(`${key} must be true or false`);
    row[key] = input[key];
  }
  if (!Object.keys(row).length) throw badRequest('Nothing to change');

  const { data, error } = await supabase
    .from('bot_settings')
    .upsert({ user_uuid: tenant, ...row }, { onConflict: 'user_uuid' })
    .select()
    .single();
  if (isMissingTable(error)) {
    throw Object.assign(new Error('Bot settings need a database update first: run backend/migrations/008_bot_settings_and_delivery.sql'), { status: 503 });
  }
  if (error) throw new Error(error.message || 'Failed to save bot settings');
  return { ...pickFields(data), available: true };
};

module.exports = { STYLES, DEFAULTS, MAX_INSTRUCTIONS, getSettings, saveSettings };
