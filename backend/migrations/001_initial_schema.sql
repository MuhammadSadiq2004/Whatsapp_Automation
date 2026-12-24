-- ============================================================
-- 001_initial_schema.sql
-- Every table the backend uses today, matching the columns the code reads
-- and writes. Run it once in the Supabase SQL Editor on a new project.
--
-- It is safe to re-run: every statement uses IF NOT EXISTS / OR REPLACE.
-- On an existing project it will NOT alter tables that already exist, so
-- compare their columns with the definitions below if something fails.
--
-- Tenant key: every `user_uuid` column holds the owning account's email
-- (lower-case), the same value as users.email and the login token's email.
-- ============================================================

-- pgvector, for the 384-dimension embeddings from all-MiniLM-L6-v2
CREATE EXTENSION IF NOT EXISTS vector;

-- Keeps updated_at current on UPDATE
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ------------------------------------------------------------
-- USERS (brand / business accounts that log in to the dashboard)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id              BIGSERIAL PRIMARY KEY,
  email           TEXT UNIQUE NOT NULL,          -- stored lower-case
  password_hash   TEXT NOT NULL,                 -- bcrypt
  display_name    TEXT NOT NULL,
  phone           TEXT,
  company         TEXT,
  user_type       TEXT NOT NULL CHECK (user_type IN ('Business Owner', 'Manager', 'Individual', 'Developer')),
  account_type    TEXT NOT NULL CHECK (account_type IN ('Free', 'Pro', 'Enterprise')),
  description     TEXT,
  role            TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'staff')),
  agreed_to_terms BOOLEAN NOT NULL DEFAULT false,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- DOCUMENTS (uploaded knowledge-base files)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS documents (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid   TEXT NOT NULL,
  file_name   TEXT NOT NULL,
  file_type   TEXT,                              -- pdf | docx | txt | csv | json
  file_size   BIGINT,                            -- bytes
  file_url    TEXT,
  status      TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'completed', 'failed')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- EMBEDDINGS (one row per chunk of a document, for RAG)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS embeddings (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid    TEXT NOT NULL,
  document_id  UUID REFERENCES documents(id) ON DELETE CASCADE,
  content      TEXT NOT NULL,
  chunk_index  INTEGER,
  embedding    vector(384),
  metadata     JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- PRODUCTS (catalog entered on the dashboard)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS products (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid       TEXT NOT NULL,
  name            TEXT NOT NULL,
  description     TEXT,
  price           NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
  stock_quantity  INTEGER NOT NULL DEFAULT 0,
  image_url       TEXT,
  metadata        JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- ORDERS (placed by customers through the WhatsApp bot)
-- Statuses match orderService.ORDER_STATUSES.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid    TEXT NOT NULL,
  contact      TEXT,                             -- customer's WhatsApp number
  quantity     INTEGER NOT NULL DEFAULT 1,
  description  TEXT,
  total_price  NUMERIC(10, 2) NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'pending'
               CHECK (status IN ('pending', 'confirmed', 'processing', 'completed', 'cancelled')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- CHATBOT_CONVERSATIONS (one per account + customer number)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chatbot_conversations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid        TEXT NOT NULL,
  contact_phone    TEXT NOT NULL,
  state            TEXT NOT NULL DEFAULT 'idle',
  order_data       JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_message_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_uuid, contact_phone)
);

-- ------------------------------------------------------------
-- CHATBOT_MESSAGES (every incoming and outgoing message)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chatbot_messages (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id  UUID REFERENCES chatbot_conversations(id) ON DELETE CASCADE,
  user_uuid        TEXT NOT NULL,
  sender           TEXT,
  direction        TEXT NOT NULL CHECK (direction IN ('incoming', 'outgoing')),
  body             TEXT NOT NULL,
  intent           TEXT,
  message_type     TEXT NOT NULL DEFAULT 'text',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------
-- Indexes
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_documents_user_uuid       ON documents (user_uuid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_embeddings_user_uuid      ON embeddings (user_uuid);
CREATE INDEX IF NOT EXISTS idx_embeddings_document_id    ON embeddings (document_id);
CREATE INDEX IF NOT EXISTS idx_embeddings_vector         ON embeddings USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_products_user_uuid        ON products (user_uuid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_user_uuid          ON orders (user_uuid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conversation     ON chatbot_messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_messages_user_uuid        ON chatbot_messages (user_uuid, created_at DESC);

-- ------------------------------------------------------------
-- updated_at triggers
-- ------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON products;
CREATE TRIGGER trg_products_updated_at BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON orders;
CREATE TRIGGER trg_orders_updated_at BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_conversations_updated_at ON chatbot_conversations;
CREATE TRIGGER trg_conversations_updated_at BEFORE UPDATE ON chatbot_conversations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Row Level Security is not enabled here: the backend currently connects with
-- the anon key, and turning RLS on without policies would block it. Switching
-- the backend to the service_role key and enabling RLS is a later step.
