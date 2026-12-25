/**
 * Passwords, reset emails and Google sign-in are Supabase Auth's job. The `users` table stays
 * the account itself, and the app keeps issuing its own login token (config/auth.js).
 * The two are matched by email.
 */
const crypto = require('crypto');
const supabase = require('../config/supabase');

const fail = (error) => { throw Object.assign(new Error(error.message || 'Supabase Auth failed'), { code: error.code, status: error.status }); };
// email_proven: this person has shown the address is theirs (Google, or an emailed link)
const PROVEN = { app_metadata: { email_proven: true } };

/** Set the password of the login for this email, creating the login if there is none. */
const savePassword = async (email, password) => {
  const fields = { password, email_confirm: true, app_metadata: { email_proven: false } };
  const { error } = await supabase.auth.admin.createUser({ email, ...fields });
  if (!error) return;
  if (error.code !== 'email_exists') fail(error);
  // Left over from a Google sign-up that was never finished. generateLink sends nothing; it tells us the id.
  const found = await supabase.auth.admin.generateLink({ type: 'magiclink', email });
  if (found.error) fail(found.error);
  const updated = await supabase.auth.admin.updateUserById(found.data.user.id, fields);
  if (updated.error) fail(updated.error);
};

/** True if the email and password belong together. */
const checkPassword = async (email, password, ip) => {
  const { error } = await supabase.authClient(ip).auth.signInWithPassword({ email, password });
  if (!error) return true;
  if (['invalid_credentials', 'email_not_confirmed', 'user_banned'].includes(error.code)) return false;
  return fail(error);
};

const sendResetEmail = async (email, redirectTo, ip) => {
  const { error } = await supabase.authClient(ip).auth.resetPasswordForEmail(email, { redirectTo });
  if (error) fail(error);
};

/** The Supabase user a token from an emailed link or from Google belongs to, or null. */
const userOf = async (token) => {
  const { data, error } = await supabase.authClient().auth.getUser(token);
  if (!error) return data.user;
  if (error.status >= 400 && error.status < 500) return null;
  return fail(error);
};

/** Ends every Supabase session of this person, so the token can't be used again. */
const signOut = async (token) => {
  const { error } = await supabase.auth.admin.signOut(token, 'global');
  if (error) console.error('❌ Supabase sign-out:', error.message);
};

/** New password, using the token from the emailed link. False if the link is no good. */
const resetPassword = async (token, password) => {
  const user = await userOf(token);
  if (!user) return false;
  const { error } = await supabase.auth.admin.updateUserById(user.id, { password, ...PROVEN });
  if (error) fail(error); // a new password also ends every session, so the link can't be used again
  return true;
};

/** Who Google says this is, or null if the token did not come from signing in with Google. */
const googleUser = async (token) => {
  const user = await userOf(token); // checks the signature, so the contents below can be trusted
  if (!user?.email) return null;
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
  const email = user.email.toLowerCase();
  const google = user.identities?.find((i) => i.provider === 'google' && i.identity_data?.email?.toLowerCase() === email);
  if (!google?.identity_data.email_verified || !claims.amr?.some((a) => a.method === 'oauth')) return null;
  return { id: user.id, email, name: google.identity_data.full_name || google.identity_data.name || '', proven: !!user.app_metadata?.email_proven };
};

/**
 * Google has shown who owns this address. A password set before that by someone who never
 * showed it (they could have signed up with another person's email) stops working.
 */
const proveByGoogle = async (person) => {
  if (person.proven) return;
  const { error } = await supabase.auth.admin.updateUserById(person.id, { password: crypto.randomBytes(48).toString('base64url'), ...PROVEN });
  if (error) fail(error);
};

module.exports = { savePassword, checkPassword, sendResetEmail, resetPassword, googleUser, proveByGoogle, signOut };
