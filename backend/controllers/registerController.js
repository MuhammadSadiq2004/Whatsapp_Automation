const registerService = require('../services/registerService');

/**
 * Handle user registration
 */
const registerUser = async (req, res) => {
  try {
    const { name, email, password, confirmPassword, phone, company, userType, accountType, description, agreeToTerms, moduleType } = req.body;
    const trimmedPhone = phone && typeof phone === 'string' ? phone.trim() : '';

    // Debug: Log received data
    console.log('Received registration data:', {
      name,
      email,
      userType: userType,
      accountType: accountType,
      moduleType: moduleType,
      userTypeType: typeof userType,
      accountTypeType: typeof accountType,
      hasPhone: !!trimmedPhone,
      hasCompany: !!company,
      agreeToTerms,
      fullBody: JSON.stringify(req.body, null, 2)
    });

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

    // Validate phone (defensive even after middleware)
    if (!trimmedPhone) {
      return res.status(400).json({
        success: false,
        message: 'Phone number is required'
      });
    }

    const phoneRegex = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/;
    if (!phoneRegex.test(trimmedPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Phone number format is invalid'
      });
    }

    // Validate moduleType (must be 'chatbot' or 'scheduler')
    const moduleTypeValue = moduleType && ['chatbot', 'scheduler'].includes(moduleType) ? moduleType : 'chatbot';

    // Save user to Supabase
    const userData = {
      email: email.trim(),
      passwordHash,
      name: name.trim(),
      phone: trimmedPhone,
      company: company ? company.trim() : null,
      userType: userTypeValue,
      accountType: accountTypeValue,
      description: description ? description.trim() : null,
      role: role,
      agreeToTerms: agreeToTerms === true || agreeToTerms === 'true' || agreeToTerms === 1,
      moduleType: moduleTypeValue
    };

    console.log('Controller - Prepared userData:', {
      userType: userData.userType,
      accountType: userData.accountType,
      moduleType: userData.moduleType,
      hasUserType: !!userData.userType,
      hasAccountType: !!userData.accountType
    });

    const savedUser = await registerService.saveUser(userData);

    // Log to console
    console.log('\n📝 New User Registration:');
    console.log('================================');
    console.log(`ID: ${savedUser.id}`);
    console.log(`Name: ${savedUser.display_name}`);
    console.log(`Email: ${savedUser.email}`);
    console.log(`Role: ${savedUser.role}`);
    console.log(`Phone: ${phone || 'Not provided'}`);
    console.log(`Company: ${company || 'Not provided'}`);
    console.log(`User Type: ${userType}`);
    console.log(`Account Type: ${accountType}`);
    console.log(`Module Type: ${savedUser.module_type}`);
    console.log(`Created At: ${savedUser.created_at}`);
    console.log('================================\n');

    res.status(201).json({
      success: true,
      message: 'Registration successful',
      data: {
        id: savedUser.id,
        email: savedUser.email,
        display_name: savedUser.display_name,
        role: savedUser.role,
        moduleType: savedUser.module_type,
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

/**
 * Get all registrations (for admin/testing purposes)
 */
const getAllRegistrations = async (req, res) => {
  try {
    const users = await registerService.getAllUsers();
    res.status(200).json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (error) {
    console.error('Error fetching registrations:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

module.exports = {
  registerUser,
  getAllRegistrations
};
