require('dotenv').config({ quiet: true });

/**
 * WhatsApp Cloud API (Meta's official API) transport.
 * Docs: https://developers.facebook.com/documentation/business-messaging/whatsapp
 *
 * WHATSAPP_GRAPH_BASE_URL exists so tests can point this at a local fake.
 */
const GRAPH_BASE_URL = (process.env.WHATSAPP_GRAPH_BASE_URL || 'https://graph.facebook.com').replace(/\/+$/, '');
const GRAPH_VERSION = process.env.WHATSAPP_GRAPH_VERSION || 'v25.0';
const REQUEST_TIMEOUT_MS = 15000;
const MAX_ATTEMPTS = 3;

// Meta error codes we react to
const ERROR_OUTSIDE_24H_WINDOW = 131047; // re-engagement: only templates allowed now
const ERROR_INVALID_TOKEN = 190;
// Customer turned off marketing messages from businesses in WhatsApp
const ERROR_MARKETING_OPTED_OUT = 131050;
// Template problems: the campaign can't continue
const TEMPLATE_ERROR_CODES = new Set([132000, 132001, 132005, 132007, 132012, 132015, 132016]);

class CloudApiError extends Error {
  constructor(message, { status, code, subcode, details } = {}) {
    super(message);
    this.name = 'CloudApiError';
    this.status = status;
    this.code = code;
    this.subcode = subcode;
    this.details = details;
    this.isWindowClosed = code === ERROR_OUTSIDE_24H_WINDOW;
    this.isAuthError = code === ERROR_INVALID_TOKEN || status === 401;
    this.isTemplateError = TEMPLATE_ERROR_CODES.has(code);
    this.isMarketingOptOut = code === ERROR_MARKETING_OPTED_OUT;
    this.isRateLimited = status === 429 || code === 4 || code === 80007 || code === 130429 || code === 131056;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// After a timeout or a dropped connection a sent message may still have arrived, so only
// a request that certainly didn't get through is sent again
const NEVER_ARRIVED = ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'UND_ERR_CONNECT_TIMEOUT'];
const isRetryable = (error, method) =>
  error instanceof CloudApiError
    ? error.status === 429 || error.status >= 500
    : method === 'GET' || NEVER_ARRIVED.includes(error.cause?.code);

/**
 * Call the Graph API. Retries 429s, 5xx responses and network errors, except where that could send a message twice.
 */
const graphRequest = async (method, path, accessToken, body) => {
  const url = `${GRAPH_BASE_URL}/${GRAPH_VERSION}/${path}`;
  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${accessToken}`,
          ...(body ? { 'Content-Type': 'application/json' } : {})
        },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      });

      const text = await response.text();
      let json = null;
      try { json = text ? JSON.parse(text) : null; } catch { /* non-JSON error page */ }

      if (!response.ok) {
        const metaError = json?.error || {};
        throw new CloudApiError(
          metaError.error_user_msg || metaError.message || `Graph API returned ${response.status}`,
          {
            status: response.status,
            code: metaError.code,
            subcode: metaError.error_subcode,
            details: metaError.error_data?.details
          }
        );
      }

      return json;
    } catch (error) {
      lastError = error;
      if (attempt < MAX_ATTEMPTS && isRetryable(error, method)) {
        await sleep(500 * 3 ** (attempt - 1)); // 0.5s, 1.5s
        continue;
      }
      throw error;
    }
  }

  throw lastError;
};

/**
 * Send a text message. `to` is the customer's WhatsApp id (digits, from the webhook).
 * Returns { externalId } — WhatsApp's message id ("wamid...").
 */
const sendText = async (account, accessToken, to, text) => {
  const result = await graphRequest('POST', `${account.phone_number_id}/messages`, accessToken, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'text',
    text: { preview_url: false, body: text }
  });
  return { externalId: result?.messages?.[0]?.id || null };
};

/** Send text with up to three tap-to-answer buttons: [{ id, title }]. */
const sendButtons = async (account, accessToken, to, text, buttons) => {
  const result = await graphRequest('POST', `${account.phone_number_id}/messages`, accessToken, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'interactive',
    interactive: {
      type: 'button',
      body: { text },
      action: { buttons: buttons.map(({ id, title }) => ({ type: 'reply', reply: { id, title } })) }
    }
  });
  return { externalId: result?.messages?.[0]?.id || null };
};

/** Send a picture from a public link, with a caption. Meta downloads the link itself. */
const sendImage = async (account, accessToken, to, link, caption) => {
  const result = await graphRequest('POST', `${account.phone_number_id}/messages`, accessToken, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'image',
    image: { link, caption }
  });
  return { externalId: result?.messages?.[0]?.id || null };
};

/**
 * Send an approved message template (the only kind of message WhatsApp allows
 * outside the 24-hour window, and the only kind allowed for marketing).
 * bodyParams fill {{1}}..{{n}} in the template body.
 */
const sendTemplate = async (account, accessToken, to, { name, language, bodyParams = [] }) => {
  const template = { name, language: { code: language } };
  if (bodyParams.length) {
    template.components = [{ type: 'body', parameters: bodyParams.map((text) => ({ type: 'text', text: String(text) })) }];
  }
  const result = await graphRequest('POST', `${account.phone_number_id}/messages`, accessToken, {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'template',
    template
  });
  return { externalId: result?.messages?.[0]?.id || null };
};

/** All message templates of a WhatsApp Business Account (follows paging). */
const listTemplates = async (wabaId, accessToken) => {
  const templates = [];
  let after = null;
  for (let page = 0; page < 50; page++) {
    const query = `fields=id,name,language,status,category,components&limit=100${after ? `&after=${encodeURIComponent(after)}` : ''}`;
    const result = await graphRequest('GET', `${encodeURIComponent(wabaId)}/message_templates?${query}`, accessToken);
    templates.push(...(result?.data || []));
    after = result?.paging?.next ? result?.paging?.cursors?.after : null;
    if (!after) break;
  }
  return templates;
};

/** Show blue ticks on a customer's message. Best effort; failures are ignored by callers. */
const markAsRead = (account, accessToken, externalId) =>
  graphRequest('POST', `${account.phone_number_id}/messages`, accessToken, {
    messaging_product: 'whatsapp',
    status: 'read',
    message_id: externalId
  });

/**
 * Look up a phone number id with the given token. Used when a brand connects
 * its number: proves the token works and fetches the number's display details.
 */
const fetchPhoneNumber = async (phoneNumberId, accessToken) => {
  const result = await graphRequest(
    'GET',
    `${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name`,
    accessToken
  );
  return {
    display_phone_number: result?.display_phone_number || null,
    verified_name: result?.verified_name || null
  };
};

/**
 * Ask Meta to deliver this business account's messages to our app. Without it a
 * number can send, but nothing customers write ever reaches the webhook.
 * Safe to repeat.
 */
const subscribeToMessages = (wabaId, accessToken) =>
  graphRequest('POST', `${encodeURIComponent(wabaId)}/subscribed_apps`, accessToken);

/**
 * Download a voice message or picture a customer sent. The webhook only gives
 * its id; Meta answers that with a link that needs the token too.
 */
const downloadMedia = async (accessToken, mediaId, maxBytes) => {
  const media = await graphRequest('GET', encodeURIComponent(mediaId), accessToken);
  if (!media?.url) throw new Error('WhatsApp gave no link for this file');
  if (Number(media.file_size) > maxBytes) throw new Error('The file is too large');
  const response = await fetch(media.url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error(`Downloading the file returned ${response.status}`);
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('The file is too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

module.exports = {
  CloudApiError,
  sendText,
  sendButtons,
  sendImage,
  sendTemplate,
  listTemplates,
  markAsRead,
  downloadMedia,
  fetchPhoneNumber,
  subscribeToMessages,
  GRAPH_VERSION,
  ERROR_OUTSIDE_24H_WINDOW,
  ERROR_MARKETING_OPTED_OUT
};
