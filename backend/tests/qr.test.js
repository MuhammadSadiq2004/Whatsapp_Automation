// The QR code for linking a personal WhatsApp, with a fake Baileys library.
const { finish } = require('./isolate');
const { EventEmitter } = require('events');
const Module = require('module');

const file = require.resolve('@whiskeysockets/baileys');
const ev = new EventEmitter();
const fake = new Module(file);
fake.filename = file;
fake.loaded = true;
fake.exports = {
  default: () => ({ ev, logout: async () => {}, sendPresenceUpdate: async () => {} }),
  useMultiFileAuthState: async () => ({ state: {}, saveCreds: async () => {} }),
  fetchLatestBaileysVersion: async () => ({ version: [2, 3000, 1] }),
  DisconnectReason: { loggedOut: 401, restartRequired: 515 },
};
require.cache[file] = fake;

const { getQRCode } = require('../services/whatsappService');

let failures = 0;
const check = (name, cond) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failures++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (promise, ms) => Promise.race([promise.catch(() => 'error'), sleep(ms).then(() => 'still waiting')]);

(async () => {
  const user = 'brand-a@example.com';
  const waiting = getQRCode(user);
  await sleep(200);
  ev.emit('connection.update', { qr: 'first' });
  const first = await within(waiting, 3000);
  check('a waiting request gets the QR code', String(first).startsWith('data:image/'));

  // WhatsApp keeps the first code for 60 seconds
  const realNow = Date.now;
  Date.now = () => realNow() + 45000;
  check('the same code is returned at once 45 seconds later', (await within(getQRCode(user), 1000)) === first);
  Date.now = realNow;

  ev.emit('connection.update', { qr: 'second' });
  await sleep(300);
  const second = await within(getQRCode(user), 1000);
  check('a new code replaces the old one', String(second).startsWith('data:image/') && second !== first);

  console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
  finish(failures);
})();
