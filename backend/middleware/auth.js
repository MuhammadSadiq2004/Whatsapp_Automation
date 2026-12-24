const { verifyToken } = require('../config/auth');

/**
 * Require a valid `Authorization: Bearer <token>` header.
 * Sets req.user = { id, email, role } and req.tenant = the owner's email,
 * which is the key stored in every table's `user_uuid` column.
 */
const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }

  try {
    const payload = verifyToken(token);
    if (!payload.email) {
      return res.status(401).json({ success: false, message: 'Invalid token' });
    }
    req.user = { id: payload.sub, email: payload.email, role: payload.role };
    req.tenant = payload.email;
    return next();
  } catch (error) {
    const message = error.name === 'TokenExpiredError' ? 'Session expired, please log in again' : 'Invalid token';
    return res.status(401).json({ success: false, message });
  }
};

/**
 * For routes shaped like /something/:user_uuid, refuse any request whose URL
 * names a different account than the logged-in one. Must run after requireAuth.
 */
const requireOwnTenant = (paramName = 'user_uuid') => (req, res, next) => {
  const requested = String(req.params[paramName] || '').trim().toLowerCase();
  if (!requested || requested !== req.tenant) {
    return res.status(403).json({ success: false, message: 'You can only access your own account' });
  }
  // Downstream code reads the param; make sure it is the canonical tenant key.
  req.params[paramName] = req.tenant;
  return next();
};

module.exports = { requireAuth, requireOwnTenant };
