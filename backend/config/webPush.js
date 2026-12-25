const crypto = require('crypto');
const jwt = require('jsonwebtoken');

/**
 * Notifications to a browser, also while our website is closed (Web Push).
 * The browser maker's server carries them, but can't read them:
 *   - encrypt() follows RFC 8291 and RFC 8188 (aes128gcm)
 *   - the VAPID header says who is sending, RFC 8292
 */

// We only ever call these: a shop's browser tells us the address, and it must not
// be able to point our server at anything else
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /\.push\.apple\.com$/];
const TIMEOUT_MS = 10000;
const KEEP_FOR_S = 4 * 3600; // how long the message waits for a phone that is off
const RECORD_SIZE = 4096;

const hmac = (key, data) => crypto.createHmac('sha256', key).update(data).digest();
/** HKDF for one block of output, which is all this needs */
const derive = (salt, secret, info, length) => hmac(hmac(salt, secret), Buffer.concat([Buffer.from(info), Buffer.from([1])])).subarray(0, length);

/**
 * Our own key pair. Made from TOKEN_ENCRYPTION_KEY, so it is the same after every
 * restart without another secret to set up. If that key changes, browsers sign up again.
 */
let keys = null;
const vapidKeys = () => {
  if (keys) return keys;
  const secret = process.env.TOKEN_ENCRYPTION_KEY || '';
  if (!/^[0-9a-fA-F]{64}$/.test(secret)) return null;
  const ecdh = crypto.createECDH('prime256v1');
  for (let i = 0; ; i++) {
    try {
      ecdh.setPrivateKey(hmac(Buffer.from(secret, 'hex'), `web push key ${i}`));
      break;
    } catch { /* not a valid key for this curve, about once in 4 billion: take the next */ }
  }
  const pub = ecdh.getPublicKey();
  const d = Buffer.concat([Buffer.alloc(32), ecdh.getPrivateKey()]).subarray(-32).toString('base64url');
  const part = (from, to) => pub.subarray(from, to).toString('base64url');
  keys = {
    publicKey: pub.toString('base64url'),
    signingKey: crypto.createPrivateKey({
      format: 'jwk',
      key: { kty: 'EC', crv: 'P-256', x: part(1, 33), y: part(33, 65), d }
    })
  };
  return keys;
};

const isPushAddress = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.port && !url.username && value.length <= 1000 && PUSH_HOSTS.some((host) => host.test(url.hostname));
  } catch {
    return false;
  }
};

/** Only the browser with these keys can read the result. `fixed` is for the test with RFC 8291's own example. */
const encrypt = (text, { p256dh, auth }, fixed = {}) => {
  const theirKey = Buffer.from(p256dh, 'base64url');
  const ecdh = crypto.createECDH('prime256v1');
  if (fixed.privateKey) ecdh.setPrivateKey(fixed.privateKey);
  else ecdh.generateKeys();
  const ourKey = ecdh.getPublicKey();
  const salt = fixed.salt || crypto.randomBytes(16);

  const secret = derive(Buffer.from(auth, 'base64url'), ecdh.computeSecret(theirKey), Buffer.concat([Buffer.from('WebPush: info\0'), theirKey, ourKey]), 32);
  const cipher = crypto.createCipheriv('aes-128-gcm', derive(salt, secret, 'Content-Encoding: aes128gcm\0', 16), derive(salt, secret, 'Content-Encoding: nonce\0', 12));
  const header = Buffer.alloc(5);
  header.writeUInt32BE(RECORD_SIZE);
  header[4] = ourKey.length;
  // The 2 marks the last record
  return Buffer.concat([salt, header, ourKey, cipher.update(text, 'utf8'), cipher.update(Buffer.from([2])), cipher.final(), cipher.getAuthTag()]);
};

/** Send one notification. Returns the push server's answer: 201 is accepted, 404 and 410 mean the browser is gone. */
const send = async (subscription, message) => {
  if (!isPushAddress(subscription.endpoint)) throw new Error('Not the address of a push service');
  const { publicKey, signingKey } = vapidKeys();
  const site = process.env.FRONTEND_URL || '';
  const token = jwt.sign({ sub: site.startsWith('https://') ? site : 'https://karoobaat.vercel.app' }, signingKey, {
    algorithm: 'ES256', audience: new URL(subscription.endpoint).origin, expiresIn: '12h', noTimestamp: true
  });
  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    redirect: 'error',
    headers: {
      Authorization: `vapid t=${token}, k=${publicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(KEEP_FOR_S),
      Urgency: 'high'
    },
    body: encrypt(JSON.stringify(message), subscription),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  await response.body?.cancel();
  return response.status;
};

module.exports = { vapidKeys, isPushAddress, encrypt, send };
