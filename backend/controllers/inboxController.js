const supabase = require('../config/supabase');
const ticketService = require('../services/ticketService');
const messagingService = require('../services/messagingService');
const { fetchAll } = require('../services/dbUtil');

/**
 * Inbox: staff view of customer conversations, complaint tickets and
 * conversations waiting for a person. All routes run behind requireAuth and
 * requireOwnTenant, so req.tenant is the brand.
 */

const MAX_REPLY_LENGTH = 4096 * 3;

const serverError = (res, what, error) => {
  console.error(`Error ${what}:`, error);
  res.status(500).json({ success: false, message: `Failed to ${what}` });
};

/**
 * GET /api/inbox/:user_uuid?filter=needs_human|complaints|all
 */
const listConversations = async (req, res) => {
  try {
    const filter = ['needs_human', 'complaints', 'all'].includes(req.query.filter) ? req.query.filter : 'all';

    const mine = () => supabase.from('chatbot_conversations').select('*').eq('user_uuid', req.tenant);
    const [{ data: latest, error: convError }, { data: paused, error: pausedError }, openTickets, recent] = await Promise.all([
      mine().order('last_message_at', { ascending: false }).limit(200),
      mine().eq('bot_paused', true).order('last_message_at', { ascending: false }).limit(200),
      ticketService.listTickets(req.tenant, { status: 'unresolved' }),
      fetchAll(() => supabase.from('chatbot_messages').select('conversation_id, body, direction, sender, created_at')
        .eq('user_uuid', req.tenant).order('created_at', { ascending: false }), { max: 2000, what: 'messages' })
    ]);
    if (convError || pausedError) throw new Error((convError || pausedError).message);

    // Whoever waits for a person or has an open complaint is listed, however long ago they wrote
    const byId = new Map([...latest, ...paused].map((c) => [c.id, c]));
    const missing = [...new Set(openTickets.map((t) => t.conversation_id))].filter((id) => !byId.has(id)).slice(0, 200);
    if (missing.length) {
      const { data, error } = await mine().in('id', missing);
      if (error) throw new Error(error.message);
      for (const c of data) byId.set(c.id, c);
    }
    const conversations = [...byId.values()].sort((a, b) => new Date(b.last_message_at || 0) - new Date(a.last_message_at || 0));

    const ticketByConversation = new Map(openTickets.map((t) => [t.conversation_id, t]));
    const lastMessage = new Map();
    for (const m of recent || []) if (!lastMessage.has(m.conversation_id)) lastMessage.set(m.conversation_id, m);

    const items = conversations.map((c) => {
      const ticket = ticketByConversation.get(c.id) || null;
      return {
        id: c.id,
        contact_phone: c.contact_phone,
        contact_name: c.contact_name,
        provider: c.provider,
        bot_paused: c.bot_paused,
        paused_reason: c.paused_reason,
        last_message_at: c.last_message_at,
        last_inbound_at: c.last_inbound_at,
        last_message: lastMessage.get(c.id) || null,
        ticket,
        needs_human: Boolean(c.bot_paused || ticket?.needs_human)
      };
    });

    const counts = {
      all: items.length,
      needs_human: items.filter((i) => i.needs_human).length,
      complaints: items.filter((i) => i.ticket).length
    };
    const shown = filter === 'needs_human' ? items.filter((i) => i.needs_human)
      : filter === 'complaints' ? items.filter((i) => i.ticket)
      : items;

    // Conversations waiting for a person first, oldest wait first
    if (filter === 'needs_human') {
      shown.sort((a, b) => new Date(a.ticket?.escalated_at || a.last_inbound_at || 0) - new Date(b.ticket?.escalated_at || b.last_inbound_at || 0));
    }

    res.status(200).json({ success: true, counts, data: shown });
  } catch (error) {
    serverError(res, 'load conversations', error);
  }
};

const loadConversation = async (tenant, id) => {
  const { data, error } = await supabase
    .from('chatbot_conversations')
    .select('*')
    .eq('id', id)
    .eq('user_uuid', tenant)
    .maybeSingle();
  if (error && error.code !== '22P02') throw new Error(error.message);
  return data || null;
};

