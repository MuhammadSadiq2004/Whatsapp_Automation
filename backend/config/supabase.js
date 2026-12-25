require('dotenv').config({ quiet: true });
const { createClient } = require('@supabase/supabase-js');

// The backend is the only thing that talks to the database, so it uses the
// project's SECRET key (Project Settings > API Keys: the "secret" key, or the
// legacy "service_role" key). Never put this key in the frontend.
//
// The public anon/publishable key has no access to any table
// (migrations/007_lock_down_api_access.sql), so it can't be used here.
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl) {
  throw new Error('⚠️  Error: SUPABASE_URL is not set in .env file. Please add it to backend/.env');
}

if (!supabaseKey) {
  throw new Error(
    '⚠️  Error: SUPABASE_SERVICE_ROLE_KEY is not set in backend/.env. Copy the project\'s secret key ' +
    '(Supabase dashboard > Project Settings > API Keys) into it. The anon key no longer has database access.'
  );
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false }
});

/**
 * A throwaway client for one login. Signing in on the client above would make its
 * database calls run as that person instead of the backend.
 * `ip` is the visitor's, for Supabase's own rate limits (used when IP forwarding is on).
 */
supabase.authClient = (ip) => createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
  global: { headers: ip ? { 'Sb-Forwarded-For': ip } : {} }
});

console.log('✅ Supabase client initialized successfully');

module.exports = supabase;
