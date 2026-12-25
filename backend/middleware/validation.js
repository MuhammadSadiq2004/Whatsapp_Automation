/** Checks the login and sign-up forms before anything else sees them. */

// No spaces or slashes: the email is also the name of a folder (whatsappService) and part of URLs
const EMAIL = /^[a-z0-9.!#$%&'*+=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const PHONE = /^[\+]?[(]?[0-9]{1,4}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,9}$/;
// Same lists as the users table
const USER_TYPES = ['Business Owner', 'Manager', 'Individual', 'Developer'];
const ACCOUNT_TYPES = ['Free', 'Pro', 'Enterprise'];
const MAX_PASSWORD_BYTES = 72; // bcrypt ignores anything after this

const text = (value) => (typeof value === 'string' ? value.trim() : '');
const answer = (res, next, errors) => (errors.length ? res.status(400).json({ success: false, errors }) : next());

const validateLogin = (req, res, next) => {
  const { email, password } = req.body || {};
  const errors = [];
  if (!text(email)) errors.push('Email is required');
  else if (text(email).length > 254 || !EMAIL.test(text(email))) errors.push('Email format is invalid');
  if (typeof password !== 'string' || !password) errors.push('Password is required');
  else if (password.length > 1000) errors.push('Password is too long');
  answer(res, next, errors);
};

const newPasswordProblem = (password) => {
  if (typeof password !== 'string' || !password) return 'Password is required';
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) return `Password can be ${MAX_PASSWORD_BYTES} characters at most`;
  return null;
};

const isToken = (token) => typeof token === 'string' && token.length < 8000 && token.split('.').length === 3;

const validateGoogle = (req, res, next) => answer(res, next, isToken(req.body?.token) ? [] : ['Sign in with Google again']);

const validateGoogleRegister = (req, res, next) => {
  const { token, name, company, userType, agreeToTerms } = req.body || {};
  const errors = [];
  if (!isToken(token)) errors.push('Sign in with Google again');
  if (text(name).length < 2 || text(name).length > 120) errors.push('Enter your name');
  if (text(company).length > 200) errors.push('Company name is too long');
  if (!USER_TYPES.includes(text(userType))) errors.push(`User type must be one of: ${USER_TYPES.join(', ')}`);
  if (agreeToTerms !== true) errors.push('You must agree to the terms and conditions');
  answer(res, next, errors);
};

const validateForgot = (req, res, next) => {
  const email = text(req.body?.email);
  answer(res, next, !email || email.length > 254 || !EMAIL.test(email) ? ['Enter a valid email address'] : []);
};

const validateReset = (req, res, next) => {
  const { token, password } = req.body || {};
  const problem = !isToken(token) ? 'This link is not complete' : newPasswordProblem(password);
  answer(res, next, problem ? [problem] : []);
};

const validateRegister = (req, res, next) => {
  const { name, email, password, confirmPassword, phone, company, description, userType, accountType, agreeToTerms } = req.body || {};
  const errors = [];

  if (!text(name)) errors.push('Name is required');
  else if (text(name).length < 2) errors.push('Name must be at least 2 characters');
  else if (text(name).length > 120) errors.push('Name is too long');

  if (!text(email)) errors.push('Email is required');
  else if (text(email).length > 254 || !EMAIL.test(text(email))) errors.push('Email format is invalid');

  const passwordProblem = newPasswordProblem(password);
  if (passwordProblem) errors.push(passwordProblem);
  else if (password !== confirmPassword) errors.push('Passwords do not match');

  if (text(phone) && !PHONE.test(text(phone))) errors.push('Phone number format is invalid');
  if (text(company).length > 200) errors.push('Company name is too long');
  if (text(description).length > 2000) errors.push('Description is too long');
  if (!USER_TYPES.includes(text(userType))) errors.push(`User type must be one of: ${USER_TYPES.join(', ')}`);
  if (!ACCOUNT_TYPES.includes(text(accountType))) errors.push(`Account type must be one of: ${ACCOUNT_TYPES.join(', ')}`);
  if (agreeToTerms !== true && agreeToTerms !== 'true') errors.push('You must agree to the terms and conditions');
  answer(res, next, errors);
};

module.exports = { validateLogin, validateRegister, validateForgot, validateReset, validateGoogle, validateGoogleRegister };
