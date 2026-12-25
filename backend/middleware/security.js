/** Headers, request limits and the last-resort error answer, for every route. */

const securityHeaders = (req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    // Answers hold customers' names, numbers and orders
    'Cache-Control': 'no-store'
  });
  if (process.env.NODE_ENV === 'production') res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
};

/**
 * Counts per key in a fixed time window. take(key) is false once `max` is used up.
 * shortcut: kept in this process's memory, like the WhatsApp connections. Two servers would each count for themselves.
 */
const createLimiter = ({ max, windowMs }) => {
  const used = new Map(); // key -> { count, until }
  const take = (key) => {
    const now = Date.now();
    if (used.size >= 10000) for (const [k, v] of used) if (v.until <= now) used.delete(k);
    let entry = used.get(key);
    if (!entry || entry.until <= now) used.set(key, (entry = { count: 0, until: now + windowMs }));
    entry.count++;
    return entry.count <= max;
  };
  const giveBack = (key) => { const entry = used.get(key); if (entry) entry.count--; };
  const secondsLeft = (key) => Math.max(1, Math.ceil(((used.get(key)?.until || 0) - Date.now()) / 1000));
  return { take, giveBack, secondsLeft };
};

/** Middleware that answers 429 after `max` requests. `keyOf` defaults to the logged-in account. */
const limit = ({ max, windowMs, keyOf = (req) => req.tenant, onlyFailures = false }) => {
  const limiter = createLimiter({ max, windowMs });
  return (req, res, next) => {
    const key = keyOf(req);
    if (!limiter.take(key)) {
      const seconds = limiter.secondsLeft(key);
      const wait = seconds > 90 ? `${Math.ceil(seconds / 60)} minutes` : `${seconds} seconds`;
      return res.status(429).set('Retry-After', String(seconds)).json({ success: false, message: `Too many tries. Wait ${wait} and try again.` });
    }
    // Counted before the answer is known, so many at once can't slip through
    if (onlyFailures) res.on('finish', () => { if (res.statusCode !== 401) limiter.giveBack(key); });
    next();
  };
};

/**
 * The visitor's own address. Some hosts (Railway) only promise it in a header of their own;
 * CLIENT_IP_HEADER names it. Only for a header the host always sets itself: visitors could fake any other.
 */
const visitorIp = (req) => (process.env.CLIENT_IP_HEADER && req.get(process.env.CLIENT_IP_HEADER)) || req.ip;

const notFound = (req, res) => res.status(404).json({ success: false, message: 'Not found' });

/** Errors nobody handled, such as a body that isn't JSON. The details go to the log only. */
// eslint-disable-next-line no-unused-vars
const errorHandler = (error, req, res, next) => {
  const status = error.status >= 400 && error.status < 500 ? error.status : 500;
  if (status === 500) console.error(`❌ ${req.method} ${req.path}:`, error);
  if (res.headersSent) return res.destroy();
  const message = status === 413 ? 'That is too large' : status === 500 ? 'Something went wrong. Try again.' : 'The request could not be read';
  res.status(status).json({ success: false, message });
};

module.exports = { securityHeaders, createLimiter, limit, visitorIp, notFound, errorHandler };
