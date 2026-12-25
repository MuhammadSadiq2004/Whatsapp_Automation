// Starts the backend with test settings and checks the access rules over HTTP.
const { finish } = require('./isolate');
const path = require('path');
const { spawn } = require('child_process');

const backend = path.join(__dirname, '..');
const jwt = require('jsonwebtoken');
const PORT = 3999;
const SECRET = 'test-secret-'.padEnd(48, 'x');
const BASE = `http://127.0.0.1:${PORT}`;

const env = {
  ...process.env,
  PORT: String(PORT),
  JWT_SECRET: SECRET,
  SUPABASE_URL: 'http://127.0.0.1:9', // unreachable on purpose: data calls fail after auth
  SUPABASE_SERVICE_ROLE_KEY: 'test-key',
  WHATSAPP_VERIFY_TOKEN: 'verify-me',
};

const sign = (email, opts = {}, secret = SECRET) =>
  jwt.sign({ sub: '1', email, role: 'owner' }, secret, { algorithm: 'HS256', expiresIn: '1h', ...opts });

let failures = 0;
const check = (name, cond, detail) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  -> ${detail}`}`);
  if (!cond) failures++;
};

const req = async (method, url, { token, body } = {}) => {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE + url, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = null; }
  return { status: res.status, json, text };
};

(async () => {
  // 1. Server must refuse to start without a JWT secret
  await new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(backend, 'server.js')], { cwd: __dirname, env: { ...env, JWT_SECRET: '' } });
    let out = '';
    p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    p.on('exit', (code) => {
      check('server refuses to start without JWT_SECRET', code !== 0 && out.includes('JWT_SECRET'), `exit ${code}`);
      resolve();
    });
    setTimeout(() => p.kill(), 15000);
  });

  // 2. Start the real server
  const server = spawn(process.execPath, [path.join(backend, 'server.js')], { cwd: __dirname, env });
  let log = '';
  server.stdout.on('data', (d) => (log += d)); server.stderr.on('data', (d) => (log += d));
  for (let i = 0; i < 60 && !log.includes('Backend server running'); i++) await new Promise((r) => setTimeout(r, 500));
  if (!log.includes('Backend server running')) { console.log(log); throw new Error('server did not start'); }

  try {
    const me = 'owner@example.com';
    const good = sign(me);

    let r = await req('GET', '/health');
    check('health is public', r.status === 200, r.status);

    r = await req('GET', `/api/orders/${me}`);
    check('orders without token -> 401', r.status === 401, r.status);

    r = await req('GET', `/api/orders/${me}`, { token: 'not-a-jwt' });
    check('garbage token -> 401', r.status === 401, r.status);

    r = await req('GET', `/api/orders/${me}`, { token: sign(me, {}, 'some-other-secret-'.padEnd(48, 'y')) });
    check('token signed with another secret -> 401', r.status === 401, r.status);

    const unsigned = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url') + '.' +
      Buffer.from(JSON.stringify({ sub: '1', email: me })).toString('base64url') + '.';
    r = await req('GET', `/api/orders/${me}`, { token: unsigned });
    check('alg=none token -> 401', r.status === 401, r.status);

    r = await req('GET', `/api/orders/${me}`, { token: sign(me, { expiresIn: -10 }) });
    check('expired token -> 401 with session-expired message', r.status === 401 && /expired/i.test(r.json?.message), `${r.status} ${r.text}`);

    r = await req('GET', '/api/orders/victim@example.com', { token: good });
    check("other account's orders -> 403", r.status === 403, r.status);

    r = await req('GET', '/api/products/victim@example.com', { token: good });
    check("other account's products -> 403", r.status === 403, r.status);

    r = await req('POST', '/api/whatsapp/victim@example.com/initialize', { token: good });
    check("start other account's WhatsApp -> 403", r.status === 403, r.status);

    r = await req('POST', '/api/chat/victim@example.com', { token: good, body: { message: 'hi' } });
    check("other account's chat -> 403", r.status === 403, r.status);

    r = await req('GET', '/api/documents/victim@example.com', { token: good });
    check("other account's documents -> 403", r.status === 403, r.status);

    r = await req('GET', '/api/whatsapp/OWNER@Example.com/status', { token: good });
    check('own status with different email case -> 200, normalised account',
      r.status === 200 && r.json?.data?.user_uuid === me && r.json?.data?.whatsapp_number === null, `${r.status} ${r.text}`);

    r = await req('GET', `/api/orders/${me}`, { token: good });
    check('own orders pass auth (then fail at the fake Supabase -> 500)', r.status === 500, `${r.status} ${r.text}`);

    r = await req('PATCH', '/api/orders/abc/status', { body: { status: 'completed' } });
    check('order status update without token -> 401', r.status === 401, r.status);

    r = await req('PATCH', '/api/orders/abc/status', { token: good, body: { status: 'shipped-to-mars' } });
    check('order status update with unknown status -> 400', r.status === 400, `${r.status} ${r.text}`);

    r = await req('POST', '/api/upload');
    check('upload without token -> 401', r.status === 401, r.status);

    r = await req('POST', `/api/chat/${me}`, { token: good, body: {} });
    check('chat without a message -> 400', r.status === 400, `${r.status} ${r.text}`);

    r = await req('GET', '/api/register');
    check('public user list is gone (GET /api/register -> 404)', r.status === 404, r.status);

    r = await req('POST', '/api/login', { body: {} });
    check('login still public (validation -> 400)', r.status === 400, r.status);

    r = await req('GET', '/api/webhook/whatsapp?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=42');
    check('Meta webhook verify still public -> 200 + challenge', r.status === 200 && r.text === '42', `${r.status} ${r.text}`);

    r = await req('POST', '/api/register', { body: {
      name: 'Test', email: 'leak-check@example.com', password: 'SuperSecret#123', confirmPassword: 'SuperSecret#123',
      userType: 'Business Owner', accountType: 'Free', agreeToTerms: true } });
    await new Promise((res) => setTimeout(res, 500));
    check('registration does not log the password', !log.includes('SuperSecret#123'), 'password found in server log');
  } finally {
    server.kill();
  }

  Object.assign(process.env, { SUPABASE_URL: env.SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: 'unused' }); // needed to load it
  const { numberFromJid } = require(path.join(backend, 'services', 'whatsappService.js'));
  check('numberFromJid strips device suffix', numberFromJid('923001234567:12@s.whatsapp.net') === '923001234567', numberFromJid('923001234567:12@s.whatsapp.net'));
  check('numberFromJid plain jid', numberFromJid('923001234567@s.whatsapp.net') === '923001234567', '');

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})().catch((e) => { console.error(e); process.exit(1); });
