const whatsappAccountService = require('../services/whatsappAccountService');
const billing = require('../services/billingService');
const cloudApi = require('../services/transports/cloudApi');
const { isEncryptionConfigured } = require('../config/crypto');

const WEBHOOK_PATH = '/api/webhook/whatsapp';

/** What the server still needs before Cloud API numbers can work. */
const setupStatus = () => ({
  webhook_path: WEBHOOK_PATH,
  graph_version: cloudApi.GRAPH_VERSION,
  verify_token_configured: !!process.env.WHATSAPP_VERIFY_TOKEN,
  app_secret_configured: !!process.env.WHATSAPP_APP_SECRET,
  encryption_configured: isEncryptionConfigured()
});

/**
 * GET /api/whatsapp/:user_uuid/cloud
 */
const getCloudAccount = async (req, res) => {
  try {
    const account = await whatsappAccountService.getAccountForTenant(req.tenant);
    res.status(200).json({
      success: true,
      data: {
        connected: !!account && account.status === 'active',
        account: whatsappAccountService.toPublic(account),
        setup: setupStatus()
      }
    });
  } catch (error) {
    console.error('Error loading Cloud API account:', error);
    res.status(500).json({ success: false, message: 'Failed to load WhatsApp account' });
  }
};

/** Have Meta send the number's messages here. Returns what went wrong, or null: sending works either way. */
const turnOnDelivery = async (wabaId, accessToken) => {
  if (!wabaId) return 'Add the Business account ID too. Without it, Meta may not pass on what customers write.';
  try {
    await cloudApi.subscribeToMessages(wabaId, accessToken);
    return null;
  } catch (error) {
    console.error(`❌ Meta didn't turn on message delivery for business account ${wabaId}:`, error.message);
    return `Meta didn't turn on message delivery, so the bot may not receive messages: ${error.message}`;
  }
};

/**
 * PUT /api/whatsapp/:user_uuid/cloud
 * Body: { phone_number_id, waba_id?, access_token }
 * Checks the credentials with Meta before saving them.
 */
const saveCloudAccount = async (req, res) => {
  const phoneNumberId = String(req.body?.phone_number_id ?? '').trim();
  let wabaId = String(req.body?.waba_id ?? '').trim();
  const accessToken = String(req.body?.access_token ?? '').trim();

  const errors = [];
  if (!/^\d{5,25}$/.test(phoneNumberId)) errors.push('Phone number ID must be the numeric ID shown in Meta\'s WhatsApp API setup page');
  if (wabaId && !/^\d{5,25}$/.test(wabaId)) errors.push('WhatsApp Business Account ID must be numeric');
  if (accessToken.length < 20 || /\s/.test(accessToken)) errors.push('Access token looks incomplete');
  if (errors.length) return res.status(400).json({ success: false, errors });

  if (!isEncryptionConfigured()) {
    return res.status(503).json({
      success: false,
      message: 'The server is missing TOKEN_ENCRYPTION_KEY, so access tokens cannot be stored safely yet'
    });
  }

  let details;
  try {
    details = await cloudApi.fetchPhoneNumber(phoneNumberId, accessToken);
  } catch (error) {
    const status = error.name === 'CloudApiError' ? 400 : 502;
    return res.status(status).json({
      success: false,
      message: error.name === 'CloudApiError'
        ? `Meta rejected these credentials: ${error.message}`
        : `Could not reach Meta to check the credentials: ${error.message}`
    });
  }

  try {
    if (!wabaId) {
      // A new token for the same number: keep the business account ID
      const saved = await whatsappAccountService.getAccountForTenant(req.tenant);
      if (saved?.phone_number_id === phoneNumberId) wabaId = saved.waba_id || '';
    }
    const account = await whatsappAccountService.saveCloudAccount(req.tenant, {
      phone_number_id: phoneNumberId,
      waba_id: wabaId || null,
      access_token: accessToken,
      ...details
    });
    await billing.claimNumber(req.tenant, details.display_phone_number);
    const warning = await turnOnDelivery(wabaId, accessToken);
    console.log(`✅ Cloud API number ${details.display_phone_number || phoneNumberId} connected for ${req.tenant}`);
    res.status(200).json({
      success: true,
      message: 'WhatsApp number connected',
      warning,
      data: { connected: true, account: whatsappAccountService.toPublic(account), setup: setupStatus() }
    });
  } catch (error) {
    if (error.code === 'PHONE_NUMBER_TAKEN') {
      return res.status(409).json({ success: false, message: error.message });
    }
    console.error('Error saving Cloud API account:', error);
    res.status(500).json({ success: false, message: 'Failed to save WhatsApp account' });
  }
};

/**
 * DELETE /api/whatsapp/:user_uuid/cloud
 */
const deleteCloudAccount = async (req, res) => {
  try {
    const removed = await whatsappAccountService.deleteCloudAccount(req.tenant);
    if (!removed) return res.status(404).json({ success: false, message: 'No WhatsApp number connected' });
    res.status(200).json({ success: true, message: 'WhatsApp number disconnected' });
  } catch (error) {
    console.error('Error removing Cloud API account:', error);
    res.status(500).json({ success: false, message: 'Failed to remove WhatsApp account' });
  }
};

module.exports = { getCloudAccount, saveCloudAccount, deleteCloudAccount };
