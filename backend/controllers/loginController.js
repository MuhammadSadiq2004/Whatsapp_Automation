const registerService = require('../services/registerService');
const { signToken } = require('../config/auth');

/**
 * Handle user login
 */
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Authenticate user
    const user = await registerService.authenticateUser(email.trim(), password);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    console.log(`🔐 Account #${user.id} signed in`);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        id: user.id,
        name: user.display_name,
        email: user.email,
        role: user.role,
        createdAt: user.created_at,
        token: signToken(user)
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

module.exports = {
  loginUser
};
