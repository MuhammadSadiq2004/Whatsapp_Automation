const supabase = require('../config/supabase');
const { parseRecords } = require('./catalogImportService');
const { fetchAll } = require('./dbUtil');
const webhookService = require('./webhookService');

/**
 * Contacts: every customer of a brand, with marketing consent.
 *
 * - A customer who messages the brand becomes a contact and is opted in.
 * - Replying STOP opts them out; they are never sent marketing again unless
 *   they reply START.
 * - Imported contacts are opted in only when the brand confirms they agreed.
 */

// The whole message must be one of these, so "stop sending the wrong size"
// is still treated as a normal message.
const STOP_PATTERN = /^\s*(stop|stop all|stop promotions?|unsubscribe|opt[\s-]?out|cancel subscription|band karo|bund karo)\s*[.!]*\s*$/i;
const START_PATTERN = /^\s*(start|subscribe|opt[\s-]?in|unstop)\s*[.!]*\s*$/i;


const DEFAULT_COUNTRY_CODE = String(process.env.DEFAULT_COUNTRY_CODE || '92').replace(/\D/g, '');
const MAX_TAGS = 20;
const IMPORT_BATCH = 500;

const now = () => new Date().toISOString();
const fail = (error, what) => {
  throw new Error(error.message || `Failed to ${what}`);
};

/**
 * Turn a typed phone number into WhatsApp's format (digits with country code).
 * "0300-1234567" -> "923001234567" (using DEFAULT_COUNTRY_CODE), "+1 (555) 010-0000" -> "15550100000".
 * Returns null if it can't be a phone number.
 */
const normalisePhone = (raw) => {
  if (raw === undefined || raw === null) return null;
  let text = String(raw).trim();
  if (!text) return null;
  const international = text.startsWith('+') || text.startsWith('00');
  let digits = text.replace(/\D/g, '');
  if (text.startsWith('00')) digits = digits.slice(2);
  else if (!international && digits.startsWith('0') && DEFAULT_COUNTRY_CODE) digits = DEFAULT_COUNTRY_CODE + digits.slice(1);
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
};

const cleanTags = (tags) => {
  const list = Array.isArray(tags) ? tags : String(tags || '').split(/[;,|]/);
  return [...new Set(list.map((t) => String(t).trim().toLowerCase()).filter((t) => t && t.length <= 40))].slice(0, MAX_TAGS);
};

const getContact = async (tenant, phone) => {
  const { data, error } = await supabase.from('contacts').select('*').eq('user_uuid', tenant).eq('phone', phone).maybeSingle();
  if (error) fail(error, 'load contact');
  return data;
};

/**
 * Record that a customer messaged the brand. Creates the contact (opted in)
 * or updates name and last-seen. Doesn't change an opt-out.
 */
const touchFromInbound = async (tenant, phone, name) => {
  if (!/^\d{8,15}$/.test(String(phone || ''))) return null; // e.g. Baileys @lid ids
  const at = now();
  const existing = await getContact(tenant, phone);
  if (existing) {
    const patch = { last_seen_at: at };
    if (name && !existing.name) patch.name = name;
    // Someone imported without consent who now messages us has started the conversation
    if (!existing.opted_in && !existing.opted_out_at) Object.assign(patch, { opted_in: true, opted_in_at: at });
    const { error } = await supabase.from('contacts').update(patch).eq('id', existing.id);
    if (error) fail(error, 'update contact');
    return { ...existing, ...patch };
  }
  const { data, error } = await supabase
    .from('contacts')
    .insert([{ user_uuid: tenant, phone, name: name || null, source: 'whatsapp', opted_in: true, opted_in_at: at, first_seen_at: at, last_seen_at: at }])
    .select()
    .single();
  if (error) {
    if (error.code === '23505') return getContact(tenant, phone); // created at the same moment
    fail(error, 'create contact');
  }
  return data;
};

const setOptOut = async (tenant, phone, optedOut, reason) => {
  const contact = await saveOptOut(tenant, phone, optedOut, reason);
  webhookService.emit(tenant, optedOut ? 'contact.opted_out' : 'contact.opted_in', {
    phone: contact.phone,
    name: contact.name || null,
    reason: optedOut ? contact.opt_out_reason : null,
    at: optedOut ? contact.opted_out_at : contact.opted_in_at
  });
  return contact;
};

