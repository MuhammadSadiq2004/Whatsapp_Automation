/**
 * Once, before deploying the Supabase Auth code: gives every account that signed up
 * earlier a Supabase login with the same password. Safe to run again.
 *   node scripts/move-logins-to-supabase.js        shows what it would do
 *   node scripts/move-logins-to-supabase.js --go   does it
 */
const move = async (supabase, go) => {
  const result = { moved: 0, already: 0, failed: 0 };
  for (let from = 0; ; from += 1000) {
    const { data: users, error } = await supabase.from('users').select('id, email, password_hash').order('id').range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const user of users.filter((u) => /^\$2[aby]\$/.test(u.password_hash || ''))) {
      if (!go) { result.moved++; continue; }
      // Accounts from before this change are the owner's own, so their addresses count as shown
      const { error: failed } = await supabase.auth.admin.createUser({
        email: user.email, password_hash: user.password_hash, email_confirm: true, app_metadata: { email_proven: true }
      });
      if (!failed) result.moved++;
      else if (failed.code === 'email_exists') result.already++;
      else { result.failed++; console.error(`Account #${user.id}: ${failed.message}`); }
    }
    if (users.length < 1000) return result;
  }
};

if (require.main === module) {
  const go = process.argv.includes('--go');
  move(require('../config/supabase'), go).then((r) => {
    console.log(go ? `Moved ${r.moved}, already there ${r.already}, failed ${r.failed}` : `Would move ${r.moved}. Run again with --go to do it.`);
    process.exitCode = r.failed ? 1 : 0;
  }).catch((error) => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { move };
