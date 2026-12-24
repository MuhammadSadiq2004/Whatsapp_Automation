const supabase = require('../config/supabase');
const ticketService = require('./ticketService');
const { fetchAll } = require('./dbUtil');

/**
 * Support analytics for one brand: complaint counts, resolution, the queue of
 * chats waiting for a person, common issues, customer mood and a daily trend.
 *
 * Dates are the brand's local calendar days. The browser sends its UTC offset
 * (JavaScript's getTimezoneOffset(): minutes, positive west of UTC, so
 * Pakistan is -300) so "today" means the same day on the server.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DAYS = 366;
const DEFAULT_DAYS = 30;
const ROW_LIMIT = 20000;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const badRequest = (message) => Object.assign(new Error(message), { badRequest: true });

/** Local calendar day "YYYY-MM-DD" of an instant. */
const localDay = (iso, tzOffset) => new Date(new Date(iso).getTime() - tzOffset * 60000).toISOString().slice(0, 10);

/** UTC instant at which a local day starts. */
const dayStart = (day, tzOffset) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) + tzOffset * 60000);
};

const addDays = (day, n) => new Date(Date.UTC(...day.split('-').map((v, i) => Number(v) - (i === 1 ? 1 : 0))) + n * DAY_MS).toISOString().slice(0, 10);

/**
 * Validate the query and turn it into a UTC range.
 * from/to are inclusive local days; default is the last 30 days.
 */
const parseRange = ({ from, to, tz_offset: tzRaw } = {}) => {
  const tzOffset = tzRaw === undefined || tzRaw === '' ? 0 : Number(tzRaw);
  if (!Number.isInteger(tzOffset) || Math.abs(tzOffset) > 14 * 60) throw badRequest('tz_offset must be minutes between -840 and 840');

  const today = localDay(new Date().toISOString(), tzOffset);
  const toDay = to || today;
  const fromDay = from || addDays(toDay, -(DEFAULT_DAYS - 1));
  for (const [name, value] of [['from', fromDay], ['to', toDay]]) {
    if (!DATE_RE.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) throw badRequest(`${name} must be a date like 2026-12-01`);
  }
  if (fromDay > toDay) throw badRequest('from must be on or before to');
  const days = Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / DAY_MS) + 1;
  if (days > MAX_DAYS) throw badRequest(`The range can be at most ${MAX_DAYS} days`);

  return {
    fromDay,
    toDay,
    days,
    tzOffset,
    start: dayStart(fromDay, tzOffset).toISOString(),
    end: dayStart(addDays(toDay, 1), tzOffset).toISOString() // exclusive
  };
};

const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const minutesBetween = (a, b) => (new Date(b).getTime() - new Date(a).getTime()) / 60000;
const round1 = (n) => (n === null ? null : Math.round(n * 10) / 10);

const select = async (query, what) => {
  const { data, error } = await query;
  if (error) throw new Error(error.message || `Failed to load ${what}`);
  return data || [];
};

/** Most frequent summaries of a category (case and punctuation ignored), most recent wording kept. */
const topSummaries = (tickets, n = 3) => {
  const groups = new Map();
  for (const t of tickets) {
    const key = String(t.summary || '').toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, '').replace(/\s+/g, ' ').trim();
    if (!key) continue;
    const group = groups.get(key) || { summary: t.summary, count: 0, last: t.created_at };
    group.count++;
    if (t.created_at >= group.last) {
      group.last = t.created_at;
      group.summary = t.summary;
    }
    groups.set(key, group);
  }
  return [...groups.values()]
    .sort((a, b) => b.count - a.count || (a.last < b.last ? 1 : -1))
    .slice(0, n)
    .map(({ summary, count }) => ({ summary, count }));
};

