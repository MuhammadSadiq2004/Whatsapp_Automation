const supabase = require('../config/supabase');
const cloudApi = require('./transports/cloudApi');
const whatsappAccountService = require('./whatsappAccountService');

/**
 * WhatsApp message templates. They're created and approved in Meta's
 * WhatsApp Manager; here we keep a copy so campaigns can pick one.
 */

const userError = (message, status = 400) => Object.assign(new Error(message), { status });

/** Number of {{n}} placeholders in a template body. */
const countParams = (text) => {
  const numbers = [...String(text || '').matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => Number(m[1]));
  return numbers.length ? Math.max(...numbers) : 0;
};

const toRow = (tenant, t) => {
  const body = (t.components || []).find((c) => c.type === 'BODY');
  return {
    user_uuid: tenant,
    meta_id: t.id || null,
    name: t.name,
    language: t.language,
    category: t.category || null,
    status: t.status || null,
    body_text: body?.text || null,
    param_count: countParams(body?.text),
    components: t.components || [],
    synced_at: new Date().toISOString()
  };
};

/** Pull the brand's templates from Meta. Templates deleted on Meta are removed here. */
const syncTemplates = async (tenant) => {
  const account = await whatsappAccountService.getAccountForTenant(tenant);
  if (!account || account.status !== 'active') {
    throw userError('Connect your WhatsApp Business number first (Chatbot page).', 409);
  }
  if (!account.waba_id) {
    throw userError('Add your WhatsApp Business Account ID to the connected number (Chatbot page) to sync templates.', 409);
  }

  let remote;
  try {
    remote = await cloudApi.listTemplates(account.waba_id, whatsappAccountService.getAccessToken(account));
  } catch (error) {
    throw userError(`Meta refused the template list: ${error.message}`, 502);
  }

  const rows = remote.filter((t) => t?.name && t?.language).map((t) => toRow(tenant, t));
  if (rows.length) {
    const { error } = await supabase.from('whatsapp_templates').upsert(rows, { onConflict: 'user_uuid,name,language' });
    if (error) throw new Error(error.message || 'Failed to save templates');
  }

  // Remove ones no longer on Meta
  const keep = new Set(rows.map((r) => `${r.name}|${r.language}`));
  const { data: existing, error: loadError } = await supabase.from('whatsapp_templates').select('id, name, language').eq('user_uuid', tenant);
  if (loadError) throw new Error(loadError.message);
  for (const t of existing || []) {
    if (!keep.has(`${t.name}|${t.language}`)) await supabase.from('whatsapp_templates').delete().eq('id', t.id);
  }
  return listTemplates(tenant);
};

const listTemplates = async (tenant) => {
  const { data, error } = await supabase.from('whatsapp_templates').select('*').eq('user_uuid', tenant).order('name', { ascending: true });
  if (error) throw new Error(error.message || 'Failed to load templates');
  return data || [];
};

const getTemplate = async (tenant, name, language) => {
  const { data, error } = await supabase
    .from('whatsapp_templates')
    .select('*')
    .eq('user_uuid', tenant)
    .eq('name', name)
    .eq('language', language)
    .maybeSingle();
  if (error) throw new Error(error.message || 'Failed to load template');
  return data;
};

module.exports = { syncTemplates, listTemplates, getTemplate, countParams };
