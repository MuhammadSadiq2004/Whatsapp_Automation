const supabase = require('../config/supabase');
const bcrypt = require('bcrypt');

/**
 * Hash password using bcrypt
 */
const hashPassword = async (password) => {
  const saltRounds = 10;
  return await bcrypt.hash(password, saltRounds);
};

/**
 * Compare password with hash
 */
const comparePassword = async (password, hash) => {
  return await bcrypt.compare(password, hash);
};

/**
 * Save user registration to Supabase
 */
const saveUser = async (userData) => {
  try {
    // Debug: Log what we're about to save
    console.log('Service - userData received:', {
      hasUserType: !!userData.userType,
      userType: userData.userType,
      userTypeType: typeof userData.userType,
      hasAccountType: !!userData.accountType,
      accountType: userData.accountType,
      accountTypeType: typeof userData.accountType,
      fullUserData: JSON.stringify(userData, null, 2)
    });

    // Validate required fields
    if (!userData.userType) {
      throw new Error('User type is required - received: ' + JSON.stringify(userData.userType));
    }
    if (typeof userData.userType === 'string' && userData.userType.trim().length === 0) {
      throw new Error('User type cannot be empty');
    }
    
    if (!userData.accountType) {
      throw new Error('Account type is required - received: ' + JSON.stringify(userData.accountType));
    }
    if (typeof userData.accountType === 'string' && userData.accountType.trim().length === 0) {
      throw new Error('Account type cannot be empty');
    }
    
    if (!userData.name || userData.name.trim().length === 0) {
      throw new Error('Display name is required');
    }

    // Phone required
    const phoneValue = userData.phone && typeof userData.phone === 'string' ? userData.phone.trim() : '';
    const phoneRegex = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/;
    if (!phoneValue) {
      throw new Error('Phone number is required');
    }
    if (!phoneRegex.test(phoneValue)) {
      throw new Error('Phone number format is invalid');
    }

    // Ensure userType and accountType are strings
    const userTypeValue = typeof userData.userType === 'string' ? userData.userType.trim() : String(userData.userType || '');
    const accountTypeValue = typeof userData.accountType === 'string' ? userData.accountType.trim() : String(userData.accountType || '');

    if (!userTypeValue) {
      throw new Error('User type is required and cannot be empty after processing');
    }
    if (!accountTypeValue) {
      throw new Error('Account type is required and cannot be empty after processing');
    }

    console.log('Service - Prepared values:', {
      user_type: userTypeValue,
      account_type: accountTypeValue
    });

    const { data, error } = await supabase
      .from('users')
      .insert([
        {
          email: userData.email.toLowerCase().trim(),
          password_hash: userData.passwordHash,
          display_name: userData.name.trim(),
          phone: phoneValue,
          company: userData.company && userData.company.trim() ? userData.company.trim() : null,
          user_type: userTypeValue,
          account_type: accountTypeValue,
          description: userData.description && userData.description.trim() ? userData.description.trim() : null,
          role: userData.role || 'owner',
          agreed_to_terms: userData.agreeToTerms === true || userData.agreeToTerms === 'true' || userData.agreeToTerms === 1,
          module_type: userData.moduleType || 'chatbot'
        }
      ])
      .select()
      .single();

    if (error) {
      console.error('Supabase error:', error);
      throw new Error(error.message || 'Failed to save user');
    }

    return data;
  } catch (error) {
    console.error('Error saving user:', error);
    throw error;
  }
};

/**
 * Find user by email
 */
const findUserByEmail = async (email) => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('*')
      .eq('email', email.toLowerCase().trim())
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No rows returned
        return null;
      }
      console.error('Supabase error:', error);
      throw new Error(error.message || 'Failed to find user');
    }

    return data;
  } catch (error) {
    console.error('Error finding user:', error);
    return null;
  }
};

/**
 * Authenticate user by email and password
 */
const authenticateUser = async (email, password) => {
  try {
    const user = await findUserByEmail(email);
    
    if (!user) {
      return null;
    }

    const isPasswordValid = await comparePassword(password, user.password_hash);
    
    if (!isPasswordValid) {
      return null;
    }

    // Return user without password hash
    const { password_hash, ...userWithoutPassword } = user;
    return userWithoutPassword;
  } catch (error) {
    console.error('Error authenticating user:', error);
    return null;
  }
};

/**
 * Get all users (for admin/testing purposes)
 */
const getAllUsers = async () => {
  try {
    const { data, error } = await supabase
      .from('users')
      .select('id, email, display_name, phone, company, user_type, account_type, role, created_at, updated_at')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Supabase error:', error);
      throw new Error(error.message || 'Failed to fetch users');
    }

    return data || [];
  } catch (error) {
    console.error('Error fetching users:', error);
    return [];
  }
};

module.exports = {
  hashPassword,
  comparePassword,
  saveUser,
  findUserByEmail,
  authenticateUser,
  getAllUsers
};
