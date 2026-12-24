const supabase = require('../config/supabase');
const botService = require('./botService');
const botSettings = require('./botSettingsService');
const whatsappAccountService = require('./whatsappAccountService');
const cloudApi = require('./transports/cloudApi');
const ticketService = require('./ticketService');
const contactService = require('./contactService');
const campaignService = require('./campaignService');
const webhookService = require('./webhookService');
const { downloadImage } = require('./imageService');

/**
 * One path for every WhatsApp message, whichever transport carried it:
 *   - cloud_api: Meta's official API (incoming via the signed webhook)
 *   - baileys:   the QR-linked WhatsApp Web session (local demos)
 *
 * handleInbound(): store the message (skipping duplicates), get the bot's
 * reply, and send it back on the transport the message arrived on.
 * handleStatus():  apply Cloud API delivery receipts to sent messages.
 */

const MAX_TEXT_LENGTH = 4096; // WhatsApp's limit for one text message
const MAX_BUTTON_TEXT = 1024; // ...and for a message with buttons, or a caption
const UNSUPPORTED_REPLY = "Sorry, I can only read text messages for now. Please type your question.";
const BUSY_REPLY = "I'm processing many requests right now. Please try again in a minute!";
const ERROR_REPLY = "I'm having trouble processing your message right now. Please try again later.";

// Delivery receipts can arrive out of order; never move a message backwards.
const STATUS_RANK = { pending: 0, sent: 1, delivered: 2, read: 3 };

/**
 * Split text into WhatsApp-sized pieces, preferring paragraph, line and word breaks.
 */
