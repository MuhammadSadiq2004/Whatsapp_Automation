// support analytics numbers match seeded tickets and messages.
const { finish } = require('./isolate');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3995;
const BASE = `http://127.0.0.1:${PORT}`;

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  Object.assign(process.env, {
    PORT: String(PORT),
    JWT_SECRET: 'jwt-phase4-secret-'.padEnd(48, 'k'),
    SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused',
    WHATSAPP_APP_SECRET: 's', WHATSAPP_VERIFY_TOKEN: 'v',
    TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    FRONTEND_URL: 'http://localhost:3000',
  });
  const fake = createFakeSupabase(['001_initial_schema.sql', '002_whatsapp_cloud_api.sql', '003_structured_bot.sql', '004_tickets.sql', '005_campaigns.sql', '006_webhooks.sql']
    .map((f) => path.join(backend, 'migrations', f)));
  await fake.ready;
  const file = require.resolve(path.join(backend, 'config/supabase.js'));
  const m = new Module(file); m.filename = file; m.loaded = true; m.exports = fake.client; require.cache[file] = m;
  require(path.join(backend, 'server.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await sleep(100); } }

  const jwt = require('jsonwebtoken');
  const tokenFor = (email) => jwt.sign({ sub: '1', email, role: 'owner' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '7d' });
  const A = 'brand-a@example.com', B = 'brand-b@example.com';
  const q = async (sql, params = []) => (await fake.db.query(sql, params)).rows;
  const get = async (url, token = tokenFor(A)) => {
    const res = await fetch(BASE + url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    return { status: res.status, json: await res.json().catch(() => null) };
  };

  let phoneN = 0;
  const newConv = async (tenant, name) => (await q(
    `INSERT INTO chatbot_conversations (user_uuid, contact_phone, contact_name) VALUES ($1,$2,$3) RETURNING id`,
    [tenant, `92300${String(++phoneN).padStart(7, '0')}`, name]))[0];
  const ticket = async (tenant, f) => {
    const c = await newConv(tenant, f.name || null);
    const row = { user_uuid: tenant, conversation_id: c.id, contact_phone: `9230000${phoneN}`, contact_name: f.name || null,
      category: f.category, summary: f.summary, severity: f.severity || 'medium', status: f.status || 'open',
      needs_human: Boolean(f.needs_human), escalation_reason: f.needs_human ? (f.reason || 'Refund or payment issue') : null,
      escalated_at: f.escalated_at || null, first_response_at: f.first_response_at || null,
      resolved_at: f.resolved_at || null, resolved_by: f.resolved_by || null, created_at: f.created_at };
    const cols = Object.keys(row);
    await q(`INSERT INTO tickets (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')})`, Object.values(row));
    return c;
  };
  const msg = async (tenant, convId, direction, sentiment, created_at) => q(
    `INSERT INTO chatbot_messages (conversation_id, user_uuid, sender, direction, body, sentiment, created_at) VALUES ($1,$2,$3,$4,'x',$5,$6)`,
    [convId, tenant, direction === 'incoming' ? 'customer' : 'bot', direction, sentiment, created_at]);

  try {
    // ---------- seed (dates chosen around Pakistan midnight, UTC+5) ----------
    const c1 = await ticket(A, { category: 'delivery', summary: 'Late delivery', status: 'resolved', resolved_by: 'bot',
      created_at: '2026-12-01T10:00:00Z', resolved_at: '2026-12-01T12:00:00Z' });                      // 120 min
    await ticket(A, { category: 'delivery', summary: 'late  delivery!', status: 'resolved', resolved_by: 'agent', needs_human: true,
      created_at: '2026-12-02T20:00:00Z', escalated_at: '2026-12-02T20:00:00Z', first_response_at: '2026-12-02T20:30:00Z',
      resolved_at: '2026-12-03T02:00:00Z' });                                                           // Dec 3 PKT; 360 min; reply 30
    await ticket(A, { name: 'Ayesha', category: 'payment_refund', summary: 'Refund for rash', severity: 'high', needs_human: true,
      created_at: '2026-12-05T09:00:00Z', escalated_at: '2026-12-05T09:00:00Z' });
    await ticket(A, { category: 'human_request', summary: 'can I talk to a person', status: 'in_progress', needs_human: true,
      reason: 'Customer asked to talk to a person', created_at: '2026-12-06T09:00:00Z', escalated_at: '2026-12-06T09:00:00Z',
      first_response_at: '2026-12-06T10:00:00Z' });                                                     // reply 60
    await ticket(A, { category: 'delivery', summary: 'old one', status: 'resolved', resolved_by: 'agent',
      created_at: '2026-11-20T10:00:00Z', resolved_at: '2026-12-04T10:00:00Z' });                      // before range, resolved in it
    await ticket(A, { category: 'product_quality', summary: 'Smelly packaging', severity: 'low',
      created_at: '2026-12-07T18:59:00Z' });                                                            // 23:59 Dec 7 PKT: inside
    await ticket(A, { category: 'pricing', summary: 'too late', created_at: '2026-12-07T19:00:00Z' });  // 00:00 Dec 8 PKT: outside
    await ticket(B, { category: 'delivery', summary: 'brand B', needs_human: true, created_at: '2026-12-03T10:00:00Z',
      escalated_at: '2026-12-03T10:00:00Z' });

    const c2 = await newConv(A, 'Bilal');
    for (const [s, at, conv] of [['negative', '2026-12-02T10:00:00Z', c1], ['negative', '2026-12-02T11:00:00Z', c1], ['negative', '2026-12-03T10:00:00Z', c2],
      ['positive', '2026-12-04T10:00:00Z', c2], ['positive', '2026-12-04T11:00:00Z', c2], ['neutral', '2026-12-05T10:00:00Z', c2], [null, '2026-12-05T11:00:00Z', c2]]) {
      await msg(A, conv.id, 'incoming', s, at);
    }
    await msg(A, c2.id, 'outgoing', null, '2026-12-05T12:00:00Z');   // bot reply: not counted
    await msg(A, c2.id, 'incoming', 'negative', '2026-11-01T10:00:00Z'); // outside range

    // ---------- the numbers ----------
    const r = await get(`/api/analytics/${A}/support?from=2026-12-01&to=2026-12-07&tz_offset=-300`);
    check('analytics endpoint answers', r.status === 200, r.json);
    const d = r.json.data;
    check('range echoed', d.range.from === '2026-12-01' && d.range.to === '2026-12-07' && d.range.days === 7 && d.range.tz_offset === -300, d.range);
    const t = d.tiles;
    check('tickets in range: 5 (4 complaints + 1 request for a person); midnight edge handled, other brand excluded',
      t.total_tickets === 5 && t.complaints === 4 && t.requests_for_person === 1, t);
    check('resolved 2 (1 bot, 1 team), 3 still open, resolution rate 40%',
      t.resolved === 2 && t.resolved_by_bot === 1 && t.resolved_by_agent === 1 && t.still_open === 3 && t.resolution_rate === 40, t);
    check('3 needed a person (60%); 2 waiting right now', t.escalated === 3 && t.escalation_rate === 60 && t.waiting_for_person_now === 2, t);
    check('median time to resolve 240 min; median first staff reply 45 min', t.median_resolution_minutes === 240 && t.median_first_response_minutes === 45, t);

    check('queue: the two waiting chats, longest wait first, with reply flag and link ids',
      d.queue.length === 2 && d.queue[0].category === 'payment_refund' && d.queue[0].contact_name === 'Ayesha' && !d.queue[0].replied &&
      d.queue[1].category === 'human_request' && d.queue[1].replied && d.queue[0].wait_minutes > d.queue[1].wait_minutes && d.queue[0].conversation_id, d.queue);

    const ci = d.common_issues;
    check('common issues: delivery first with 2 (40%), then the rest by name',
      ci.map((i) => `${i.category}:${i.count}`).join(',') === 'delivery:2,human_request:1,payment_refund:1,product_quality:1' && ci[0].share === 40, ci);
    check('similar summaries grouped ("Late delivery" = "late  delivery!"), latest wording shown',
      ci[0].top_summaries.length === 1 && ci[0].top_summaries[0].count === 2 && ci[0].top_summaries[0].summary === 'late  delivery!', ci[0]);
    check('open and needs-person counts per issue', ci.find((i) => i.category === 'payment_refund').open === 1 && ci[0].open === 0 && ci[0].needs_human === 1, ci);

    const trend = Object.fromEntries(d.trend.map((x) => [x.date, `${x.opened}/${x.resolved}`]));
    check('trend: every day present, in Pakistan days; resolved counts include older tickets resolved in range',
      d.trend.length === 7 && JSON.stringify(trend) === JSON.stringify({
        '2026-12-01': '1/1', '2026-12-02': '0/0', '2026-12-03': '1/1', '2026-12-04': '0/1', '2026-12-05': '1/0', '2026-12-06': '1/0', '2026-12-07': '1/0' }), trend);
    check('customer mood: only incoming messages in range',
      d.activity.customer_messages === 7 && d.activity.conversations === 2 &&
      JSON.stringify(d.activity.mood) === JSON.stringify({ positive: 2, neutral: 1, negative: 3, unknown: 1 }), d.activity);

    const utc = (await get(`/api/analytics/${A}/support?from=2026-12-01&to=2026-12-07&tz_offset=0`)).json.data;
    check('same range in UTC moves the near-midnight tickets to other days',
      utc.tiles.total_tickets === 6 && utc.trend.find((x) => x.date === '2026-12-02').opened === 1, utc.tiles);

    // ---------- defaults, validation, access ----------
    const def = await get(`/api/analytics/${A}/support`);
    check('no dates: last 30 days ending today', def.status === 200 && def.json.data.range.days === 30 &&
      def.json.data.range.to === new Date().toISOString().slice(0, 10), def.json.data.range);
    for (const [qs, why] of [['from=2026-13-01&to=2026-12-07', 'impossible month'], ['from=yesterday', 'not a date'],
      ['from=2026-12-07&to=2026-12-01', 'from after to'], ['from=2025-01-01&to=2026-12-07', 'over a year'], ['tz_offset=abc', 'bad offset'],
      ['tz_offset=2000', 'offset too big']]) {
      const bad = await get(`/api/analytics/${A}/support?${qs}`);
      check(`refused (400): ${why}`, bad.status === 400 && bad.json.message, bad);
    }
    check("brand B can't read brand A's analytics", (await get(`/api/analytics/${A}/support`, tokenFor(B))).status === 403);
    check('needs login', (await get(`/api/analytics/${A}/support`, null)).status === 401);
    const empty = await get(`/api/analytics/nobody@example.com/support`, tokenFor('nobody@example.com'));
    check('brand with no data: zeros, empty lists, no division by zero',
      empty.status === 200 && empty.json.data.tiles.total_tickets === 0 && empty.json.data.tiles.resolution_rate === null &&
      empty.json.data.tiles.median_resolution_minutes === null && empty.json.data.common_issues.length === 0 && empty.json.data.trend.length === 30, empty.json);
  } catch (e) {
    console.error(e);
    failures++;
  }

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})();
