// Free trial, plan limits, payments approved by a person, and promo codes: real
// backend + in-memory Postgres, with Gemini, document search and Meta faked.
const { finish } = require('./isolate');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3979;
const BASE = `http://127.0.0.1:${PORT}`;
const APP_SECRET = 'billing-app-secret';
const JPEG = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), Buffer.alloc(40, 1)]);

const sent = [];
let metaFails = null;
const NUMBERS = { 5550001: '+92 300 1112223', 5550002: '+92 300 1112223', 5550003: '+92 300 9998887' };
const graph = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const send = (s, o) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.method === 'GET') return send(200, { display_phone_number: NUMBERS[/\/(\d+)/.exec(req.url.slice(6))?.[1]], verified_name: 'Shop' });
    const json = JSON.parse(body);
    if (json.status === 'read') return send(200, { success: true });
    if (metaFails) return send(400, { error: metaFails });
    sent.push(json);
    return send(200, { messages: [{ id: `wamid.BOUT${sent.length}` }] });
  });
});

let botBreaks = false;
let aiCalls = 0;
const fakeGemini = { generateStructured: async () => {
  aiCalls++;
  if (botBreaks) throw new Error('broken'); // not a quota error: those are tried again first
  return { intent: 'question', sentiment: 'neutral', reply: 'Yes, we do.', language: 'English' };
} };

