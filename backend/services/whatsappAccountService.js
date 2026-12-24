const supabase = require('../config/supabase');
const { encryptSecret, decryptSecret } = require('../config/crypto');

/**
 * Brands' WhatsApp Cloud API numbers (table: whatsapp_accounts).
 * Incoming webhooks name the receiving number by phone_number_id; that is how
 * a message is matched to the brand (tenant) it belongs to.
 */

const CACHE_TTL_MS = 60000;
const byPhoneNumberId = new Map(); // phone_number_id -> { account, at }

const clearCache = () => byPhoneNumberId.clear();

/** Account fields that are safe to send to the dashboard (no token). */
const toPublic = (account) =>
  account && {
    id: account.id,
    provider: account.provider,
    phone_number_id: account.phone_number_id,
    waba_id: account.waba_id,
    display_phone_number: account.display_phone_number,
    verified_name: account.verified_name,
    status: account.status,
    created_at: account.created_at,
    updated_at: account.updated_at
  };

/** The active account for a phone number id, or null. Cached for a minute. */
const getAccountByPhoneNumberId = async (phoneNumberId) => {
  if (!phoneNumberId) return null;
  const cached = byPhoneNumberId.get(phoneNumberId);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.account;

  const { data, error } = await supabase
    .from('whatsapp_accounts')
    .select('*')
    .eq('phone_number_id', phoneNumberId)
    .eq('status', 'active')
    .maybeSingle();

  if (error) throw new Error(error.message || 'Failed to look up WhatsApp account');
  byPhoneNumberId.set(phoneNumberId, { account: data || null, at: Date.now() });
  return data || null;
};

/** The brand's Cloud API account (any status), or null. */
const getAccountForTenant = async (userUuid) => {
  const { data, error } = await supabase
    .from('whatsapp_accounts')
    .select('*')
    .eq('user_uuid', userUuid)
    .maybeSingle();

  if (error) throw new Error(error.message || 'Failed to load WhatsApp account');
  return data || null;
};

/**
 * Create or replace the brand's Cloud API account.
 * Throws an error with code 'PHONE_NUMBER_TAKEN' if another brand already uses the number.
 */
const saveCloudAccount = async (userUuid, { phone_number_id, waba_id, access_token, display_phone_number, verified_name }) => {
  const { data: existing, error: lookupError } = await supabase
    .from('whatsapp_accounts')
    .select('user_uuid')
    .eq('phone_number_id', phone_number_id)
    .maybeSingle();

  if (lookupError) throw new Error(lookupError.message || 'Failed to check phone number');
  if (existing && existing.user_uuid !== userUuid) {
    const error = new Error('This WhatsApp number is already connected to another account');
    error.code = 'PHONE_NUMBER_TAKEN';
    throw error;
  }

  const { data, error } = await supabase
    .from('whatsapp_accounts')
    .upsert(
      {
        user_uuid: userUuid,
        provider: 'cloud_api',
        phone_number_id,
        waba_id: waba_id || null,
        display_phone_number: display_phone_number || null,
        verified_name: verified_name || null,
        access_token_encrypted: encryptSecret(access_token),
        status: 'active'
      },
      { onConflict: 'user_uuid' }
    )
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      const taken = new Error('This WhatsApp number is already connected to another account');
      taken.code = 'PHONE_NUMBER_TAKEN';
      throw taken;
    }
    throw new Error(error.message || 'Failed to save WhatsApp account');
  }

  clearCache();
  return data;
};

/** Remove the brand's Cloud API account. Returns true if one existed. */
const deleteCloudAccount = async (userUuid) => {
  const { data, error } = await supabase
    .from('whatsapp_accounts')
    .delete()
    .eq('user_uuid', userUuid)
    .select();

  if (error) throw new Error(error.message || 'Failed to remove WhatsApp account');
  clearCache();
  return (data || []).length > 0;
};

const getAccessToken = (account) => decryptSecret(account.access_token_encrypted);

module.exports = {
  toPublic,
  getAccountByPhoneNumberId,
  getAccountForTenant,
  saveCloudAccount,
  deleteCloudAccount,
  getAccessToken,
  clearCache
};
