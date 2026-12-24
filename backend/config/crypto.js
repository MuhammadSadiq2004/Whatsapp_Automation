require('dotenv').config({ quiet: true });
const crypto = require('crypto');

/**
 * Encrypts secrets stored in the database (brands' WhatsApp access tokens)
 * with AES-256-GCM. The key comes from TOKEN_ENCRYPTION_KEY: 32 bytes given
 * as 64 hex characters.
 *
 * Stored format: "v1:<iv b64>:<auth tag b64>:<ciphertext b64>"
 */

const loadKey = () => {
  const hex = process.env.TOKEN_ENCRYPTION_KEY || '';
  if (!/^[0-9a-fA-F]{64}$/.test(hex)) {
    const error = new Error(
      'TOKEN_ENCRYPTION_KEY must be set in backend/.env as 64 hex characters. ' +
      "Generate one with: node -e \"console.log(require('crypto').randomBytes(32).toString('hex'))\""
    );
    error.isConfigError = true;
    throw error;
  }
  return Buffer.from(hex, 'hex');
};

const encryptSecret = (plaintext) => {
  const key = loadKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ['v1', iv.toString('base64'), tag.toString('base64'), ciphertext.toString('base64')].join(':');
};

const decryptSecret = (stored) => {
  const [version, ivB64, tagB64, dataB64] = String(stored || '').split(':');
  if (version !== 'v1' || !ivB64 || !tagB64 || !dataB64) {
    throw new Error('Stored secret is not in a recognised format');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', loadKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(dataB64, 'base64')), decipher.final()]).toString('utf8');
};

/** True when a usable key is configured (used to report setup status). */
const isEncryptionConfigured = () => {
  try {
    loadKey();
    return true;
  } catch {
    return false;
  }
};

module.exports = { encryptSecret, decryptSecret, isEncryptionConfigured };