const saveOptOut = async (tenant, phone, optedOut, reason) => {
  const at = now();
  const patch = optedOut
    ? { opted_in: false, opted_out_at: at, opt_out_reason: reason || 'Replied STOP' }
    : { opted_in: true, opted_in_at: at, opted_out_at: null, opt_out_reason: null };
  const existing = await getContact(tenant, phone);
  if (existing) {
    const { error } = await supabase.from('contacts').update(patch).eq('id', existing.id);
    if (error) fail(error, 'update contact');
    return { ...existing, ...patch };
  }
  const { data, error } = await supabase
    .from('contacts')
    .insert([{ user_uuid: tenant, phone, source: 'whatsapp', first_seen_at: at, last_seen_at: at, ...patch }])
    .select()
    .single();
  if (error) fail(error, 'create contact');
  return data;
};

/**
 * If the message is STOP or START, update consent and return which it was
 * (the bot doesn't see the message). Otherwise null.
 */
const handleKeyword = async (tenant, phone, body) => {
  if (STOP_PATTERN.test(body || '')) {
    await setOptOut(tenant, phone, true, 'Replied STOP');
    console.log(`🔕 ${tenant}: ${phone} opted out of marketing`);
    return 'stop';
  }
  if (START_PATTERN.test(body || '')) {
    await setOptOut(tenant, phone, false);
    console.log(`🔔 ${tenant}: ${phone} opted back in to marketing`);
    return 'start';
  }
  return null;
};

/**
 * Import contacts from a CSV or JSON file (columns: phone, name, tags).
 * `consent` = the brand confirms these people agreed to receive its messages;
 * without it the contacts are stored but not sent campaigns.
 * Never re-subscribes someone who replied STOP.
 */
const PHONE_KEYS = ['phone', 'phone_number', 'mobile', 'number', 'whatsapp', 'whatsapp_number', 'contact', 'cell'];
const NAME_KEYS = ['name', 'full_name', 'customer_name', 'contact_name', 'first_name'];
const TAG_KEYS = ['tags', 'tag', 'group', 'groups', 'segment', 'label', 'labels'];
const firstOf = (record, keys) => {
  for (const k of keys) if (record[k] !== undefined && String(record[k]).trim() !== '') return record[k];
  return undefined;
};

const importContacts = async (tenant, fileType, buffer, { consent = false, extraTags = [] } = {}) => {
  let records;
  try {
    records = parseRecords(fileType, buffer);
  } catch (error) {
    const bad = new Error(`Could not read the file: ${error.message}`);
    bad.badRequest = true;
    throw bad;
  }

  const summary = { added: 0, updated: 0, invalid: 0, duplicates: 0, opted_out_kept: 0, invalid_examples: [] };
  const seen = new Set();
  const at = now();
  const addTags = cleanTags(extraTags);

  const known = new Map((await fetchAll(() => supabase.from('contacts').select('*').eq('user_uuid', tenant)
    .order('id', { ascending: true }), { what: 'contacts' })).map((c) => [c.phone, c]));
  const inserts = [];
  const updates = [];

  for (const record of records) {
    const rawPhone = firstOf(record, PHONE_KEYS);
    const phone = normalisePhone(rawPhone);
    if (!phone) {
      summary.invalid++;
      if (summary.invalid_examples.length < 5) summary.invalid_examples.push(String(rawPhone ?? '(empty)').slice(0, 40));
      continue;
    }
    if (seen.has(phone)) {
      summary.duplicates++;
      continue;
    }
    seen.add(phone);

    const name = firstOf(record, NAME_KEYS);
    const tags = cleanTags([...cleanTags(firstOf(record, TAG_KEYS)), ...addTags]);
    const existing = known.get(phone);

    if (existing) {
      const patch = {};
      if (name && !existing.name) patch.name = String(name).slice(0, 200);
      const merged = cleanTags([...(existing.tags || []), ...tags]);
      if (merged.length !== (existing.tags || []).length) patch.tags = merged;
      // Checked again when it is saved: they may reply STOP while a long list is being read
      const subscribe = consent && !existing.opted_in && !existing.opted_out_at;
      if (subscribe) Object.assign(patch, { opted_in: true, opted_in_at: at });
      if (existing.opted_out_at) summary.opted_out_kept++;
      if (Object.keys(patch).length) updates.push({ id: existing.id, patch, subscribe });
      summary.updated++;
    } else {
      inserts.push({
        user_uuid: tenant,
        phone,
        name: name ? String(name).slice(0, 200) : null,
        tags,
        source: 'import',
        opted_in: Boolean(consent),
        opted_in_at: consent ? at : null
      });
      summary.added++;
    }
  }

  for (let i = 0; i < inserts.length; i += IMPORT_BATCH) {
    // Someone who wrote to the brand in this very moment is left as they are
    const { error } = await supabase.from('contacts').upsert(inserts.slice(i, i + IMPORT_BATCH), { onConflict: 'user_uuid,phone', ignoreDuplicates: true });
    if (error) fail(error, 'add contacts');
  }
  for (let i = 0; i < updates.length; i += 10) {
    await Promise.all(updates.slice(i, i + 10).map(async ({ id, patch, subscribe }) => {
      let query = supabase.from('contacts').update(patch).eq('id', id);
      if (subscribe) query = query.is('opted_out_at', null);
      const { error } = await query;
      if (error) fail(error, 'update contact');
    }));
  }
  return summary;
};

