-- ============================================================
-- 003_structured_bot.sql   (Phase 2)
-- Run after 002_whatsapp_cloud_api.sql. Safe to re-run.
--
-- Orders now hold their line items with server-side prices, and each
-- customer message keeps what the AI understood about it.
-- ============================================================

-- ------------------------------------------------------------
-- ORDERS: line items, priced from the products table (never by the AI)
-- ------------------------------------------------------------
-- [{ "product_id": "...", "name": "...", "quantity": 2, "unit_price": 3.5, "line_total": 7.0 }]
ALTER TABLE orders ADD COLUMN IF NOT EXISTS items           JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency        TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_name   TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS conversation_id UUID REFERENCES chatbot_conversations(id) ON DELETE SET NULL;

-- ------------------------------------------------------------
-- CHATBOT_MESSAGES: what the AI understood about each customer message
-- ------------------------------------------------------------
ALTER TABLE chatbot_messages ADD COLUMN IF NOT EXISTS sentiment TEXT;
-- Full structured result (intent, complaint details, ordered items...).
-- Phase 3 builds complaint tickets from this.
ALTER TABLE chatbot_messages ADD COLUMN IF NOT EXISTS ai JSONB;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chatbot_messages_sentiment_check') THEN
    ALTER TABLE chatbot_messages ADD CONSTRAINT chatbot_messages_sentiment_check
      CHECK (sentiment IS NULL OR sentiment IN ('positive', 'neutral', 'negative'));
  END IF;
END $$;

-- ------------------------------------------------------------
-- CHATBOT_CONVERSATIONS: state is now
--   'idle'                   nothing pending
--   'awaiting_confirmation'  order_data holds a priced draft order waiting for YES
-- ------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_products_user_name ON products (user_uuid, lower(name));
