const registerService = require('../services/registerService');
const billing = require('../services/billingService');

/** POST /api/register */
const registerUser = async (req, res) => {
  try {
    const user = await registerService.createUser(req.body);
    console.log(`📝 New account #${user.id} registered`);
    // If this fails, the trial starts when they first log in
    await billing.startTrial(user.email).catch((error) => error.missing || console.error('❌ Billing: trial not started:', error.message));
    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: { id: user.id, email: user.email, display_name: user.display_name, role: user.role, createdAt: user.created_at }
    });
  } catch (error) {
    if (error.code === 'EMAIL_TAKEN') return res.status(400).json({ success: false, message: error.message });
    if (error.code === 'weak_password') return res.status(400).json({ success: false, message: error.message });
    console.error('Registration error:', error.message);
    res.status(500).json({ success: false, message: 'Couldn’t create your account. Try again in a minute.' });
  }
};

module.exports = { registerUser };
