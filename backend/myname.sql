-- USERS (multi-tenant support)
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  phone TEXT, -- Optional phone number
  company TEXT, -- Optional company name
  user_type TEXT NOT NULL, -- Business Owner, Manager, Individual, Developer
  account_type TEXT NOT NULL, -- Free, Pro, Enterprise
  description TEXT, -- Optional description (max 200 chars)
  role TEXT DEFAULT 'owner', -- owner | admin | staff (derived from user_type)
  agreed_to_terms BOOLEAN DEFAULT false NOT NULL, -- Terms agreement status
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Create indexes for better query performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_account_type ON users(account_type);
CREATE INDEX idx_users_created_at ON users(created_at);

-- Add constraint for account_type values
ALTER TABLE users ADD CONSTRAINT check_account_type 
  CHECK (account_type IN ('Free', 'Pro', 'Enterprise'));

-- Add constraint for user_type values
ALTER TABLE users ADD CONSTRAINT check_user_type 
  CHECK (user_type IN ('Business Owner', 'Manager', 'Individual', 'Developer'));

-- Add constraint for role values
ALTER TABLE users ADD CONSTRAINT check_role 
  CHECK (role IN ('owner', 'admin', 'staff'));

-- WHATSAPP ACCOUNTS (Cloud API tokens per user)
CREATE TABLE whatsapp_accounts (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  phone_number TEXT,
  phone_number_id TEXT,
  whatsapp_business_account_id TEXT,
  access_token TEXT,  -- encrypt at app-level
  webhook_verify_token TEXT,
  connected_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);
