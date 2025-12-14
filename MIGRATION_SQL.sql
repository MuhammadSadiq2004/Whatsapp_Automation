-- ============================================================
-- MIGRATION: Change user_uuid from UUID to TEXT
-- ============================================================
-- This migration changes all user_uuid columns from UUID type
-- to TEXT type to support email-based user identification
-- Run this in your Supabase SQL Editor
-- ============================================================

-- 1. Change chatbot_conversations table
ALTER TABLE chatbot_conversations ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;

-- 2. Change chatbot_messages table
ALTER TABLE chatbot_messages ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;

-- 3. Change orders table
ALTER TABLE orders ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;

-- 4. Change embeddings table
ALTER TABLE embeddings ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;

-- 5. Change products table
ALTER TABLE products ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;

-- 6. Change documents table (if exists)
ALTER TABLE documents ALTER COLUMN user_uuid TYPE TEXT USING user_uuid::TEXT;

-- ============================================================
-- Verification Queries (run after migration)
-- ============================================================

-- Check column types
SELECT
    table_name,
    column_name,
    data_type
FROM
    information_schema.columns
WHERE
    column_name = 'user_uuid'
    AND table_schema = 'public'
ORDER BY
    table_name;

-- Sample query to verify data
SELECT user_uuid, contact, description, created_at
FROM orders
LIMIT 5;
