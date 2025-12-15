const registerService = require('../services/registerService');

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

    // Log to console
    console.log('\n🔐 User Login:');
    console.log('================================');
    console.log(`ID: ${user.id}`);
    console.log(`Email: ${user.email}`);
    console.log(`Name: ${user.display_name}`);
    console.log(`Role: ${user.role}`);
    console.log(`Timestamp: ${new Date().toISOString()}`);
    console.log('================================\n');

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        id: user.id,
        name: user.display_name,
        email: user.email,
        role: user.role,
        moduleType: user.module_type || 'chatbot',
        createdAt: user.created_at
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