/**
 * GET /api/inbox/:user_uuid/conversations/:conversation_id
 */
const getConversation = async (req, res) => {
  try {
    const conversation = await loadConversation(req.tenant, req.params.conversation_id);
    if (!conversation) return res.status(404).json({ success: false, message: 'Conversation not found' });

    const [{ data: messages, error: msgError }, { data: tickets, error: tError }] = await Promise.all([
      supabase.from('chatbot_messages')
        .select('id, direction, sender, body, message_type, intent, sentiment, status, error, provider, created_at')
        .eq('conversation_id', conversation.id).order('created_at', { ascending: false }).limit(200),
      supabase.from('tickets').select('*').eq('conversation_id', conversation.id).order('created_at', { ascending: false })
    ]);
    if (msgError) throw new Error(msgError.message);
    if (tError) throw new Error(tError.message);

    res.status(200).json({
      success: true,
      data: { conversation, messages: (messages || []).reverse(), tickets: tickets || [] }
    });
  } catch (error) {
    serverError(res, 'load conversation', error);
  }
};

/**
 * POST /api/inbox/:user_uuid/conversations/:conversation_id/reply  { text }
 */
const reply = async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) return res.status(400).json({ success: false, message: 'Reply text is required' });
  if (text.length > MAX_REPLY_LENGTH) return res.status(400).json({ success: false, message: 'Reply is too long' });

  try {
    const rows = await messagingService.sendAgentReply({
      tenant: req.tenant,
      conversationId: req.params.conversation_id,
      text,
      agent: req.user.email
    });
    res.status(200).json({ success: true, data: rows });
  } catch (error) {
    if (error.notFound) return res.status(404).json({ success: false, message: 'Conversation not found' });
    if (error.isWindowClosed) {
      return res.status(409).json({
        success: false,
        message: "WhatsApp only allows replies within 24 hours of the customer's last message. Ask them to message you again, or use a template."
      });
    }
    // The message is stored as failed; tell staff why
    res.status(502).json({ success: false, message: `The reply could not be sent: ${error.message}` });
  }
};

/**
 * POST /api/inbox/:user_uuid/conversations/:conversation_id/bot  { paused: boolean }
 * Staff take over a conversation, or hand it back to the bot.
 */
const setBotPaused = async (req, res) => {
  if (typeof req.body?.paused !== 'boolean') {
    return res.status(400).json({ success: false, message: 'paused must be true or false' });
  }
  try {
    const conversation = await loadConversation(req.tenant, req.params.conversation_id);
    if (!conversation) return res.status(404).json({ success: false, message: 'Conversation not found' });
    await ticketService.setPaused(conversation.id, req.body.paused, req.body.paused ? `Taken over by ${req.user.email}` : null);
    res.status(200).json({ success: true, data: { bot_paused: req.body.paused } });
  } catch (error) {
    serverError(res, 'update conversation', error);
  }
};

/**
 * POST /api/inbox/:user_uuid/tickets/:ticket_id/resolve  { note? }
 */
const resolveTicket = async (req, res) => {
  try {
    const ticket = await ticketService.resolveTicket(req.tenant, req.params.ticket_id, req.body?.note);
    if (!ticket) return res.status(404).json({ success: false, message: 'Ticket not found' });
    res.status(200).json({ success: true, data: ticket });
  } catch (error) {
    serverError(res, 'resolve ticket', error);
  }
};

/**
 * GET /api/tickets/:user_uuid?status=open|in_progress|resolved|unresolved|all&needs_human=true|false
 */
const listTickets = async (req, res) => {
  try {
    const needsHuman = req.query.needs_human === 'true' ? true : req.query.needs_human === 'false' ? false : undefined;
    const tickets = await ticketService.listTickets(req.tenant, { status: req.query.status || 'all', needsHuman });
    res.status(200).json({ success: true, count: tickets.length, data: tickets });
  } catch (error) {
    serverError(res, 'load tickets', error);
  }
};

module.exports = { listConversations, getConversation, reply, setBotPaused, resolveTicket, listTickets };