/**
 * Contacts matching a campaign audience who may receive marketing.
 * audience: { tags?: string[] (any of), last_seen_days?: number }
 */
const audienceContacts = async (tenant, audience = {}) => {
  const data = await fetchAll(() => supabase
    .from('contacts')
    .select('id, phone, name, tags, opted_in, opted_out_at, last_seen_at')
    .eq('user_uuid', tenant)
    .eq('opted_in', true)
    .order('id', { ascending: true }), { what: 'contacts' });
  const tags = cleanTags(audience.tags || []);
  const days = Number(audience.last_seen_days) || 0;
  const since = days > 0 ? Date.now() - days * 24 * 60 * 60 * 1000 : null;
  return (data || []).filter((c) =>
    !c.opted_out_at &&
    (!tags.length || (c.tags || []).some((t) => tags.includes(t))) &&
    (since === null || (c.last_seen_at && new Date(c.last_seen_at).getTime() >= since)));
};

/** Contacts list for the dashboard, with optional search and filter. */
const listContacts = async (tenant, { search = '', filter = 'all', limit = 500 } = {}) => {
  const data = await fetchAll(() => supabase
    .from('contacts')
    .select('*')
    .eq('user_uuid', tenant)
    .order('last_seen_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: true }), { what: 'contacts' });
  const all = data || [];
  const term = search.trim().toLowerCase();
  const shown = all.filter((c) =>
    (filter === 'all' ||
      (filter === 'subscribed' && c.opted_in && !c.opted_out_at) ||
      (filter === 'unsubscribed' && c.opted_out_at) ||
      (filter === 'no_consent' && !c.opted_in && !c.opted_out_at)) &&
    (!term || c.phone.includes(term.replace(/\D/g, '') || '\u0000') || (c.name || '').toLowerCase().includes(term) ||
      (c.tags || []).some((t) => t.includes(term))));
  const counts = {
    all: all.length,
    subscribed: all.filter((c) => c.opted_in && !c.opted_out_at).length,
    unsubscribed: all.filter((c) => c.opted_out_at).length,
    no_consent: all.filter((c) => !c.opted_in && !c.opted_out_at).length
  };
  const tags = [...new Set(all.flatMap((c) => c.tags || []))].sort();
  return { counts, tags, total: shown.length, data: shown.slice(0, Math.min(Number(limit) || 500, 2000)) };
};

module.exports = {
  normalisePhone,
  cleanTags,
  touchFromInbound,
  setOptOut,
  handleKeyword,
  importContacts,
  audienceContacts,
  listContacts,
  getContact,
  STOP_PATTERN,
  START_PATTERN
};
