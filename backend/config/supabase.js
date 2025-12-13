require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

// Supabase configuration from environment variables
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

// Validate environment variables
if (!supabaseUrl) {
  throw new Error('⚠️  Error: SUPABASE_URL is not set in .env file. Please add it to backend/.env');
}

if (!supabaseKey) {
  throw new Error('⚠️  Error: SUPABASE_ANON_KEY is not set in .env file. Please add it to backend/.env');
}

// Create Supabase client
const supabase = createClient(supabaseUrl, supabaseKey);

console.log('✅ Supabase client initialized successfully');

module.exports = supabase;

