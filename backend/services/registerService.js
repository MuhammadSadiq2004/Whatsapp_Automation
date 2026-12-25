const supabase = require('../config/supabase');
const bcrypt = require('bcrypt');

const SALT_ROUNDS = 10;
// Compared with when the email is unknown, so the answer takes as long as for a real account
const NOBODY = bcrypt.hashSync('nobody has this password', SALT_ROUNDS);

/**
 * Save a new account. The fields were checked by validateRegister.
 * Throws with code 'EMAIL_TAKEN' when the email already has one.
 */
const createUser = async ({ name, email, password, phone, company, userType, accountType, description }) => {
  const optional = (value) => (typeof value === 'string' && value.trim()) || null;
  const { data, error } = await supabase
    .from('users')
    .insert([{
      email: email.trim().toLowerCase(),
      password_hash: await bcrypt.hash(password, SALT_ROUNDS),
      display_name: name.trim(),
      phone: optional(phone),
      company: optional(company),
      user_type: userType.trim(),
      account_type: accountType.trim(),
      description: optional(description),
      role: { Manager: 'admin', Individual: 'staff', Developer: 'staff' }[userType.trim()] || 'owner',
      agreed_to_terms: true
    }])
    .select()
    .single();
  if (error?.code === '23505') throw Object.assign(new Error('User with this email already exists'), { code: 'EMAIL_TAKEN' });
  if (error) throw new Error(error.message || 'Failed to save user');
  return data;
};

/** The account with this email and password, or null. Throws when the database can't be asked. */
const authenticateUser = async (email, password) => {
  const { data: user, error } = await supabase.from('users').select('*').eq('email', email.trim().toLowerCase()).maybeSingle();
  if (error) throw new Error(error.message || 'Failed to load the account');
  const matches = await bcrypt.compare(password, user?.password_hash || NOBODY);
  return user && matches ? user : null;
};

module.exports = { createUser, authenticateUser };