let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  await new Promise((r) => graph.listen(0, '127.0.0.1', r));
  Object.assign(process.env, {
    PORT: String(PORT), JWT_SECRET: 'jwt-billing-secret-'.padEnd(48, 'q'), SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused',
    WHATSAPP_APP_SECRET: APP_SECRET, WHATSAPP_VERIFY_TOKEN: 'v', TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
    WHATSAPP_GRAPH_BASE_URL: `http://127.0.0.1:${graph.address().port}`, ADMIN_EMAILS: ' Boss@example.com , second@example.com'
  });
  const dir = path.join(backend, 'migrations');
  const files = fs.readdirSync(dir).filter((f) => /^\d{3}_.*\.sql$/.test(f) && !f.startsWith('007')).sort().map((f) => path.join(dir, f));
  const billingSql = files.find((f) => /015_/.test(f));
  const growthSql = files.find((f) => /017_/.test(f));
  const fake = createFakeSupabase(files.filter((f) => f !== billingSql && f !== growthSql));
  await fake.ready;
  const stub = (rel, exportsObj) => {
    const file = require.resolve(path.join(backend, rel));
    const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exportsObj;
    require.cache[file] = m;
  };
  stub('config/supabase.js', fake.client);
  stub('services/geminiService.js', fakeGemini);
  stub('services/ragService.js', { retrieveContext: async () => ({ context: '', found: false }) });
  require(path.join(backend, 'server.js'));
  const billing = require(path.join(backend, 'services/billingService.js'));
  const PLANS = require(path.join(backend, 'config/plans.json'));
  const PRO = PLANS.plans.find((p) => p.id === 'professional'), GROWTH = PLANS.plans.find((p) => p.id === 'growth');
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await sleep(100); } }

  const jwt = require('jsonwebtoken');
  const A = 'shop@example.com', B = 'other@example.com', C = 'third@example.com', BOSS = 'boss@example.com';
  const q = async (sql, params = []) => (await fake.db.query(sql, params)).rows;
  // role 'admin' on purpose: everybody can pick that at sign-up, so it must not open anything
  const auth = (email) => ({ Authorization: `Bearer ${jwt.sign({ sub: '1', email, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '1h' })}` });
  const api = async (method, url, body, email = A) => {
    const res = await fetch(BASE + url, { method, headers: { ...auth(email), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  const pay = async (email, fields, file = JPEG) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, String(v));
    if (file) form.append('proof', new Blob([file], { type: 'image/jpeg' }), 'receipt.jpg');
    const res = await fetch(`${BASE}/api/billing/${email}/payments`, { method: 'POST', headers: auth(email), body: form });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  let n = 0;
  const say = async (text, { phoneId = 5550001, from = '923001234567', type = 'text' } = {}) => {
    const before = sent.length;
    const message = type === 'text' ? { type, text: { body: text } } : { type, [type]: { id: 'x', mime_type: 'audio/ogg' } };
    const raw = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ changes: [{ field: 'messages', value: {
      metadata: { phone_number_id: String(phoneId) }, contacts: [{ wa_id: from, profile: { name: 'Ali' } }], messages: [{ from, id: `wamid.BIN${++n}`, ...message }] } }] }] });
    const sig = 'sha256=' + crypto.createHmac('sha256', APP_SECRET).update(raw).digest('hex');
    await fetch(`${BASE}/api/webhook/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig }, body: raw });
    for (let i = 0; i < 25 && sent.length === before; i++) await sleep(20);
    await sleep(80);
    return sent.slice(before);
  };
  const plan = async (email = A) => (await q('SELECT * FROM subscriptions WHERE user_uuid=$1', [email]))[0];
  const connect = (email, id) => api('PUT', `/api/whatsapp/${email}/cloud`, { phone_number_id: String(id), access_token: `EAAG-billing-token-${id}-0123456789` }, email);

  try {
    for (const [e, name] of [[A, 'Tee House'], [B, 'Mug Shop'], [C, 'Third'], [BOSS, 'Boss']]) {
      await q(`INSERT INTO users (email,password_hash,display_name,company,user_type,account_type,agreed_to_terms) VALUES ($1,'x',$2,$2,'Business Owner','Free',true)`, [e, name]);
    }

    // ---------- before the migration ----------
    await connect(A, 5550001);
    let r = await api('GET', `/api/billing/${A}`);
    check('before the migration billing is off', r.status === 200 && r.json.data.enabled === false, r);
    check('and the bot answers without any limit', (await say('hello')).length === 1);
    r = await api('GET', '/api/admin/billing', null, BOSS);
    check('the admin page says so too', r.json?.data?.enabled === false, r);
    await fake.db.exec(fs.readFileSync(billingSql, 'utf8'));
    await fake.db.exec(fs.readFileSync(billingSql, 'utf8'));
    check('numbers connected before the migration are remembered', (await q('SELECT * FROM trial_numbers'))[0]?.phone === '923001112223');

    // ---------- trial ----------
    r = await api('GET', `/api/billing/${A}`);
    let s = r.json.data.subscription;
    check('the trial starts on first use', s.plan === 'trial' && s.status === 'active' && s.limit === PLANS.trial.messages && s.days_left === PLANS.trial.days && s.used === 0, r);
    await say('do you have mugs?');
    check('one answer counts as one', (await plan()).messages_used === 1);
    await say('STOP', { from: '923000000001' });
    check('STOP is answered and not counted', (await plan()).messages_used === 1);
    botBreaks = true;
    let out = await say('hello?');
    botBreaks = false;
    check('a "try again later" is not counted', out.length === 1 && (await plan()).messages_used === 1, out);
    metaFails = { message: 'nope', code: 100 };
    await say('hello?');
    metaFails = null;
    check('an answer WhatsApp refused is not counted', (await plan()).messages_used === 1);
    await Promise.all(Array.from({ length: 6 }, () => billing.use(A)));
    check('counting at the same moment loses none', (await plan()).messages_used === 7);
    await q('UPDATE subscriptions SET messages_used=message_limit-1 WHERE user_uuid=$1', [A]);
    const race = await Promise.all(Array.from({ length: 5 }, () => billing.use(A)));
    check('only one of five gets the last message', race.filter(Boolean).length === 1 && (await plan()).messages_used === PLANS.trial.messages, race);
    check('the account is told', (await api('GET', `/api/overview/${A}/badges`)).json.data.plan.status === 'limit');

    // ---------- used up ----------
    const ai = aiCalls;
    out = await say('anyone there?');
    check('at the limit the bot is silent and the AI is not asked', out.length === 0 && aiCalls === ai, out);
    check('but the message is in the Inbox', (await q(`SELECT 1 FROM chatbot_messages WHERE body='anyone there?'`)).length === 1);
    out = await say('', { type: 'audio' });
    check('voice messages are not sent to the AI either', out.length === 0 && aiCalls === ai);
    out = await say('STOP', { from: '923000000001' });
    check('STOP still works', out.length === 1, out);
    const [chat] = await q(`SELECT id, bot_paused FROM chatbot_conversations WHERE contact_phone='923001234567'`);
    check('the chat itself is not paused, so the bot goes on after paying', chat.bot_paused === false);
    r = await api('POST', `/api/inbox/${A}/conversations/${chat.id}/reply`, { text: 'Hi, a person here' });
    check('staff can still answer, free of charge', r.status === 200 && (await plan()).messages_used === PLANS.trial.messages, r);
    r = await api('POST', `/api/chat/${A}`, { message: 'hi' });
    check('the test chat stops too', r.status === 402 && /Plan and billing/.test(r.json.message), r);

    // ---------- one trial per WhatsApp number ----------
    await q('DELETE FROM whatsapp_accounts WHERE user_uuid=$1', [A]);
    await connect(B, 5550002);
    r = await api('GET', `/api/billing/${B}`, null, B);
    check('the same number with a new account gets no second trial', r.json.data.subscription.status === 'ended' && r.json.data.subscription.ended_reason === 'number_used', r.json.data.subscription);
    await q('DELETE FROM whatsapp_accounts');
    await connect(A, 5550001);
    check('the first account is not affected', new Date((await plan()).period_end) > new Date());
    await connect(C, 5550003);
    check('a new number keeps its trial', (await api('GET', `/api/billing/${C}`, null, C)).json.data.subscription.status === 'active');

    // ---------- who may do what ----------
    r = await api('GET', `/api/billing/${B}`);
    check('no access to another account', r.status === 403, r);
    const closed = await Promise.all([
      api('GET', '/api/admin/billing'), api('GET', '/api/admin/billing/accounts'), api('POST', '/api/admin/billing/codes', { code: 'HACK', kind: 'percent', value: 100 }),
      api('PUT', `/api/admin/billing/accounts/${A}`, { plan: 'enterprise', messages: 9999, days: 99 }), api('PUT', '/api/admin/billing/payment-details', { payment_details: 'pay me' }),
      api('POST', '/api/admin/billing/payments/x/approve'), api('POST', '/api/admin/billing/payments/x/reject'), api('GET', '/api/admin/billing/payments/x/proof'), api('PATCH', '/api/admin/billing/codes/x', { active: true })]);
    check('admin routes are closed to shops, also with the role "admin"', closed.every((x) => x.status === 403), closed.map((x) => x.status));
    check('and without a login', (await fetch(`${BASE}/api/admin/billing`)).status === 401);
    check('badges only tell admins about payments', (await api('GET', `/api/overview/${A}/badges`)).json.data.payments_to_approve === null && (await api('GET', `/api/overview/${BOSS}/badges`, null, BOSS)).json.data.payments_to_approve === 0);

    // ---------- promo codes ----------
    const code = (body) => api('POST', '/api/admin/billing/codes', body, BOSS);
    r = await code({ code: 'launch-50', kind: 'percent', value: 50, max_uses: 1 });
    check('an admin makes a code', r.status === 201 && r.json.data.code === 'LAUNCH-50', r);
    const bad = await Promise.all([code({ code: 'LAUNCH-50', kind: 'percent', value: 10 }), code({ code: 'a b', kind: 'percent', value: 10 }), code({ code: 'TOO-MUCH', kind: 'percent', value: 101 }),
      code({ code: 'NEG', kind: 'amount', value: -5 }), code({ code: 'PAST', kind: 'percent', value: 5, expires_at: '2020-01-01' }), code({ code: 'NOPLAN', kind: 'percent', value: 5, plan: 'gold' })]);
    check('wrong codes are refused with a reason', bad.map((x) => x.status).join() === '409,400,400,400,400,400' && bad.every((x) => x.json.message), bad);
    await code({ code: 'MINUS1000', kind: 'amount', value: 1000, plan: 'professional' });
    await code({ code: 'HUGE', kind: 'amount', value: 999999 });
    await code({ code: 'OLD', kind: 'percent', value: 10 });
    await q(`UPDATE promo_codes SET expires_at = now() - interval '1 day' WHERE code='OLD'`);
    const price = (p, c, email = A) => api('POST', `/api/billing/${email}/quote`, { plan: p, code: c }, email);
    r = await price('starter', ' launch-50 ');
    check('50% off, whatever the capitals and spaces', r.json.data?.amount === PLANS.plans[0].price / 2 && r.json.data.discount === PLANS.plans[0].price / 2, r);
    check('an amount off', (await price('professional', 'MINUS1000')).json.data?.amount === PRO.price - 1000);
    check('never below zero', (await price('starter', 'HUGE')).json.data?.amount === 0);
    check('only for its own plan', /different plan/.test((await price('starter', 'MINUS1000')).json.message));
    check('an old code is refused', /expired/.test((await price('starter', 'OLD')).json.message));
    check('an unknown code is refused', /isn’t valid/.test((await price('starter', 'NOPE')).json.message));
    check('no code, full price', (await price('starter', '')).json.data?.amount === PLANS.plans[0].price);
    check('an unknown plan is refused', (await price('gold', '')).status === 400);

    // ---------- paying ----------
    const half = PLANS.plans[0].price / 2;
    r = await pay(A, { plan: 'starter', code: 'LAUNCH-50', amount: 1 });
    check('a different amount than the real price is refused', r.status === 409 && /price has changed/.test(r.json.message), r);
    check('and its screenshot is not kept', fake.files.size === 0);
    r = await pay(A, { plan: 'starter', amount: PLANS.plans[0].price }, null);
    check('a payment needs a screenshot', r.status === 400 && /screenshot/.test(r.json.message), r);
    r = await pay(A, { plan: 'starter', amount: PLANS.plans[0].price }, Buffer.from('<html>not a picture at all</html>'));
    check('that really is a picture', r.status === 400 && /JPG, PNG/.test(r.json.message), r);
    r = await pay(A, { plan: 'starter', code: 'LAUNCH-50', amount: half, reference: 'TID 123' });
    const first = r.json.data;
    check('a payment is saved and waits', r.status === 201 && first.status === 'pending' && first.amount === half && first.reference === 'TID 123' && !('proof_path' in first), r);
    check('nothing is switched on yet', (await plan()).plan === 'trial');
    r = await pay(A, { plan: 'starter', amount: PLANS.plans[0].price });
    check('one waiting payment at a time', r.status === 409 && /already sent/.test(r.json.message), r);
    r = await price('starter', 'LAUNCH-50', C);
    check('a waiting payment holds its use of the code', /used up/.test(r.json.message), r);
    r = await api('GET', '/api/admin/billing', null, BOSS);
    check('the admin sees it', r.json.data.pending.length === 1 && r.json.data.pending[0].user_uuid === A && r.json.data.pending[0].code === 'LAUNCH-50' && r.json.data.pending[0].has_proof && r.json.data.codes.find((c) => c.code === 'LAUNCH-50').used === 1, r.json.data);
    r = await api('GET', `/api/admin/billing/payments/${first.id}/proof`, null, BOSS);
    check('and the screenshot', /^data:image\/jpeg/.test(r.json.data?.url), r);

    const decide = (id, what, body) => api('POST', `/api/admin/billing/payments/${id}/${what}`, body, BOSS);
    check('refusing needs a reason', (await decide(first.id, 'reject', {})).status === 400);
    r = await decide(first.id, 'reject', { note: 'No money arrived' });
    check('a refused payment shows why', r.status === 200 && (await api('GET', `/api/billing/${A}`)).json.data.payments[0].note === 'No money arrived', r);
    check('and gives the code back', (await price('starter', 'LAUNCH-50', C)).status === 200);
    check('a refused payment cannot be approved later', (await decide(first.id, 'approve')).status === 409 && (await plan()).plan === 'trial');

    r = await pay(A, { plan: 'starter', code: 'LAUNCH-50', amount: half });
    const second = r.json.data;
    const both = await Promise.all([decide(second.id, 'approve'), decide(second.id, 'approve')]);
    s = await plan();
    check('approving twice at once gives one month', both.map((x) => x.status).sort().join() === '200,409' && s.plan === 'starter' && s.message_limit === PLANS.plans[0].messages && s.messages_used === 0, [both, s]);
    const days = (row) => (new Date(row.period_end) - Date.now()) / 86400000;
    check('for a month from now', days(s) > 27.5 && days(s) < 31.1, s);
    out = await say('and now?');
    check('the bot answers again', out.length === 1 && (await plan()).messages_used === 1, out);
    check('the code works once per account', /used (up|this)|already used/.test((await price('starter', 'LAUNCH-50')).json.message));
    check('an unknown payment id is handled', (await decide('nonsense', 'approve')).status === 409 && (await decide('nonsense', 'reject', { note: 'x' })).status === 409);

    // Paying early keeps what is left
    await q('UPDATE subscriptions SET messages_used=600 WHERE user_uuid=$1', [A]);
    r = await pay(A, { plan: 'professional', amount: PRO.price });
    await decide(r.json.data.id, 'approve');
    s = await plan();
    check('changing plan early keeps the messages and days left', s.plan === 'professional' && s.message_limit === PRO.messages + 400 && s.messages_used === 0 && days(s) > 55, s);

    // The plan that was added later needs its own migration
    r = await pay(C, { plan: 'growth', amount: GROWTH.price });
    check('before migration 017 Growth explains what is missing, and nothing is saved', r.status === 503 && /017_growth_plan/.test(r.json.message) && !(await q(`SELECT 1 FROM billing_payments WHERE status='pending'`)).length, r);
    for (let i = 0; i < 2; i++) await fake.db.exec(fs.readFileSync(growthSql, 'utf8'));
    r = await code({ code: 'GROW10', kind: 'percent', value: 10, plan: 'growth' });
    check('a code only for Growth', r.status === 201 && (await price('growth', 'GROW10')).json.data?.amount === GROWTH.price * 0.9, r);
    r = await pay(C, { plan: 'growth', amount: GROWTH.price });
    await decide(r.json.data.id, 'approve');
    s = await plan(C);
    check('Growth can be paid for and starts', s.plan === 'growth' && s.message_limit >= GROWTH.messages, s);
    await q('DELETE FROM billing_payments WHERE user_uuid=$1', [C]);
    await q('DELETE FROM subscriptions WHERE user_uuid=$1', [C]);

    // Taking a payment back
    r = await pay(A, { plan: 'starter', amount: PLANS.plans[0].price });
    check('another shop cannot take my payment back', (await api('DELETE', `/api/billing/${B}/payments/${r.json.data.id}`, null, B)).status === 409);
    check('I can', (await api('DELETE', `/api/billing/${A}/payments/${r.json.data.id}`)).status === 200 && (await decide(r.json.data.id, 'approve')).status === 409);

    // Free with a code
    r = await pay(C, { plan: 'starter', code: 'HUGE', amount: 0 }, null);
    check('with nothing to pay the plan starts at once', r.status === 201 && r.json.data.status === 'approved' && (await plan(C)).plan === 'starter', r);
    const [last] = (await code({ code: 'LASTONE', kind: 'percent', value: 100, max_uses: 1 })).json ? await q(`SELECT id FROM promo_codes WHERE code='LASTONE'`) : [];
    const rush = await Promise.all([A, B].map((e) => pay(e, { plan: 'starter', code: 'LASTONE', amount: 0 }, null)));
    check('two shops cannot both take the last use of a code', rush.map((x) => x.status).sort().join() === '201,409' || rush.map((x) => x.status).sort().join() === '201,400', rush);
    await code({ code: 'OFF', kind: 'percent', value: 10 });
    const [off] = await q(`SELECT id FROM promo_codes WHERE code='OFF'`);
    await api('PATCH', `/api/admin/billing/codes/${off.id}`, { active: false }, BOSS);
    check('a switched-off code stops working', (await price('starter', 'OFF', C)).status === 400 && Boolean(last));

    // ---------- the plan ends ----------
    await q(`UPDATE subscriptions SET period_end = now() - interval '1 minute' WHERE user_uuid=$1`, [A]);
    check('after the month the bot stops', (await say('hello again')).length === 0);
    r = await pay(A, { plan: 'starter', amount: PLANS.plans[0].price });
    await decide(r.json.data.id, 'approve');
    s = await plan();
    check('paying late starts a new month from today, without old messages', s.message_limit === PLANS.plans[0].messages && days(s) < 31.1 && days(s) > 27.5, s);

    // ---------- set by hand ----------
    r = await api('PUT', `/api/admin/billing/accounts/${B}`, { plan: 'enterprise', messages: 50000, days: 365 }, BOSS);
    check('an admin can set a plan by hand', r.status === 200 && r.json.data.name === 'Enterprise' && r.json.data.limit === 50000 && r.json.data.days_left === 365, r);
    check('not for an account that does not exist', (await api('PUT', '/api/admin/billing/accounts/nobody@example.com', { plan: 'trial', messages: 1, days: 1 }, BOSS)).status === 404);
    check('not with nonsense', (await api('PUT', `/api/admin/billing/accounts/${B}`, { plan: 'trial', messages: 'many', days: 1 }, BOSS)).status === 400);
    r = await api('GET', '/api/admin/billing/accounts?search=mug', null, BOSS);
    check('accounts can be found by name', r.json.data.length === 1 && r.json.data[0].subscription.plan === 'enterprise' && !('password_hash' in r.json.data[0]), r);
    check('characters of the filter language are harmless', (await api('GET', `/api/admin/billing/accounts?search=${encodeURIComponent('a,b.eq.(1)%')}`, null, BOSS)).status === 200);
    await api('PUT', '/api/admin/billing/payment-details', { payment_details: 'Bank 123' }, BOSS);
    check('shops see how to pay', (await api('GET', `/api/billing/${A}`)).json.data.payment_details === 'Bank 123');

    // ---------- campaigns ----------
    const setLeft = (left) => q('UPDATE subscriptions SET message_limit=$2, messages_used=0 WHERE user_uuid=$1', [A, left]);
    await q('DELETE FROM contacts WHERE user_uuid=$1', [A]);
    for (let i = 0; i < 4; i++) await q(`INSERT INTO contacts (user_uuid,phone,name,opted_in,opted_in_at) VALUES ($1,$2,'X',true,now())`, [A, `92311000000${i}`]);
    await q(`INSERT INTO whatsapp_templates (user_uuid,meta_id,name,language,category,status,body_text,param_count) VALUES ($1,'m1','sale','en','MARKETING','APPROVED','Sale!',0)`, [A]);
    const campaign = { name: 'Sale', template_name: 'sale', template_language: 'en', body_params: [], audience: {} };
    await setLeft(3);
    r = await api('POST', `/api/campaigns/${A}`, campaign);
    check('a campaign bigger than the plan is refused before it starts', r.status === 402 && /needs 4 messages, but your plan has 3/.test(r.json.message), r);
    await setLeft(4);
    r = await api('POST', `/api/campaigns/${A}`, campaign);
    await billing.use(A); // the bot answers someone meanwhile
    const id = r.json.data?.id;
    for (let i = 0; i < 80 && (await q('SELECT status FROM campaigns WHERE id=$1', [id]))[0]?.status === 'sending'; i++) await sleep(50);
    let [row] = await q('SELECT status, status_reason FROM campaigns WHERE id=$1', [id]);
    const states = async () => (await q('SELECT status, count(*)::int AS n FROM campaign_recipients WHERE campaign_id=$1 GROUP BY status ORDER BY status', [id])).map((x) => `${x.status}:${x.n}`).join();
    check('when the messages run out it pauses, and nobody is lost', row?.status === 'paused' && /no messages left/.test(row.status_reason) && await states() === 'queued:1,sent:3', [row, await states()]);
    check('it cannot be resumed without messages', (await api('POST', `/api/campaigns/${A}/${id}/resume`)).status === 402);
    await setLeft(10);
    await api('POST', `/api/campaigns/${A}/${id}/resume`);
    for (let i = 0; i < 80 && (await q('SELECT status FROM campaigns WHERE id=$1', [id]))[0]?.status === 'sending'; i++) await sleep(50);
    check('after getting more it finishes', await states() === 'sent:4' && (await plan()).messages_used === 1, await states());

    // ---------- the database is down ----------
    const rpc = fake.client.rpc;
    fake.client.rpc = async () => ({ data: null, error: { code: '08006', message: 'connection lost' } });
    check('a database problem never silences the bot', await billing.use(A) === true);
    fake.client.rpc = rpc;

    // ---------- the website shows the same prices ----------
    const site = path.join(backend, '../frontend/src/lib/plans.json');
    if (fs.existsSync(site)) check('the website has the same plans.json as the backend', JSON.stringify(JSON.parse(fs.readFileSync(site, 'utf8'))) === JSON.stringify(PLANS));

    // Last, as it uses up the limit: guessing codes
    const guesses = [];
    for (let i = 0; i < 25; i++) guesses.push((await price('starter', `GUESS${i}`, BOSS)).status);
    check('guessing promo codes is limited', guesses.at(-1) === 429, guesses);
  } catch (e) {
    check('test run finished without an unexpected error', false, e.stack);
  }
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})().catch((e) => { console.error(e); process.exit(1); });
