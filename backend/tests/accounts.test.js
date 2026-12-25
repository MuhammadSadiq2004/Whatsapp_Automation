// Accounts on Supabase Auth: old passwords still work after the move, reset links work once,
// and Google sign-in can't be used to get into (or keep) somebody else's account.
const { finish } = require('./isolate');
const path = require('path');
const Module = require('module');
const { createFakeSupabase } = require('./fakeSupabase');
const { move } = require('../scripts/move-logins-to-supabase');

const backend = path.join(__dirname, '..');
const PORT = 4013;
const BASE = `http://127.0.0.1:${PORT}`;
let failures = 0;
const check = (name, cond, detail = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${JSON.stringify(detail)}`}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  Object.assign(process.env, {
    PORT: String(PORT), JWT_SECRET: 'jwt-test-secret-'.padEnd(48, 'r'), FRONTEND_URL: 'http://site.test', SUPABASE_URL: 'http://supabase.test'
  });
  delete process.env.PASSWORD_RESET_EMAILS;
  delete process.env.GOOGLE_SIGN_IN;
  const fake = createFakeSupabase([path.join(backend, 'migrations', '001_initial_schema.sql')]);
  await fake.ready;
  const file = require.resolve(path.join(backend, 'config/supabase.js'));
  const m = new Module(file); m.filename = file; m.loaded = true; m.exports = fake.client;
  require.cache[file] = m;
  require(path.join(backend, 'server.js'));
  for (let i = 0; i < 100; i++) { try { await fetch(`${BASE}/health`); break; } catch { await sleep(100); } }

  const call = async (url, body, headers) => {
    const res = await fetch(BASE + url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : { headers });
    return { status: res.status, json: await res.json() };
  };
  const login = (email, password) => call('/api/login', { email, password });
  const rows = async (email) => (await fake.db.query('SELECT * FROM users WHERE email = $1', [email])).rows;
  const person = { name: 'New Owner', userType: 'Business Owner', accountType: 'Free', agreeToTerms: true };
  const register = (email, password) => call('/api/register', { ...person, email, password, confirmPassword: password });

  try {
    // ---------- accounts from before the change ----------
    const bcrypt = require('bcrypt');
    await fake.db.query('INSERT INTO users (email, password_hash, display_name, user_type, account_type) VALUES ($1, $2, $3, $4, $5)',
      ['old@example.com', await bcrypt.hash('old-password', 4), 'Old Owner', 'Business Owner', 'Free']);
    check('not moved yet: cannot log in', (await login('old@example.com', 'old-password')).status === 401);
    check('a dry run changes nothing', (await move(fake.client, false)).moved === 1 && fake.logins.size === 0);
    check('the move', (await move(fake.client, true)).moved === 1);
    check('running it again is harmless', (await move(fake.client, true)).already === 1);
    let r = await login('OLD@example.com', 'old-password');
    check('the old password still works, with the same account', r.status === 200 && r.json.data.name === 'Old Owner' && !!r.json.data.token, r);
    check('a wrong password does not', (await login('old@example.com', 'nope-nope')).status === 401);
    r = await call('/api/orders/old@example.com', undefined, { Authorization: `Bearer ${r.json.data.token}` });
    check('the token opens their own data', r.status !== 401 && r.status !== 403, r.status);

    // ---------- sign-up ----------
    check('sign up', (await register('new@example.com', 'first-password')).status === 201);
    check('no password is kept in our table', (await rows('new@example.com'))[0].password_hash === '');
    check('log in', (await login('new@example.com', 'first-password')).status === 200);
    check('a second sign-up is refused', (await register('new@example.com', 'thief-password')).status === 400);
    check('and did not change the password', (await login('new@example.com', 'thief-password')).status === 401);
    const create = fake.client.auth.admin.createUser;
    fake.client.auth.admin.createUser = async () => ({ error: { code: 'unexpected_failure', message: 'down' } });
    check('Supabase down -> sign-up fails', (await register('down@example.com', 'some-password')).status === 500);
    check('and leaves no half account', (await rows('down@example.com')).length === 0);
    fake.client.auth.admin.createUser = create;

    // ---------- forgotten password ----------
    const forgot = (email) => call('/api/forgot-password', { email });
    check('reset emails switched off -> 503', (await forgot('new@example.com')).status === 503);
    process.env.PASSWORD_RESET_EMAILS = 'on';
    r = await forgot('nobody@example.com');
    await sleep(200);
    check('unknown email: same answer, nothing sent', r.status === 200 && fake.emails.length === 0, r);
    await forgot(' New@Example.com ');
    await sleep(200);
    check('known email gets a link to the website', fake.emails[0]?.redirectTo === 'http://site.test/reset-password', fake.emails);
    const { token } = fake.emails[0];
    const reset = (t, password) => call('/api/reset-password', { token: t, password });
    check('a short password is refused', (await reset(token, 'short')).status === 400);
    check('a made-up link is refused', (await reset('a.b.c', 'brand-new-password')).status === 400);
    check('the link changes the password', (await reset(token, 'brand-new-password')).status === 200);
    check('new password works, old one does not', (await login('new@example.com', 'brand-new-password')).status === 200 && (await login('new@example.com', 'first-password')).status === 401);
    check('the link works only once', (await reset(token, 'another-password')).status === 400);

    // ---------- Google ----------
    check('Google off -> no button', (await call('/api/auth-options')).json.google === null);
    process.env.GOOGLE_SIGN_IN = 'on';
    check('Google on -> where the button goes', (await call('/api/auth-options')).json.google === 'http://supabase.test/auth/v1/authorize?provider=google');
    const google = (t) => call('/api/google-login', { token: t });

    check('a made-up token is refused', (await google('a.b.c')).status === 401);
    check('a token that did not come from Google is refused', (await google(fake.startSession('old@example.com', 'password'))).status === 401);

    let g = await fake.googleSignIn('old@example.com');
    r = await google(g);
    check('Google logs into the existing account', r.status === 200 && r.json.data.name === 'Old Owner', r);
    check('a moved account keeps its password', (await login('old@example.com', 'old-password')).status === 200);
    check('the Google token is spent', (await google(g)).status === 401);

    // Somebody signs up with an address that is not theirs; its real owner then uses Google
    await register('victim@example.com', 'attacker-password');
    r = await google(await fake.googleSignIn('victim@example.com'));
    check('the real owner gets in', r.status === 200, r);
    check('and the other person’s password stops working', (await login('victim@example.com', 'attacker-password')).status === 401);

    g = await fake.googleSignIn('fresh@example.com', 'Fresh Person');
    r = await google(g);
    check('a new Google person is asked for details', r.json.needsDetails === true && r.json.data.name === 'Fresh Person' && !r.json.data.token, r);
    const finishUp = (extra) => call('/api/google-register', { token: g, name: 'Fresh Person', userType: 'Business Owner', agreeToTerms: true, ...extra });
    check('terms are required', (await finishUp({ agreeToTerms: false })).status === 400);
    r = await finishUp({ email: 'old@example.com' });
    check('the account is made for Google’s email, not one typed in', r.status === 200 && r.json.data.email === 'fresh@example.com' && !!r.json.data.token, r);

    // Came from Google, never finished, then signed up with a password
    await fake.googleSignIn('half@example.com');
    check('an unfinished Google sign-up does not block sign-up', (await register('half@example.com', 'my-own-password')).status === 201);
    check('and the password works', (await login('half@example.com', 'my-own-password')).status === 200);
  } catch (error) {
    check('no errors', false, error.stack);
  }
  finish(failures);
})();
