// tickets, escalation, bot pause, Inbox replies.
const { finish } = require('./isolate');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3996;
const BASE = `http://127.0.0.1:${PORT}`;
const APP_SECRET = 'phase3-app-secret';
const GOOD_TOKEN = 'EAAG-phase3-token-0123456789abcdef';
const PHONE_ID_A = '5550003333';
const LAPSED = '923000000024'; // Meta refuses messages to this customer (24h window closed)

// ---------------- fake Graph API ----------------
const sent = [];
let outCounter = 0;
const graph = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const json = body ? JSON.parse(body) : null;
    const send = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.headers.authorization !== `Bearer ${GOOD_TOKEN}`) return send(401, { error: { message: 'bad token', code: 190 } });
    if (req.method === 'GET') return send(200, { display_phone_number: '+1 555-0333', verified_name: 'Brand A' });
    if (json.status === 'read') return send(200, { success: true });
    if (json.to === LAPSED) return send(400, { error: { message: 'Re-engagement message', code: 131047 } });
    sent.push({ to: json.to, text: json.text.body });
    return send(200, { messages: [{ id: `wamid.P3OUT${++outCounter}` }] });
  });
});

// ---------------- fake Gemini: scripted by message text ----------------
const geminiCalls = [];
const complaint = (category, severity, needs_human = false, summary = 'summary', reason = null) =>
  ({ category, severity, needs_human, summary, reason });
