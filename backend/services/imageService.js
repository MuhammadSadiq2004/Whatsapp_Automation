const http = require('http');
const https = require('https');
const { validateUrl, safeLookup } = require('./webhookService');

const MAX_BYTES = 5 * 1024 * 1024; // WhatsApp's limit for a picture
const TIMEOUT_MS = 10000;

/**
 * Download a product picture for the QR connection, which sends the file
 * itself (Meta's API fetches the link on its own). Uses the webhook address
 * checks, so a picture link can never reach our own network.
 */
const downloadImage = (link) =>
  new Promise((resolve, reject) => {
    const url = new URL(validateUrl(link));
    const client = url.protocol === 'https:' ? https : http;
    const req = client.get(url, { lookup: safeLookup, signal: AbortSignal.timeout(TIMEOUT_MS) }, (res) => {
      const fail = (message) => { res.destroy(); reject(new Error(message)); };
      if (res.statusCode !== 200) return fail(`Picture link returned ${res.statusCode}`);
      if (!/^image\/(jpeg|png)\b/i.test(res.headers['content-type'] || '')) return fail('Picture must be a JPEG or PNG');
      const chunks = [];
      let size = 0;
      res.on('data', (chunk) => {
        size += chunk.length;
        if (size > MAX_BYTES) return fail('Picture is larger than 5 MB');
        chunks.push(chunk);
      });
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    });
    req.on('error', reject);
  });

module.exports = { downloadImage };
