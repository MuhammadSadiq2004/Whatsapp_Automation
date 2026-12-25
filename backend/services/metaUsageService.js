const supabase = require('../config/supabase');

/**
 * How many of Meta's free messages a shop's number has used this month.
 *
 * Meta gives each number 1,000 free delivered messages a month for answers and
 * order updates, then charges for each. Campaigns are charged from the first one
 * and are kept in their own table, so they aren't in here.
 *
 * This is our own count. Meta's can differ a little: its month follows the time
 * zone of the shop's Meta account, and chats that start from an ad are free.
 */

const FREE_MESSAGES = 1000;
const PAKISTAN_MS = 5 * 3600 * 1000; // UTC+5 all year

const monthStart = (now = new Date()) => {
  const local = new Date(now.getTime() + PAKISTAN_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - PAKISTAN_MS);
};

const getMetaUsage = async (tenant) => {
  const { count, error } = await supabase
    .from('chatbot_messages')
    .select('id', { count: 'exact', head: true })
    .eq('user_uuid', tenant)
    .eq('direction', 'outgoing')
    .eq('provider', 'cloud_api')
    .in('status', ['delivered', 'read'])
    .gte('created_at', monthStart().toISOString());
  if (error) throw new Error(`Failed to count WhatsApp messages: ${error.message}`);
  return { used: count || 0, free: FREE_MESSAGES };
};

module.exports = { getMetaUsage, monthStart };