-- CONTACTS
CREATE TABLE contacts (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  phone TEXT NOT NULL,
  name TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- GROUPS (Custom groups created by user)
CREATE TABLE groups (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  members JSONB, -- { "contact_ids": [1,2,3] }
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE messages (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  whatsapp_account_id BIGINT REFERENCES whatsapp_accounts(id) ON DELETE CASCADE,
  contact_id BIGINT REFERENCES contacts(id) ON DELETE SET NULL,

  external_message_id TEXT,   -- WhatsApp message ID
  direction TEXT NOT NULL,    -- inbound | outbound
  message_type TEXT DEFAULT 'text', -- text | image | template | audio | video
  body TEXT,
  media_url TEXT,
  metadata JSONB,

  status TEXT DEFAULT 'sent',      -- sent | delivered | read | failed
  error TEXT,

  created_at TIMESTAMPTZ DEFAULT now(),
  delivered_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ
);
-- Campaign master record
CREATE TABLE campaigns (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  
  name TEXT,
  message_body TEXT,
  message_type TEXT DEFAULT 'text', -- text | media
  media_url TEXT,

  schedule_at TIMESTAMPTZ,      -- when campaign is supposed to run
  send_to JSONB,                -- { "contacts": [], "groups": [] }

  status TEXT DEFAULT 'scheduled', 
  -- scheduled | running | done | failed

  created_at TIMESTAMPTZ DEFAULT now()
);

-- Campaign execution logs (per contact message)
CREATE TABLE campaign_logs (
  id BIGSERIAL PRIMARY KEY,
  campaign_id BIGINT REFERENCES campaigns(id) ON DELETE CASCADE,
  contact_id BIGINT REFERENCES contacts(id) ON DELETE SET NULL,

  message_id BIGINT REFERENCES messages(id) ON DELETE SET NULL,

  status TEXT DEFAULT 'queued', 
  -- queued | sent | delivered | read | failed

  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE templates (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,

  name TEXT,
  body TEXT,
  type TEXT DEFAULT 'text',          -- text | image | button
  whatsapp_template_id TEXT,         -- Official WhatsApp template ID

  created_at TIMESTAMPTZ DEFAULT now()
);
-- Conversation sessions per user phone
CREATE TABLE conversations (
  id BIGSERIAL PRIMARY KEY,
  contact_phone TEXT NOT NULL,
  contact_id BIGINT REFERENCES contacts(id) ON DELETE SET NULL,

  last_message_at TIMESTAMPTZ DEFAULT now(),
  status TEXT DEFAULT 'active', -- active | closed

  created_at TIMESTAMPTZ DEFAULT now()
);

-- Messages within chatbot conversation
CREATE TABLE conversation_messages (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT REFERENCES conversations(id) ON DELETE CASCADE,

  direction TEXT NOT NULL,  -- inbound | outbound
  message_type TEXT DEFAULT 'text',
  body TEXT,
  metadata JSONB,

  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE orders (
  id BIGSERIAL PRIMARY KEY,
  conversation_id BIGINT REFERENCES conversations(id) ON DELETE SET NULL,
  contact_phone TEXT,
  contact_id BIGINT REFERENCES contacts(id) ON DELETE SET NULL,

  order_data JSONB, -- { "items": [...], "quantity": ..., "address": {...} }
  status TEXT DEFAULT 'pending',  -- pending | confirmed | shipped | done

  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE TABLE product_catalog (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,

  title TEXT,
  description TEXT,
  price NUMERIC,
  image_url TEXT,
  metadata JSONB,

  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idx_messages_user ON messages(user_id);
CREATE INDEX idx_messages_contact ON messages(contact_id);
CREATE INDEX idx_campaign_schedule ON campaigns(schedule_at);
CREATE INDEX idx_convo_phone ON conversations(contact_phone);
CREATE INDEX idx_orders_contact ON orders(contact_id);

-- ============================================
-- CHATBOT RAG SYSTEM TABLES
-- ============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
-- Enable pgvector extension for embeddings
CREATE EXTENSION IF NOT EXISTS "vector";

-- CHATBOTS table (RAG chatbot instances)
CREATE TABLE chatbots (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  whatsapp_number TEXT, -- WhatsApp number linked to this chatbot
  status TEXT DEFAULT 'inactive', -- active | inactive
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- DOCUMENTS table (uploaded files for RAG)
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT, -- pdf | docx | txt | csv | json
  file_size BIGINT, -- in bytes
  file_url TEXT, -- storage URL if files are stored externally
  status TEXT DEFAULT 'processing', -- processing | completed | failed
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- EMBEDDINGS table (vector embeddings for RAG)
CREATE TABLE embeddings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  content TEXT NOT NULL, -- chunked text content
  chunk_index INTEGER, -- order of chunk in document
  embedding vector(384), -- 384 dimensions for all-MiniLM-L6-v2
  metadata JSONB, -- additional metadata (page number, section, etc.)
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- PRODUCTS table (for order management)
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10, 2) NOT NULL,
  stock_quantity INTEGER DEFAULT 0,
  image_url TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Update ORDERS table to match plan requirements
-- Drop existing orders table if it exists and recreate
DROP TABLE IF EXISTS orders CASCADE;

CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
  user_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
  contact_phone TEXT, -- WhatsApp number of customer
  contact_id BIGINT REFERENCES contacts(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'pending', -- pending | confirmed | shipped | delivered | cancelled
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  customer_name TEXT,
  customer_address TEXT,
  customer_phone TEXT,
  metadata JSONB, -- additional order data
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- ORDER_ITEMS table
CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id) ON DELETE SET NULL,
  product_name TEXT, -- denormalized for historical records
  quantity INTEGER NOT NULL DEFAULT 1,
  price NUMERIC(10, 2) NOT NULL, -- price at time of order
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- WHATSAPP_CHATBOT_MAPPINGS table (link WhatsApp numbers to chatbots)
CREATE TABLE whatsapp_chatbot_mappings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
  whatsapp_number TEXT NOT NULL,
  whatsapp_account_id BIGINT REFERENCES whatsapp_accounts(id) ON DELETE SET NULL,
  status TEXT DEFAULT 'active', -- active | inactive
  connected_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(whatsapp_number, chatbot_id)
);

-- CHATBOT_CONVERSATIONS table (conversation state for order flow)
CREATE TABLE chatbot_conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
  contact_phone TEXT NOT NULL,
  contact_id BIGINT REFERENCES contacts(id) ON DELETE SET NULL,
  conversation_state TEXT DEFAULT 'idle', -- idle | ordering | collecting_info | confirming
  order_data JSONB, -- temporary order data during conversation
  last_message_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(chatbot_id, contact_phone)
);

-- CHATBOT_MESSAGES table (log all chatbot interactions)
CREATE TABLE chatbot_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  chatbot_id UUID REFERENCES chatbots(id) ON DELETE CASCADE,
  conversation_id UUID REFERENCES chatbot_conversations(id) ON DELETE CASCADE,
  direction TEXT NOT NULL, -- inbound | outbound
  message_type TEXT DEFAULT 'text', -- text | image | button
  body TEXT NOT NULL,
  intent TEXT, -- question | order | general
  rag_context JSONB, -- retrieved context used for response
  gemini_response TEXT, -- full response from Gemini
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Create indexes for better query performance
CREATE INDEX idx_chatbots_user_id ON chatbots(user_id);
CREATE INDEX idx_chatbots_whatsapp_number ON chatbots(whatsapp_number);
CREATE INDEX idx_documents_chatbot_id ON documents(chatbot_id);
CREATE INDEX idx_embeddings_chatbot_id ON embeddings(chatbot_id);
CREATE INDEX idx_embeddings_document_id ON embeddings(document_id);
CREATE INDEX idx_embeddings_vector ON embeddings USING ivfflat (embedding vector_cosine_ops);
CREATE INDEX idx_products_chatbot_id ON products(chatbot_id);
CREATE INDEX idx_orders_chatbot_id ON orders(chatbot_id);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_contact_phone ON orders(contact_phone);
CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_product_id ON order_items(product_id);
CREATE INDEX idx_whatsapp_mappings_chatbot_id ON whatsapp_chatbot_mappings(chatbot_id);
CREATE INDEX idx_whatsapp_mappings_number ON whatsapp_chatbot_mappings(whatsapp_number);
CREATE INDEX idx_chatbot_conversations_chatbot_id ON chatbot_conversations(chatbot_id);
CREATE INDEX idx_chatbot_conversations_phone ON chatbot_conversations(contact_phone);
CREATE INDEX idx_chatbot_messages_chatbot_id ON chatbot_messages(chatbot_id);
CREATE INDEX idx_chatbot_messages_conversation_id ON chatbot_messages(conversation_id);
CREATE INDEX idx_chatbot_messages_created_at ON chatbot_messages(created_at);
