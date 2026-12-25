const registerService = require('../services/registerService');
const { signToken } = require('../config/auth');

/** POST /api/login */
const loginUser = async (req, res) => {
  try {
    const user = await registerService.authenticateUser(req.body.email, req.body.password);
    if (!user) return res.status(401).json({ success: false, message: 'Invalid email or password' });

    console.log(`🔐 Account #${user.id} signed in`);
    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: { id: user.id, name: user.display_name, email: user.email, role: user.role, createdAt: user.created_at, token: signToken(user) }
    });
  } catch (error) {
    console.error('Login error:', error.message);
    res.status(503).json({ success: false, message: 'Login isn’t working right now. Try again in a minute.' });
  }
};

module.exports = { loginUser };
