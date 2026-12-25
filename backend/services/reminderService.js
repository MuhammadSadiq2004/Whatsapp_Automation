const supabase = require('../config/supabase');
const botService = require('./botService');
const botSettings = require('./botSettingsService');
const messagingService = require('./messagingService');
const ticketService = require('./ticketService');
const billing = require('./billingService');

/**
 * One polite reminder for an order the customer never confirmed, if the brand
 * switched that on. Only while WhatsApp still allows a normal message (24 hours
 * after the customer's last one), and only during the day.
 */

const HOUR = 60 * 60 * 1000;
const QUIET_FOR_MS = 3 * HOUR;      // the customer has said nothing for this long
const WINDOW_MS = 23 * HOUR;        // an hour less than WhatsApp allows, to be safe
const DAY = { from: 9, to: 21 };
const TIME_ZONE = process.env.REMINDER_TIMEZONE || 'Asia/Karachi';

const isDaytime = (now) => {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: TIME_ZONE }).format(now));
  return hour >= DAY.from && hour < DAY.to;
};

const remind = async (conversation, now) => {
  const tenant = conversation.user_uuid;
  const draft = botService.pendingDraft(conversation);
  if (!draft || await ticketService.getOpenTicket(conversation.id)) return false;
  const { data: contact } = await supabase.from('contacts').select('opted_out_at').eq('user_uuid', tenant).eq('phone', conversation.contact_phone).maybeSingle();
  if (contact?.opted_out_at) return false;

  const channel = await messagingService.loadChannel(tenant, conversation.id);
  if (channel.provider === 'baileys' && !require('./whatsappService').getConnectionStatus(tenant)?.isConnected) return false;
  const message = botService.reminderFor(draft, await botSettings.getSettings(tenant), conversation.language);

  // Marked before sending, and only if the order is still waiting, so nobody gets it twice or too late
  let claim = supabase
    .from('chatbot_conversations')
    .update({ order_reminded_at: now.toISOString() })
    .eq('id', conversation.id)
    .eq('state', 'awaiting_confirmation')
    .eq('last_inbound_at', conversation.last_inbound_at);
  claim = conversation.order_reminded_at ? claim.eq('order_reminded_at', conversation.order_reminded_at) : claim.is('order_reminded_at', null);
  const { data: claimed, error } = await claim.select('id');
  if (error) throw new Error(error.message);
  if (!claimed.length) return false;

  if (!await billing.use(tenant)) return false;
  await messagingService.sendText({ ...channel, ...message, intent: 'order_reminder' }).catch(async (failure) => {
    await billing.giveBack(tenant);
    throw failure;
  });
  return true;
};

/** Send the reminders that are due. Returns how many went out. */
const sendDue = async (now = new Date()) => {
  if (!isDaytime(now)) return 0;
  const { data: brands, error } = await supabase.from('bot_settings').select('user_uuid').eq('remind_unconfirmed', true);
  // Also before migration 013: nobody can have switched it on
  if (error || !brands.length) return 0;

  const { data: waiting, error: waitingError } = await supabase
    .from('chatbot_conversations')
    .select('*')
    .in('user_uuid', brands.map((b) => b.user_uuid))
    .eq('state', 'awaiting_confirmation')
    .eq('bot_paused', false)
    .gte('last_inbound_at', new Date(now - WINDOW_MS).toISOString())
    .lte('last_inbound_at', new Date(now - QUIET_FOR_MS).toISOString())
    .order('last_inbound_at', { ascending: true })
    .limit(500);
  if (waitingError) throw new Error(waitingError.message);

  let sent = 0;
  for (const conversation of waiting) {
    // An unconfirmed order lasts a day, so one reminder a day is one per order
    if (conversation.order_reminded_at && now - new Date(conversation.order_reminded_at) < 24 * HOUR) continue;
    try {
      if (await remind(conversation, now)) sent++;
    } catch (failure) {
      console.error(`❌ Reminder not sent for ${conversation.user_uuid}:`, failure.message);
    }
  }
  if (sent) console.log(`⏰ Reminded ${sent} customer(s) about an unconfirmed order`);
  return sent;
};

module.exports = { sendDue };
