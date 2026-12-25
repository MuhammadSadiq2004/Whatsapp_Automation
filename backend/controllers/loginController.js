const registerService = require('../services/registerService');
const auth = require('../services/supabaseAuth');
const billing = require('../services/billingService');
const { signToken } = require('../config/auth');
const { visitorIp } = require('../middleware/security');

/** What the website keeps for a logged-in person */
const session = (res, user) => {
  console.log(`🔐 Account #${user.id} signed in`);
  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: { id: user.id, name: user.display_name, email: user.email, role: user.role, createdAt: user.created_at, token: signToken(user) }
  });
};

const unavailable = (res, error) => {
  console.error('Login error:', error.message);
  res.status(503).json({ success: false, message: 'Login isn’t working right now. Try again in a minute.' });
};

/** POST /api/login */
const loginUser = async (req, res) => {
  try {
    const user = await registerService.authenticateUser(req.body.email, req.body.password, visitorIp(req));
    if (!user) return res.status(401).json({ success: false, message: 'Invalid email or password' });
    session(res, user);
  } catch (error) {
    unavailable(res, error);
  }
};

/** GET /api/auth-options: where "Continue with Google" goes, or null when it is switched off */
const authOptions = (req, res) => {
  const on = process.env.GOOGLE_SIGN_IN === 'on';
  res.json({ success: true, google: on ? `${process.env.SUPABASE_URL.replace(/\/+$/, '')}/auth/v1/authorize?provider=google` : null });
};

const refuseGoogle = (res) => res.status(401).json({ success: false, message: 'Google sign-in didn’t work. Please try again.' });

/** POST /api/google-login  { token }: logs in, or says that a new account needs a few details */
const googleLogin = async (req, res) => {
  try {
    const person = await auth.googleUser(req.body.token);
    if (!person) return refuseGoogle(res);
    const user = await registerService.findByEmail(person.email);
    if (!user) return res.json({ success: true, needsDetails: true, data: { email: person.email, name: person.name } });
    await auth.signOut(req.body.token); // before proveByGoogle, which may end the session itself
    await auth.proveByGoogle(person);
    session(res, user);
  } catch (error) {
    unavailable(res, error);
  }
};

/** POST /api/google-register  { token, name, company, userType, agreeToTerms } */
const googleRegister = async (req, res) => {
  try {
    const person = await auth.googleUser(req.body.token);
    if (!person) return refuseGoogle(res);
    const user = await registerService.insertUser({ ...req.body, email: person.email, accountType: 'Free', phone: null, description: null });
    console.log(`📝 New account #${user.id} registered with Google`);
    await auth.signOut(req.body.token); // before proveByGoogle, which may end the session itself
    await auth.proveByGoogle(person);
    await billing.startTrial(user.email).catch((error) => error.missing || console.error('❌ Billing: trial not started:', error.message));
    session(res, user);
  } catch (error) {
    if (error.code === 'EMAIL_TAKEN') return res.status(400).json({ success: false, message: error.message });
    unavailable(res, error);
  }
};

module.exports = { loginUser, authOptions, googleLogin, googleRegister };