const splitText = (text, max = MAX_TEXT_LENGTH) => {
  const parts = [];
  let rest = String(text).trim();
  while (rest.length > max) {
    const window = rest.slice(0, max);
    let cut = Math.max(window.lastIndexOf('\n\n'), window.lastIndexOf('\n'), window.lastIndexOf(' '));
    if (cut < max * 0.5) cut = max;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts;
};

/**
 * Find or create the conversation for this brand + customer and record the
 * new inbound message's time (which also opens WhatsApp's 24-hour reply window).
 */
const touchConversation = async (tenant, contactPhone, contactName, provider, replyTo) => {
  const now = new Date().toISOString();
  const row = {
    user_uuid: tenant,
    contact_phone: contactPhone,
    last_message_at: now,
    last_inbound_at: now,
    // Staff replies from the Inbox go out the same way as the latest message came in
    provider,
    reply_to: replyTo
  };
  if (contactName) row.contact_name = contactName;

  const { data, error } = await supabase
    .from('chatbot_conversations')
    .upsert(row, { onConflict: 'user_uuid,contact_phone' })
    .select()
    .single();

  if (error) throw new Error(error.message || 'Failed to save conversation');
  return data;
};

/**
 * Store a message. Returns the row, or null when a message with the same
 * WhatsApp id is already stored for this brand (a duplicate delivery).
 */
const insertMessage = async (row) => {
  const { data, error } = await supabase
    .from('chatbot_messages')
    .insert([{ message_type: 'text', ...row }])
    .select()
    .single();

  if (error) {
    if (error.code === '23505' && row.external_id) return null;
    throw new Error(error.message || 'Failed to save message');
  }
  return data;
};

const updateMessage = async (id, patch) => {
  const { error } = await supabase.from('chatbot_messages').update(patch).eq('id', id);
  if (error) console.error(`❌ Failed to update message ${id}:`, error.message);
};

/**
 * Send one transport message. Returns { externalId }.
 */
const deliver = async ({ provider, tenant, account, replyTo, text, buttons, imageUrl }) => {
  if (provider === 'cloud_api') {
    const accessToken = whatsappAccountService.getAccessToken(account);
    if (imageUrl) return cloudApi.sendImage(account, accessToken, replyTo, imageUrl, text);
    if (buttons?.length && text.length <= MAX_BUTTON_TEXT) return cloudApi.sendButtons(account, accessToken, replyTo, text, buttons);
    return cloudApi.sendText(account, accessToken, replyTo, text);
  }
  if (provider === 'baileys') {
    // Loaded here: whatsappService loads this file too
    // (Buttons don't work on this connection; the text always says what to reply)
    const whatsappService = require('./whatsappService');
    const content = imageUrl ? { image: await downloadImage(imageUrl), caption: text } : text;
    return (await whatsappService.sendMessage(tenant, replyTo, content)) || { externalId: null };
  }
  throw new Error(`Unknown WhatsApp provider: ${provider}`);
};

/**
 * Send text to a customer and log each piece in chatbot_messages.
 * Every piece is stored first as 'pending', then marked 'sent' (with
 * WhatsApp's id) or 'failed' (with the reason), so failures stay visible.
 * With imageUrl the text is the picture's caption.
 * Returns the stored rows.
 */
const sendText = async ({ tenant, provider, account, conversationId, replyTo, text, buttons, imageUrl, intent = null, sender = 'bot' }) => {
  const rows = [];
  for (const piece of splitText(text)) {
    const row = await insertMessage({
      conversation_id: conversationId,
      user_uuid: tenant,
      sender,
      direction: 'outgoing',
      body: piece,
      intent,
      provider,
      message_type: imageUrl ? 'image' : 'text',
      status: 'pending'
    });

    try {
      const { externalId } = await deliver({ provider, tenant, account, replyTo, text: piece, buttons, imageUrl });
      const patch = { status: 'sent', status_at: new Date().toISOString(), external_id: externalId || null };
      await updateMessage(row.id, patch);
      rows.push({ ...row, ...patch });
    } catch (error) {
      const reason = error.isWindowClosed
        ? 'Outside the 24-hour reply window: WhatsApp only allows template messages now'
        : error.message;
      await updateMessage(row.id, { status: 'failed', status_at: new Date().toISOString(), error: reason });
      console.error(`❌ Failed to send to ${replyTo} for ${tenant}: ${reason}`);
      throw error;
    }
  }
  return rows;
};

/**
 * Handle one incoming customer message.
 *
 * @param {object} inbound
 * @param {string} inbound.tenant        brand's account key (owner email)
 * @param {'cloud_api'|'baileys'} inbound.provider
 * @param {object} [inbound.account]     whatsapp_accounts row (cloud_api)
 * @param {string} inbound.contactPhone  customer's number, digits only
 * @param {string} [inbound.contactName] customer's WhatsApp profile name
 * @param {string} inbound.replyTo       address to answer to (wa_id or Baileys JID)
 * @param {string} inbound.body          message text
 * @param {string} [inbound.externalId]  WhatsApp message id, for de-duplication
 * @param {string} [inbound.buttonId]   id of the reply button the customer tapped
 * @param {boolean} [inbound.unsupported] true for media and other non-text messages
 * @returns {{ duplicate: boolean, reply?: string }}
 */
const handleInbound = async (inbound) => {
  const { tenant, provider, account, contactPhone, contactName, replyTo, body, externalId, buttonId, unsupported } = inbound;

  const conversation = await touchConversation(tenant, contactPhone, contactName, provider, replyTo);

  const stored = await insertMessage({
    conversation_id: conversation.id,
    user_uuid: tenant,
    sender: contactPhone,
    direction: 'incoming',
    body,
    provider,
    external_id: externalId || null
  });

  if (!stored) {
    console.log(`⏭️ Duplicate delivery of ${externalId} for ${tenant} - already handled`);
    return { duplicate: true };
  }

  console.log(`📨 [${provider}] ${tenant} <- ${contactPhone}: "${body.slice(0, 100)}"`);
  webhookService.emit(tenant, 'message.received', {
    conversation_id: conversation.id,
    contact: { phone: contactPhone, name: contactName || null },
    message: { id: stored.id, body, provider, whatsapp_id: externalId || null, received_at: stored.created_at }
  });

  // Every customer who writes is a contact; STOP / START change marketing consent
  let keyword = null;
  try {
    await contactService.touchFromInbound(tenant, contactPhone, contactName);
    if (!unsupported) keyword = await contactService.handleKeyword(tenant, contactPhone, body);
  } catch (error) {
    console.error(`❌ Contact update failed for ${tenant}:`, error.message);
  }
  if (keyword) {
    // Answered even while a person handles the chat: opting out must always work
    await updateMessage(stored.id, { intent: `opt_${keyword.keyword === 'stop' ? 'out' : 'in'}` }).catch(() => {});
    if (provider === 'cloud_api' && externalId) {
      cloudApi.markAsRead(account, whatsappAccountService.getAccessToken(account), externalId).catch(() => {});
    }
    try {
      await sendText({ tenant, provider, account, conversationId: conversation.id, replyTo, text: keyword.reply, intent: 'opt_out_confirmation' });
    } catch {
      // Already logged and stored as 'failed'
    }
    return { duplicate: false, reply: keyword.reply, keyword: keyword.keyword };
  }

  if (conversation.bot_paused) {
    // A person is handling this conversation; it waits for them in the Inbox
    console.log(`⏸️ Bot paused for ${contactPhone} (${tenant}) - message left for staff`);
    if (provider === 'cloud_api' && externalId) {
      cloudApi
        .markAsRead(account, whatsappAccountService.getAccessToken(account), externalId)
        .catch(() => {});
    }
    return { duplicate: false, paused: true };
  }

  if (provider === 'cloud_api' && externalId) {
    cloudApi
      .markAsRead(account, whatsappAccountService.getAccessToken(account), externalId)
      .catch((error) => console.warn(`⚠️ Could not mark ${externalId} as read: ${error.message}`));
  }

  let reply;
  let buttons = [];
  let cards = [];
  let intent = null;
  if (unsupported) {
    reply = UNSUPPORTED_REPLY;
  } else {
    try {
      const outcome = await botService.generateReply({
        tenant,
        conversation,
        currentMessageId: stored.id,
        contactPhone,
        contactName,
        body,
        buttonId
      });
      reply = outcome.text;
      buttons = outcome.buttons || [];
      cards = outcome.cards || [];
      intent = outcome.intent;
      // Keep what the AI understood on the customer's message
      await updateMessage(stored.id, {
        intent: outcome.intent,
        sentiment: outcome.sentiment || null,
        ai: outcome.ai
          ? { intent: outcome.intent, complaint: outcome.complaint, order_items: outcome.ai.order_items || [], order_id: outcome.order?.id || null }
          : { intent: outcome.intent, order_id: outcome.order?.id || null }
      });
      // Complaint tickets and handing the conversation to a person
      try {
        const handled = await ticketService.applyOutcome({ tenant, conversation, message: stored, outcome, body });
        reply = handled.reply;
        if (handled.escalated) buttons = cards = [];
      } catch (error) {
        console.error(`❌ Ticket handling failed for ${tenant}:`, error.message);
      }
    } catch (error) {
      console.error(`❌ Bot failed for ${tenant}:`, error.message);
      reply = error.isQuotaError || error.isServiceError ? BUSY_REPLY : ERROR_REPLY;
    }
  }

  if (!reply || !reply.trim()) reply = ERROR_REPLY;

  try {
    const channel = { tenant, provider, account, conversationId: conversation.id, replyTo, intent };
    await sendText({ ...channel, text: reply, buttons });
    for (const card of cards) {
      // If the picture can't be sent, the customer still gets the details
      await sendText({ ...channel, text: card.text, imageUrl: card.image_url }).catch(() => sendText({ ...channel, text: card.text }));
    }
  } catch {
    // Already logged and stored as 'failed' by sendText
  }

  return { duplicate: false, reply };
};

/**
 * Apply a Cloud API delivery receipt to the stored outgoing message.
 *
 * @param {object} receipt
 * @param {string} receipt.tenant
 * @param {string} receipt.externalId  "wamid..." of our sent message
 * @param {'sent'|'delivered'|'read'|'failed'} receipt.status
 * @param {string} [receipt.timestamp] Unix seconds, as Meta sends it
 * @param {Array}  [receipt.errors]    Meta's error objects when failed
 */
const handleStatus = async ({ tenant, externalId, status, timestamp, errors }) => {
  if (!externalId || !status) return;

  // Campaign messages are tracked per recipient
  if (await campaignService.handleStatus({ tenant, externalId, status, timestamp, errors })) return;

  const { data: message, error } = await supabase
    .from('chatbot_messages')
    .select('id, status')
    .eq('user_uuid', tenant)
    .eq('external_id', externalId)
    .maybeSingle();

  if (error) throw new Error(error.message || 'Failed to look up message');
  if (!message) return; // not one of ours (e.g. sent from the WhatsApp app)

  const isFailure = status === 'failed';
  const current = STATUS_RANK[message.status] ?? -1;
  const incoming = STATUS_RANK[status];
  if (!isFailure && (incoming === undefined || incoming <= current)) return;
  if (message.status === 'failed') return;

  const statusAt = timestamp ? new Date(Number(timestamp) * 1000).toISOString() : new Date().toISOString();
  const patch = { status, status_at: statusAt };
  if (isFailure) {
    const first = Array.isArray(errors) ? errors[0] : null;
    patch.error = first ? `${first.code || ''} ${first.title || first.message || ''}`.trim() : 'Delivery failed';
  }
  await updateMessage(message.id, patch);
};

/**
 * Where to send a message in one of the brand's conversations: the same way
 * the customer's latest message came in. Throws with `notFound` if the
 * conversation isn't the brand's.
 */
const loadChannel = async (tenant, conversationId) => {
  const { data: conversation, error } = await supabase
    .from('chatbot_conversations')
    .select('*')
    .eq('id', conversationId)
    .eq('user_uuid', tenant)
    .maybeSingle();
  if (error && error.code !== '22P02') throw new Error(error.message || 'Failed to load conversation');
  if (!conversation) {
    const notFound = new Error('Conversation not found');
    notFound.notFound = true;
    throw notFound;
  }

  const provider = conversation.provider || 'baileys';
  let account = null;
  if (provider === 'cloud_api') {
    account = await whatsappAccountService.getAccountForTenant(tenant);
    if (!account || account.status !== 'active') {
      throw new Error('No WhatsApp Business number is connected, so this reply cannot be sent');
    }
  }
  const replyTo = conversation.reply_to ||
    (provider === 'cloud_api' ? conversation.contact_phone : `${conversation.contact_phone}@s.whatsapp.net`);

  return { tenant, provider, account, conversationId: conversation.id, replyTo };
};

/**
 * Send a reply typed by a person in the Inbox. Throws the transport's error
 * (e.g. isWindowClosed) if WhatsApp refuses it.
 */
const sendAgentReply = async ({ tenant, conversationId, text, agent }) => {
  const channel = await loadChannel(tenant, conversationId);
  const rows = await sendText({
    ...channel,
    text,
    intent: 'agent_reply',
    sender: `agent:${agent}`
  });

  await supabase.from('chatbot_conversations').update({ last_message_at: new Date().toISOString() }).eq('id', channel.conversationId);
  await ticketService.recordAgentReply(channel.conversationId);
  return rows;
};

const STATUS_MESSAGES = {
  confirmed: 'is confirmed.',
  processing: 'is being prepared.',
  completed: 'is complete. Thank you for ordering with us!',
  cancelled: 'has been cancelled. Reply here if you have a question about it.'
};

/**
 * Tell the customer their order moved on, if the brand switched that on.
 * Never throws: the order is already updated. Returns { sent, reason }, or
 * null when there was nothing to send.
 */
const notifyOrderStatus = async (tenant, order) => {
  const message = STATUS_MESSAGES[order.status];
  if (!message || !order.conversation_id) return null;
  try {
    if (!(await botSettings.getSettings(tenant)).notify_status) return null;
    const channel = await loadChannel(tenant, order.conversation_id);
    await sendText({ ...channel, text: `Your order *${botService.orderNumber(order)}* ${message}`, intent: 'order_update' });
    return { sent: true };
  } catch (error) {
    return {
      sent: false,
      reason: error.isWindowClosed
        ? 'They last wrote more than 24 hours ago, so WhatsApp blocks normal messages to them'
        : error.message
    };
  }
};

module.exports = {
  handleInbound,
  sendAgentReply,
  notifyOrderStatus,
  handleStatus,
  sendText,
  splitText,
  UNSUPPORTED_REPLY
};