const getSupportAnalytics = async (tenant, query = {}) => {
  const range = parseRange(query);

  const [created, resolvedInRange, queueTickets, messages] = await Promise.all([
    fetchAll(() => supabase.from('tickets').select('*').eq('user_uuid', tenant)
      .gte('created_at', range.start).lt('created_at', range.end).order('id', { ascending: true }), { max: ROW_LIMIT, what: 'tickets' }),
    fetchAll(() => supabase.from('tickets').select('id, resolved_at').eq('user_uuid', tenant)
      .gte('resolved_at', range.start).lt('resolved_at', range.end).order('id', { ascending: true }), { max: ROW_LIMIT, what: 'tickets' }),
    // The queue is "right now", whatever the date range
    ticketService.listTickets(tenant, { status: 'unresolved', needsHuman: true }),
    fetchAll(() => supabase.from('chatbot_messages').select('id, conversation_id, sentiment, created_at').eq('user_uuid', tenant)
      .eq('direction', 'incoming').gte('created_at', range.start).lt('created_at', range.end).order('id', { ascending: true }),
    { max: ROW_LIMIT, what: 'messages' })
  ]);

  // ---- tiles ----
  const resolved = created.filter((t) => t.status === 'resolved');
  const escalated = created.filter((t) => t.needs_human);
  const resolutionMinutes = resolved.filter((t) => t.resolved_at).map((t) => minutesBetween(t.created_at, t.resolved_at));
  const firstResponseMinutes = escalated
    .filter((t) => t.first_response_at)
    .map((t) => minutesBetween(t.escalated_at || t.created_at, t.first_response_at));

  const tiles = {
    total_tickets: created.length,
    complaints: created.filter((t) => t.category !== 'human_request').length,
    requests_for_person: created.filter((t) => t.category === 'human_request').length,
    resolved: resolved.length,
    resolved_by_bot: resolved.filter((t) => t.resolved_by === 'bot').length,
    resolved_by_agent: resolved.filter((t) => t.resolved_by === 'agent').length,
    still_open: created.length - resolved.length,
    resolution_rate: created.length ? round1((resolved.length / created.length) * 100) : null,
    escalated: escalated.length,
    escalation_rate: created.length ? round1((escalated.length / created.length) * 100) : null,
    waiting_for_person_now: queueTickets.length,
    median_resolution_minutes: round1(median(resolutionMinutes)),
    median_first_response_minutes: round1(median(firstResponseMinutes))
  };

  // ---- queue: oldest wait first ----
  const now = Date.now();
  const queue = queueTickets
    .map((t) => {
      const waitingSince = t.escalated_at || t.created_at;
      return {
        ticket_id: t.id,
        conversation_id: t.conversation_id,
        contact_phone: t.contact_phone,
        contact_name: t.contact_name,
        category: t.category,
        severity: t.severity,
        summary: t.summary,
        escalation_reason: t.escalation_reason,
        status: t.status,
        waiting_since: waitingSince,
        wait_minutes: Math.max(0, Math.round((now - new Date(waitingSince).getTime()) / 60000)),
        replied: Boolean(t.first_response_at)
      };
    })
    .sort((a, b) => b.wait_minutes - a.wait_minutes);

  // ---- common issues ----
  const byCategory = new Map();
  for (const t of created) {
    if (!byCategory.has(t.category)) byCategory.set(t.category, []);
    byCategory.get(t.category).push(t);
  }
  const commonIssues = [...byCategory.entries()]
    .map(([category, list]) => ({
      category,
      count: list.length,
      share: round1((list.length / created.length) * 100),
      open: list.filter((t) => t.status !== 'resolved').length,
      needs_human: list.filter((t) => t.needs_human).length,
      top_summaries: topSummaries(list)
    }))
    .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category));

  // ---- customer mood ----
  const mood = { positive: 0, neutral: 0, negative: 0, unknown: 0 };
  for (const m of messages) mood[mood[m.sentiment] !== undefined ? m.sentiment : 'unknown']++;
  const activity = {
    customer_messages: messages.length,
    conversations: new Set(messages.map((m) => m.conversation_id)).size,
    mood
  };

  // ---- trend: every local day in the range ----
  const trendMap = new Map();
  for (let i = 0; i < range.days; i++) trendMap.set(addDays(range.fromDay, i), { opened: 0, resolved: 0 });
  for (const t of created) {
    const day = trendMap.get(localDay(t.created_at, range.tzOffset));
    if (day) day.opened++;
  }
  for (const t of resolvedInRange) {
    const day = trendMap.get(localDay(t.resolved_at, range.tzOffset));
    if (day) day.resolved++;
  }
  const trend = [...trendMap.entries()].map(([date, counts]) => ({ date, ...counts }));

  return {
    range: { from: range.fromDay, to: range.toDay, days: range.days, tz_offset: range.tzOffset },
    tiles,
    queue,
    common_issues: commonIssues,
    activity,
    trend,
    truncated: created.length >= ROW_LIMIT || messages.length >= ROW_LIMIT,
    generated_at: new Date().toISOString()
  };
};

module.exports = { getSupportAnalytics, parseRange, median, topSummaries, localDay };