const SCRIPT = {
  'my order is a day late': { intent: 'complaint', sentiment: 'negative', reply: 'Sorry! Orders to Lahore take 2 days, it should arrive today.', complaint: complaint('delivery', 'low', false, 'Order one day late') },
  'ok thanks': { intent: 'other', sentiment: 'positive', reply: "You're welcome!" },
  'the cream gave me a rash, I want my money back': { intent: 'complaint', sentiment: 'negative', reply: "I'm really sorry to hear that.", complaint: complaint('payment_refund', 'medium', false, 'Rash from cream; wants refund') },
  'hello??': { intent: 'other', sentiment: 'negative', reply: 'should not be sent' },
  'thanks, all good now': { intent: 'other', sentiment: 'positive', reply: 'Glad to help! 😊' },
  'can I talk to a real person please': { intent: 'other', sentiment: 'neutral', reply: 'I can help you!' },
  'this is bad': { intent: 'other', sentiment: 'negative', reply: 'Sorry about that.' },
  'still bad': { intent: 'other', sentiment: 'negative', reply: 'Sorry again.' },
  'really bad': { intent: 'other', sentiment: 'negative', reply: 'So sorry.' },
  'the packaging smelled weird': { intent: 'complaint', sentiment: 'negative', reply: "Sorry, I'll note that.", complaint: complaint('product_quality', 'low', false, 'Packaging smell') },
  'also the box was crushed': { intent: 'complaint', sentiment: 'negative', reply: 'Sorry about the box.', complaint: complaint('delivery', 'medium', false, 'Box crushed') },
  'where is my stuff': { intent: 'complaint', sentiment: 'negative', reply: 'Let me check.', complaint: complaint('delivery', 'low', false, 'Asks where order is') },
  'baileys complaint': { intent: 'complaint', sentiment: 'negative', reply: 'Sorry!', complaint: complaint('service', 'high', false, 'Rude staff') },
};
const fakeGemini = {
  generateStructured: async ({ prompt }) => {
    const msg = (prompt.match(/<customer_message>\n([\s\S]*?)\n<\/customer_message>/) || [])[1] || '';
    geminiCalls.push(msg);
    return SCRIPT[msg] || { intent: 'other', sentiment: 'neutral', reply: `(reply to: ${msg})` };
  },
};
// The brand's documents only cover delivery times and returns
const fakeRag = {
  retrieveContext: async (query) => {
    const hit = /late|money back|smell|crushed|bad|thanks|baileys/i.test(query);
    return { context: hit ? '[Context 1]\nDelivery takes 2 days. Refunds within 7 days.' : '', chunks: [], found: hit };
  },
};

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await new Promise((r) => graph.listen(0, '127.0.0.1', r));
  Object.assign(process.env, {
    PORT: String(PORT),
    JWT_SECRET: 'jwt-phase3-secret-'.padEnd(48, 'z'),
    SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused',
    WHATSAPP_APP_SECRET: APP_SECRET, WHATSAPP_VERIFY_TOKEN: 'v',
    TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    WHATSAPP_GRAPH_BASE_URL: `http://127.0.0.1:${graph.address().port}`,
  });
  const fake = createFakeSupabase(['001_initial_schema.sql', '002_whatsapp_cloud_api.sql', '003_structured_bot.sql', '004_tickets.sql', '005_campaigns.sql', '006_webhooks.sql']
    .map((f) => path.join(backend, 'migrations', f)));
  await fake.ready;
  const stub = (rel, exportsObj) => {
    const file = require.resolve(path.join(backend, rel));
    const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exportsObj;
    require.cache[file] = m;
  };
  stub('config/supabase.js', fake.client);
  stub('services/geminiService.js', fakeGemini);
  stub('services/ragService.js', fakeRag);

  require(path.join(backend, 'server.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await sleep(100); } }

  const jwt = require('jsonwebtoken');
  const tokenFor = (email) => jwt.sign({ sub: '1', email, role: 'owner' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
  const A = 'brand-a@example.com', B = 'brand-b@example.com';
  const q = async (sql, params = []) => (await fake.db.query(sql, params)).rows;
  const api = async (method, url, { token = tokenFor(A), body } = {}) => {
    const headers = { Authorization: `Bearer ${token}` };
    if (body) headers['Content-Type'] = 'application/json';
    const res = await fetch(BASE + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    let json = null; try { json = await res.json(); } catch {}
    return { status: res.status, json };
  };
  let msgCounter = 0;
  const say = async (from, text, { expectReply = true } = {}) => {
    const before = sent.length;
    const payload = { object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
      metadata: { phone_number_id: PHONE_ID_A }, contacts: [{ wa_id: from, profile: { name: `Customer ${from.slice(-3)}` } }],
      messages: [{ from, id: `wamid.P3IN${++msgCounter}`, type: 'text', text: { body: text } }] } }] }] };
    const raw = JSON.stringify(payload);
    const sig = 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(raw).digest('hex');
    await fetch(`${BASE}/api/webhook/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig }, body: raw });
    if (expectReply) for (let i = 0; i < 100 && sent.length === before; i++) await sleep(50);
    await sleep(expectReply ? 150 : 600);
    return sent.slice(before).map((s) => s.text).join('\n---\n');
  };
  const conv = async (phone) => (await q(`SELECT * FROM chatbot_conversations WHERE contact_phone=$1`, [phone]))[0];
  const ticketsOf = async (phone) => q(`SELECT * FROM tickets WHERE contact_phone=$1 ORDER BY created_at`, [phone]);

  try {
    let r = await api('PUT', `/api/whatsapp/${A}/cloud`, { body: { phone_number_id: PHONE_ID_A, access_token: GOOD_TOKEN } });
    check('brand A number connected', r.status === 200, r.json);

    // ---------- bot-handled complaint, closed by the customer's thanks ----------
    const C1 = '923001110001';
    let reply = await say(C1, 'my order is a day late');
    let t = await ticketsOf(C1);
    check('minor complaint: ticket opened (delivery, low), bot answers, no person needed',
      t.length === 1 && t[0].category === 'delivery' && t[0].severity === 'low' && t[0].status === 'open' && !t[0].needs_human &&
      /arrive today/.test(reply) && !(await conv(C1)).bot_paused, { t, reply });
    reply = await say(C1, 'ok thanks');
    t = await ticketsOf(C1);
    check('customer says thanks -> ticket resolved by the bot', t[0].status === 'resolved' && t[0].resolved_by === 'bot' && /welcome/.test(reply), t[0]);

    // ---------- refund -> handed to a person ----------
    const C2 = '923001110002';
    reply = await say(C2, 'the cream gave me a rash, I want my money back');
    t = await ticketsOf(C2);
    let c2 = await conv(C2);
    check('refund complaint: ticket needs a person, reason recorded, bot paused',
      t.length === 1 && t[0].category === 'payment_refund' && t[0].needs_human && t[0].escalation_reason === 'Refund or payment issue' &&
      t[0].escalated_at && c2.bot_paused && c2.paused_reason === 'Refund or payment issue', { t, c2 });
    check('customer gets the apology and is told a person will reply', /really sorry/.test(reply) && /A person will reply/.test(reply), reply);

    const callsBefore = geminiCalls.length;
    reply = await say(C2, 'hello??', { expectReply: false });
    check('while paused: no bot reply and no AI call, message still stored',
      reply === '' && geminiCalls.length === callsBefore && (await q(`SELECT 1 FROM chatbot_messages WHERE body='hello??'`)).length === 1, reply);

    // ---------- Inbox ----------
    r = await api('GET', `/api/inbox/${A}?filter=needs_human`);
    check('Inbox "needs a person" lists only that conversation, with its ticket',
      r.status === 200 && r.json.data.length === 1 && r.json.data[0].contact_phone === C2 && r.json.data[0].ticket.category === 'payment_refund' &&
      r.json.data[0].last_message.body === 'hello??', r.json);
    check('Inbox counts', r.json.counts.needs_human === 1 && r.json.counts.complaints === 1 && r.json.counts.all === 2, r.json.counts);
    r = await api('GET', `/api/inbox/${A}?filter=all`);
    check('"All chats" lists both conversations', r.json.data.length === 2);

    r = await api('GET', `/api/inbox/${A}/conversations/${c2.id}`);
    check('conversation view: messages in order with intent/sentiment, plus tickets',
      r.status === 200 && r.json.data.messages[0].body.startsWith('the cream') && r.json.data.messages[0].sentiment === 'negative' &&
      r.json.data.messages.at(-1).body === 'hello??' && r.json.data.tickets.length === 1, r.json);

    // ---------- staff reply ----------
    r = await api('POST', `/api/inbox/${A}/conversations/${c2.id}/reply`, { body: { text: 'Hi, I am Sara from Brand A. We will refund you today.' } });
    const agentMsg = (await q(`SELECT * FROM chatbot_messages WHERE body LIKE 'Hi, I am Sara%'`))[0];
    t = await ticketsOf(C2);
    check('staff reply is sent on WhatsApp and stored as from that staff member',
      r.status === 200 && sent.at(-1).to === C2 && sent.at(-1).text.startsWith('Hi, I am Sara') &&
      agentMsg.sender === `agent:${A}` && agentMsg.status === 'sent' && agentMsg.external_id, { r: r.json, agentMsg });
    check('ticket moves to in progress with a first-response time', t[0].status === 'in_progress' && t[0].first_response_at, t[0]);
    check('bot stays paused after a staff reply', (await conv(C2)).bot_paused);

    r = await api('POST', `/api/inbox/${A}/conversations/${c2.id}/reply`, { body: { text: '   ' } });
    check('empty reply refused', r.status === 400);

    // ---------- other brands can't see or touch it ----------
    r = await api('GET', `/api/inbox/${A}`, { token: tokenFor(B) });
    check("brand B can't open brand A's Inbox", r.status === 403);
    r = await api('POST', `/api/inbox/${B}/conversations/${c2.id}/reply`, { token: tokenFor(B), body: { text: 'hijack' } });
    check("brand B can't reply in brand A's conversation", r.status === 404 && !sent.some((s) => s.text === 'hijack'), r);
    r = await api('POST', `/api/inbox/${B}/tickets/${t[0].id}/resolve`, { token: tokenFor(B), body: {} });
    check("brand B can't resolve brand A's ticket", r.status === 404 && (await ticketsOf(C2))[0].status === 'in_progress');
    r = await api('GET', `/api/inbox/${A}/conversations/not-a-uuid`);
    check('bad conversation id -> 404', r.status === 404, r);
    r = await fetch(`${BASE}/api/inbox/${A}`);
    check('Inbox needs login', r.status === 401);

    // ---------- resolve -> bot back on ----------
    r = await api('POST', `/api/inbox/${A}/tickets/${t[0].id}/resolve`, { body: { note: 'Refunded Rs. 1200' } });
    t = await ticketsOf(C2);
    check('staff resolve: resolved by agent with note; bot turned back on',
      r.status === 200 && t[0].status === 'resolved' && t[0].resolved_by === 'agent' && t[0].resolution_note === 'Refunded Rs. 1200' &&
      !(await conv(C2)).bot_paused, t[0]);
    reply = await say(C2, 'thanks, all good now');
    check('bot answers again after the ticket is resolved', /Glad to help/.test(reply), reply);

    // ---------- asking for a person (AI missed it; the code rule catches it) ----------
    const C3 = '923001110003';
    reply = await say(C3, 'can I talk to a real person please');
    t = await ticketsOf(C3);
    check('asking for a person: ticket "Asked for a person", bot paused, only the handoff message sent',
      t.length === 1 && t[0].category === 'human_request' && t[0].needs_human && (await conv(C3)).bot_paused &&
      /A person will reply/.test(reply) && !/I can help you/.test(reply), { t, reply });

    // ---------- three unhappy messages in a row ----------
    const C4 = '923001110004';
    await say(C4, 'this is bad');
    await say(C4, 'still bad');
    check('two unhappy messages: no handoff yet', !(await conv(C4)).bot_paused);
    reply = await say(C4, 'really bad');
    t = await ticketsOf(C4);
    check('third unhappy message in a row hands the chat to a person',
      (await conv(C4)).bot_paused && t[0].escalation_reason === '3 unhappy messages in a row' && /A person will reply/.test(reply), { t, reply });

    // ---------- complaint the documents don't cover ----------
    const C5 = '923001110005';
    await say(C5, 'where is my stuff');
    t = await ticketsOf(C5);
    check("complaint the brand's documents don't cover -> person needed", t[0].needs_human && /no information/.test(t[0].escalation_reason), t[0]);

    // ---------- second complaint in the same chat joins the open ticket ----------
    const C6 = '923001110006';
    await say(C6, 'the packaging smelled weird');
    await say(C6, 'also the box was crushed');
    t = await ticketsOf(C6);
    check('second complaint joins the open ticket and raises its severity',
      t.length === 1 && t[0].severity === 'medium' && t[0].category === 'product_quality' && !t[0].needs_human, t);

    // ---------- manual take-over and hand-back ----------
    const c6 = await conv(C6);
    r = await api('POST', `/api/inbox/${A}/conversations/${c6.id}/bot`, { body: { paused: true } });
    check('staff take over a chat: bot paused with their name', r.status === 200 && (await conv(C6)).paused_reason === `Taken over by ${A}`);
    reply = await say(C6, 'anyone there?', { expectReply: false });
    check('taken-over chat: bot silent', reply === '');
    r = await api('POST', `/api/inbox/${A}/conversations/${c6.id}/bot`, { body: { paused: 'yes' } });
    check('bad pause value refused', r.status === 400);
    await api('POST', `/api/inbox/${A}/conversations/${c6.id}/bot`, { body: { paused: false } });
    reply = await say(C6, 'hi again');
    check('handed back: bot answers again', /reply to: hi again/.test(reply), reply);

    // ---------- 24-hour window closed ----------
    await say(LAPSED, 'hello', { expectReply: false });
    const lapsed = await conv(LAPSED);
    r = await api('POST', `/api/inbox/${A}/conversations/${lapsed.id}/reply`, { body: { text: 'Following up on your order' } });
    const failedMsg = (await q(`SELECT * FROM chatbot_messages WHERE body='Following up on your order'`))[0];
    check('reply outside the 24-hour window: clear 409 message, stored as failed',
      r.status === 409 && /24 hours/.test(r.json.message) && failedMsg.status === 'failed' && /24-hour/.test(failedMsg.error), { r: r.json, failedMsg });

    // ---------- QR (Baileys) conversation ----------
    const whatsappService = require(path.join(backend, 'services', 'whatsappService.js'));
    const baileysSent = [];
    whatsappService.sendMessage = async (tenant, to, text) => { baileysSent.push({ tenant, to, text }); return { externalId: `BL${baileysSent.length}` }; };
    const messagingService = require(path.join(backend, 'services', 'messagingService.js'));
    await messagingService.handleInbound({ tenant: B, provider: 'baileys', contactPhone: '923007770000', contactName: 'Zara',
      replyTo: '923007770000@lid', body: 'baileys complaint', externalId: 'BLIN1' });
    const bConv = await conv('923007770000');
    check('QR connection: high-severity complaint hands over to a person', bConv.bot_paused && bConv.provider === 'baileys' && /A person will reply/.test(baileysSent[0].text), { bConv, baileysSent });
    r = await api('POST', `/api/inbox/${B}/conversations/${bConv.id}/reply`, { token: tokenFor(B), body: { text: 'Sorry Zara, calling you now' } });
    check('staff reply on a QR conversation goes to the address the customer wrote from',
      r.status === 200 && baileysSent.at(-1).to === '923007770000@lid' && baileysSent.at(-1).tenant === B, baileysSent.at(-1));

    // ---------- tickets API ----------
    r = await api('GET', `/api/tickets/${A}?status=unresolved&needs_human=true`);
    check('tickets API filters unresolved tickets needing a person', r.status === 200 && r.json.data.length === 3 && r.json.data.every((x) => x.needs_human && x.status !== 'resolved'), r.json);

    // ---------- auto-resolve stale bot-handled complaints ----------
    const ticketService = require(path.join(backend, 'services', 'ticketService.js'));
    await fake.db.query(`UPDATE chatbot_conversations SET last_inbound_at = now() - interval '2 days' WHERE contact_phone=$1`, [C6]);
    const closed = await ticketService.autoResolveStale();
    t = await ticketsOf(C6);
    check('bot-handled complaint with no reply for 24h is closed automatically; ones needing a person are left',
      closed === 1 && t[0].status === 'resolved' && t[0].resolved_by === 'bot' && (await ticketsOf(C3))[0].status === 'open', { closed, t });

    // ---------- pattern checks ----------
    check('human-request pattern', ['I want to speak to a human', 'connect me to customer service', 'kisi se baat karni hai', 'get me a manager'].every((s) => ticketService.HUMAN_REQUEST_PATTERN.test(s)) &&
      !['humanity', 'my agenda', 'personal'].some((s) => ticketService.HUMAN_REQUEST_PATTERN.test(s)));
  } catch (e) {
    console.error(e);
    failures++;
  }

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})();
