const supabase = require('../config/supabase');
const auth = require('./supabaseAuth');

const findByEmail = async (email) => {
  const { data, error } = await supabase.from('users').select('*').eq('email', email.trim().toLowerCase()).maybeSingle();
  if (error) throw new Error(error.message || 'Failed to load the account');
  return data;
};

/** Save the account row. Throws with code 'EMAIL_TAKEN' when the email already has one. */
const insertUser = async ({ name, email, phone, company, userType, accountType, description }) => {
  const optional = (value) => (typeof value === 'string' && value.trim()) || null;
  const { data, error } = await supabase
    .from('users')
    .insert([{
      email: email.trim().toLowerCase(),
      password_hash: '', // Supabase Auth keeps passwords (services/supabaseAuth.js)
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

/** A new account with a password. The fields were checked by validateRegister. */
const createUser = async (fields) => {
  // The row first: its unique email stops a second sign-up from touching the first one's password
  const user = await insertUser(fields);
  try {
    await auth.savePassword(user.email, fields.password);
  } catch (error) {
    await supabase.from('users').delete().eq('id', user.id);
    throw error;
  }
  return user;
};

/** The account with this email and password, or null. Throws when it can't be checked. */
const authenticateUser = async (email, password, ip) =>
  (await auth.checkPassword(email.trim().toLowerCase(), password, ip)) ? findByEmail(email) : null;

module.exports = { createUser, insertUser, findByEmail, authenticateUser };
