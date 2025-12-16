/**
 * Validation middleware for register endpoint
 */

const validateRegister = (req, res, next) => {
  const { name, email, password, confirmPassword, phone, userType, accountType, agreeToTerms } = req.body;
  const errors = [];

  // Name validation
  if (!name || name.trim().length === 0) {
    errors.push('Name is required');
  } else if (name.trim().length < 2) {
    errors.push('Name must be at least 2 characters');
  }

  // Email validation
  if (!email || email.trim().length === 0) {
    errors.push('Email is required');
  } else {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      errors.push('Email format is invalid');
    }
  }

  // Password validation
  if (!password || password.length === 0) {
    errors.push('Password is required');
  } else if (password.length < 8) {
    errors.push('Password must be at least 8 characters');
  }

  // Confirm password validation
  if (!confirmPassword || confirmPassword.length === 0) {
    errors.push('Confirm password is required');
  } else if (password !== confirmPassword) {
    errors.push('Passwords do not match');
  }

  // Phone validation (required)
  const trimmedPhone = phone ? phone.trim() : '';
  const phoneRegex = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/;
  if (!trimmedPhone) {
    errors.push('Phone number is required');
  } else if (!phoneRegex.test(trimmedPhone)) {
    errors.push('Phone number format is invalid');
  }

  // User type validation - must be a non-empty string
  if (userType === undefined || userType === null || userType === '') {
    errors.push('User type is required');
  } else if (typeof userType !== 'string') {
    errors.push('User type must be a string');
  } else if (userType.trim().length === 0) {
    errors.push('User type cannot be empty');
  }

  // Account type validation - must be a non-empty string
  if (accountType === undefined || accountType === null || accountType === '') {
    errors.push('Account type is required');
  } else if (typeof accountType !== 'string') {
    errors.push('Account type must be a string');
  } else if (accountType.trim().length === 0) {
    errors.push('Account type cannot be empty');
  }

  // Terms agreement validation
  if (!agreeToTerms) {
    errors.push('You must agree to the terms and conditions');
  }

  if (errors.length > 0) {
    return res.status(400).json({
      success: false,
      errors: errors
    });
  }

  next();
};

module.exports = {
  validateRegister
};

