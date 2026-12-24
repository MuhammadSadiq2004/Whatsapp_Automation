const registerService = require('../services/registerService');

/**
 * Handle user registration
 */
const registerUser = async (req, res) => {
  try {
    const { name, email, password, confirmPassword, phone, company, userType, accountType, description, agreeToTerms } = req.body;


    // Check if user already exists
    const existingUser = await registerService.findUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    // Hash password
    const passwordHash = await registerService.hashPassword(password);

    // Determine role based on userType (map to database role)
    let role = 'owner'; // default
    if (userType === 'Manager' || userType === 'Admin') {
      role = 'admin';
    } else if (userType === 'Individual' || userType === 'Developer') {
      role = 'staff';
    }

    // Additional validation (defensive check even though middleware should catch this)
    // Handle empty strings, null, undefined
    const userTypeValue = userType && typeof userType === 'string' ? userType.trim() : (userType || '');
    const accountTypeValue = accountType && typeof accountType === 'string' ? accountType.trim() : (accountType || '');

    if (!userTypeValue || userTypeValue.length === 0) {
      console.error('Validation failed - userType is empty:', { userType, userTypeValue, type: typeof userType });
      return res.status(400).json({
        success: false,
        message: 'User type is required and cannot be empty',
        received: userType
      });
    }

    if (!accountTypeValue || accountTypeValue.length === 0) {
      console.error('Validation failed - accountType is empty:', { accountType, accountTypeValue, type: typeof accountType });
      return res.status(400).json({
        success: false,
        message: 'Account type is required and cannot be empty',
        received: accountType
      });
    }

    // Save user to Supabase
    const userData = {
      email: email.trim(),
      passwordHash,
      name: name.trim(),
      phone: phone ? phone.trim() : null,
      company: company ? company.trim() : null,
      userType: userTypeValue,
      accountType: accountTypeValue,
      description: description ? description.trim() : null,
      role: role,
      agreeToTerms: agreeToTerms === true || agreeToTerms === 'true' || agreeToTerms === 1
    };


    const savedUser = await registerService.saveUser(userData);

    console.log(`📝 New account #${savedUser.id} registered`);

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: {
        id: savedUser.id,
        email: savedUser.email,
        display_name: savedUser.display_name,
        role: savedUser.role,
        createdAt: savedUser.created_at
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    
    // Handle Supabase unique constraint error
    if (error.message && error.message.includes('duplicate key')) {
      return res.status(400).json({
        success: false,
        message: 'User with this email already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

module.exports = {
  registerUser
};
