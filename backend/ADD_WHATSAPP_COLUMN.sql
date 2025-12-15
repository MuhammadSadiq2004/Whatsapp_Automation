-- Add whatsapp_number column to users table
-- This column stores the WhatsApp number connected by each user
-- Used for routing incoming messages to the correct user based on their connected WhatsApp

ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp_number VARCHAR(20);

-- Create index for fast lookup by WhatsApp number
CREATE INDEX IF NOT EXISTS idx_users_whatsapp_number ON users(whatsapp_number);

-- Verify the column was added
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'users' AND column_name = 'whatsapp_number';
