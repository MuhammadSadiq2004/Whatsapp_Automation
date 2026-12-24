const crypto = require('crypto');
const messagingService = require('../services/messagingService');
const whatsappAccountService = require('../services/whatsappAccountService');
const cloudApi = require('../services/transports/cloudApi');

/**
 * WhatsApp Cloud API webhook.
 *
 * GET  /api/webhook/whatsapp  one-time handshake when the URL is set in Meta's dashboard
 * POST /api/webhook/whatsapp  incoming messages and delivery receipts, signed by Meta
 *
 * Docs: https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint
 */

/**
 * Handshake: Meta sends hub.mode=subscribe, our verify token and a challenge to echo back.
 */
const verifyWebhook = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (!verifyToken) {
    console.error('❌ Webhook verification refused: WHATSAPP_VERIFY_TOKEN is not set in backend/.env');
    return res.status(403).send('Forbidden');
  }

  if (mode === 'subscribe' && typeof token === 'string' && safeEqual(token, verifyToken)) {
    console.log('✅ WhatsApp webhook verified by Meta');
    return res.status(200).type('text/plain').send(String(challenge ?? ''));
  }

  return res.status(403).send('Forbidden');
};

const safeEqual = (a, b) => {
  const bufA = Buffer.from(String(a));
  const bufB = Buffer.from(String(b));
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

/**
 * Reject any POST that is not signed by Meta. The signature is an HMAC-SHA256
 * of the raw request bytes (kept by the JSON parser in server.js as
 * req.rawBody), keyed with the Meta app secret.
 */
const verifySignature = (req, res, next) => {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    console.error('❌ Webhook call refused: WHATSAPP_APP_SECRET is not set in backend/.env');
    return res.status(503).json({ success: false, message: 'Webhook not configured' });
  }

  const header = req.get('x-hub-signature-256') || '';
  const received = header.startsWith('sha256=') ? header.slice('sha256='.length) : '';
  if (!/^[0-9a-f]{64}$/i.test(received) || !Buffer.isBuffer(req.rawBody)) {
    return res.status(401).json({ success: false, message: 'Invalid signature' });
  }

  const expected = crypto.createHmac('sha256', appSecret).update(req.rawBody).digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(received.toLowerCase(), 'hex'))) {
    return res.status(401).json({ success: false, message: 'Invalid signature' });
  }

  return next();
};

/**
 * Text of an incoming message, or null for types without any (voice, location...).
 */
const extractText = (message) => {
  switch (message.type) {
    case 'text':
      return message.text?.body || null;
    case 'button':
      return message.button?.text || null;
    case 'interactive':
      return message.interactive?.button_reply?.title || message.interactive?.list_reply?.title || null;
    case 'image':
      return message.image?.caption || null;
    default:
      return null;
  }
};

/** A voice message or picture to download, or null. Screenshots are sometimes sent as a file. */
const extractMedia = (message, account) => {
  const file = message.type === 'audio' ? message.audio
    : message.type === 'image' ? message.image
    : message.type === 'document' && /^image\//.test(message.document?.mime_type || '') ? message.document
    : null;
  if (!file?.id) return null;
  return {
    kind: message.type === 'audio' ? 'audio' : 'image',
    mimeType: file.mime_type,
    download: (maxBytes) => cloudApi.downloadMedia(whatsappAccountService.getAccessToken(account), file.id, maxBytes)
  };
};

/**
 * Process one webhook delivery. Exported for tests; the route calls it after
 * answering Meta, so slow AI replies never make Meta time out and retry.
 */
const processWebhookPayload = async (payload) => {
  if (payload?.object !== 'whatsapp_business_account') return;

  for (const entry of payload.entry || []) {
    for (const change of entry.changes || []) {
      if (change.field !== 'messages') continue;
      const value = change.value || {};
      const phoneNumberId = value.metadata?.phone_number_id;

      let account;
      try {
        account = await whatsappAccountService.getAccountByPhoneNumberId(phoneNumberId);
      } catch (error) {
        console.error(`❌ Webhook: account lookup failed for ${phoneNumberId}:`, error.message);
        continue;
      }
      if (!account) {
        console.warn(`⚠️ Webhook for unknown or disabled phone_number_id ${phoneNumberId} - ignored`);
        continue;
      }

      const names = new Map((value.contacts || []).map((c) => [c.wa_id, c.profile?.name || null]));

      for (const message of value.messages || []) {
        const text = extractText(message);
        try {
          await messagingService.handleInbound({
            tenant: account.user_uuid,
            provider: 'cloud_api',
            account,
            contactPhone: message.from,
            contactName: names.get(message.from) || null,
            replyTo: message.from,
            body: text ?? `[${message.type || 'unknown'} message]`,
            externalId: message.id,
            buttonId: message.interactive?.button_reply?.id || null,
            media: extractMedia(message, account),
            unsupported: text === null
          });
        } catch (error) {
          console.error(`❌ Webhook: failed to handle message ${message.id}:`, error.message);
        }
      }

      for (const receipt of value.statuses || []) {
        try {
          await messagingService.handleStatus({
            tenant: account.user_uuid,
            externalId: receipt.id,
            status: receipt.status,
            timestamp: receipt.timestamp,
            errors: receipt.errors
          });
        } catch (error) {
          console.error(`❌ Webhook: failed to apply status for ${receipt.id}:`, error.message);
        }
      }
    }
  }
};

/**
 * Answer Meta straight away, then process. Meta retries deliveries that are
 * not acknowledged quickly; duplicates are skipped by WhatsApp message id.
 */
const handleWebhook = (req, res) => {
  res.sendStatus(200);
  processWebhookPayload(req.body).catch((error) =>
    console.error('❌ Webhook processing error:', error.message)
  );
};

module.exports = {
  verifyWebhook,
  verifySignature,
  handleWebhook,
  processWebhookPayload,
  extractText
};
