require('dotenv').config({ quiet: true });
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
const JWT_ALGORITHM = 'HS256';

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error(
    '⚠️  Error: JWT_SECRET must be set in backend/.env and be at least 32 characters. ' +
    "Generate one with: node -e \"console.log(require('crypto').randomBytes(48).toString('hex'))\""
  );
}

/**
 * Issue a login token. The email is the tenant key used by every data table
 * (the `user_uuid` columns hold the owner's email).
 */
const signToken = (user) =>
  jwt.sign(
    { sub: String(user.id), email: user.email.toLowerCase(), role: user.role },
    JWT_SECRET,
    { algorithm: JWT_ALGORITHM, expiresIn: JWT_EXPIRES_IN }
  );

/** Returns the token payload, or throws if the token is invalid or expired. */
const verifyToken = (token) => jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGORITHM] });

module.exports = { signToken, verifyToken };
