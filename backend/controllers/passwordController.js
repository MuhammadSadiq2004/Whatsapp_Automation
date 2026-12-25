const auth = require('../services/supabaseAuth');
const { visitorIp } = require('../middleware/security');

/** POST /api/forgot-password  { email } */
const forgot = (req, res) => {
  // Off until Supabase has an email service of its own (docs/DEPLOY.md)
  if (process.env.PASSWORD_RESET_EMAILS !== 'on') {
    return res.status(503).json({ success: false, message: 'We can’t send reset emails yet. Contact us and we’ll help you get back in.' });
  }
  // The same answer, at the same speed, whether or not the account exists
  res.json({ success: true });
  const site = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
  auth.sendResetEmail(req.body.email.trim().toLowerCase(), `${site}/reset-password`, visitorIp(req))
    .catch((error) => console.error('❌ Password reset email:', error.message));
};

/** POST /api/reset-password  { token, password } */
const reset = async (req, res) => {
  try {
    if (await auth.resetPassword(req.body.token, req.body.password)) return res.json({ success: true });
    res.status(400).json({ success: false, message: 'This link has expired or was already used. Ask for a new one.' });
  } catch (error) {
    if (['weak_password', 'same_password'].includes(error.code)) return res.status(400).json({ success: false, message: error.message });
    console.error('❌ Password reset:', error.message);
    res.status(500).json({ success: false, message: 'Couldn’t change the password. Try again.' });
  }
};

module.exports = { forgot, reset };
