// A brand's own saved bot styles: real backend + in-memory Postgres, Gemini faked.
const { finish } = require('./isolate');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');

const backend = path.join(__dirname, '..');
const PORT = 3987;
const BASE = `http://127.0.0.1:${PORT}`;
let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const migration = (f) => path.join(backend, 'migrations', f);

(async () => {
  Object.assign(process.env, {
    PORT: String(PORT), JWT_SECRET: 'jwt-styles-secret-'.padEnd(48, 'q'),
    SUPABASE_URL: 'http://unused', SUPABASE_ANON_KEY: 'unused', TOKEN_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
  });
  const fake = createFakeSupabase(['001_initial_schema.sql', '002_whatsapp_cloud_api.sql', '003_structured_bot.sql', '004_tickets.sql',
    '005_campaigns.sql', '006_webhooks.sql', '008_bot_settings_and_delivery.sql'].map(migration));
  await fake.ready;
  const stub = (rel, exportsObj) => {
    const file = require.resolve(path.join(backend, rel));
    const m = new Module(file); m.filename = file; m.loaded = true; m.exports = exportsObj;
    require.cache[file] = m;
  };
  let system = '';
  stub('config/supabase.js', fake.client);
  stub('services/geminiService.js', { generateStructured: async (a) => { system = a.systemInstruction; return { intent: 'question', reply: 'ok', sentiment: 'neutral' }; } });
  stub('services/ragService.js', { retrieveContext: async () => ({ context: '', chunks: [], found: false }) });
  require(path.join(backend, 'server.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }

  const jwt = require('jsonwebtoken');
  const A = 'a@example.com', B = 'b@example.com';
  const api = async (method, url, body, email = A) => {
    const token = jwt.sign({ sub: '1', email, role: 'owner' }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h' });
    const res = await fetch(BASE + url, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: await res.json().catch(() => null) };
  };
  const save = (body, email = A) => api('PUT', `/api/bot-settings/${email}`, body, email);
  const load = async (email = A) => (await api('GET', `/api/bot-settings/${email}`, null, email)).json.data;
  const prompt = async (email = A) => { await api('POST', `/api/chat/${email}`, { message: 'hi' }, email); return system; };
  const pirate = { id: 'p1', name: 'Pirate', text: 'Talk like a pirate' };
  const polite = { id: 'p2', name: 'Polite', text: 'Say aap, two sentences' };

  try {
    let r = await save({ saved_styles: [pirate] });
    check('before the migrations, saving a style explains what is missing', r.status === 503 && /009 and 010/.test(r.json.message), r);
    check('and the built-in styles still save', (await save({ style: 'brief' })).status === 200);

    await fake.db.exec(fs.readFileSync(migration('009_custom_bot_style.sql'), 'utf8'));
    await fake.db.query(`INSERT INTO bot_settings (user_uuid, style, custom_style) VALUES ($1,'custom','Old words')`, [B]);
    for (let i = 0; i < 2; i++) await fake.db.exec(fs.readFileSync(migration('010_saved_bot_styles.sql'), 'utf8'));
    let s = await load(B);
    check('a custom style from before is kept as the first saved one, still in use', s.saved_styles.length === 1 && s.saved_styles[0].name === 'My style' && s.custom_style_id === 'custom', s);
    check('nobody else gets one', (await load()).saved_styles.length === 0);

    r = await save({ saved_styles: [{ ...pirate, name: ' Pirate ' }, polite] });
    check('several styles are saved without changing the one in use', r.status === 200 && r.json.data.saved_styles.length === 2 && r.json.data.saved_styles[0].name === 'Pirate' && r.json.data.style === 'brief' && r.json.data.custom_style_id === null, r.json);
    check('a style not in use stays out of the prompt', !/pirate/i.test(await prompt()));
    r = await save({ style: 'custom', custom_style_id: 'p1' });
    check('one is chosen', r.json.data.custom_style_id === 'p1', r.json);
    check('the bot is told how to chat, after the rules', /8\. [\s\S]*HOW TO CHAT[^\n]*rules above always win:\nTalk like a pirate/.test(await prompt()), system.slice(-300));
    r = await save({ style: 'custom', custom_style_id: 'p2' });
    check('switching to the other works', r.json.data.custom_style_id === 'p2' && /Say aap/.test(await prompt()) && !/pirate/i.test(system));
    r = await save({ saved_styles: [pirate, { ...polite, text: 'Say aap, one sentence' }] });
    check('editing the one in use reaches the bot at once', r.json.data.custom_style_id === 'p2' && /one sentence/.test(await prompt()), r.json);
    r = await save({ ask_address: false });
    check('other settings leave the styles alone', r.json.data.custom_style_id === 'p2' && r.json.data.saved_styles.length === 2);

    check('the one in use is not deleted by accident', (await save({ saved_styles: [pirate] })).status === 400 && (await load()).saved_styles.length === 2);
    r = await save({ saved_styles: [pirate], style: 'friendly' });
    check('it can be deleted while switching to another', r.status === 200 && r.json.data.style === 'friendly' && r.json.data.saved_styles.length === 1 && !/HOW TO CHAT/.test(await prompt()), r.json);
    check('an unknown style is refused', (await save({ style: 'custom', custom_style_id: 'p2' })).status === 400 && (await save({ style: 'custom' })).status === 400);

    const bad = {
      'no name': [{ ...pirate, name: ' ' }], 'no text': [{ ...pirate, text: '' }], 'no id': [{ name: 'x', text: 'y' }], 'odd id': [{ ...pirate, id: 'a b' }],
      'long name': [{ ...pirate, name: 'x'.repeat(41) }], 'long text': [{ ...pirate, text: 'x'.repeat(1001) }], 'same name': [pirate, { ...polite, name: 'PIRATE' }],
      'same text': [pirate, { ...polite, text: pirate.text }], 'same id': [pirate, { ...polite, id: 'p1' }], 'not a list': 'x', 'empty entry': [null],
      'too many': Array.from({ length: 11 }, (_, i) => ({ id: `i${i}`, name: `n${i}`, text: `t${i}` })),
    };
    for (const [name, saved_styles] of Object.entries(bad)) check(`refused: ${name}`, (await save({ saved_styles })).status === 400);
    check("another account's styles are off limits", (await api('PUT', `/api/bot-settings/${A}`, { saved_styles: [] }, B)).status === 403);
    r = await save({ saved_styles: [] });
    await fake.db.exec(fs.readFileSync(migration('010_saved_bot_styles.sql'), 'utf8'));
    check('all can be deleted, and running the migration again brings none back', r.status === 200 && (await load()).saved_styles.length === 0);
  } catch (e) {
    console.error(e);
    failures++;
  }
  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})();
