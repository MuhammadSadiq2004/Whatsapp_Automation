-- ============================================================
-- 002_whatsapp_cloud_api.sql   (Phase 1)
-- Run after 001_initial_schema.sql. Safe to re-run.
--
-- Adds each brand's WhatsApp Cloud API number, and the fields needed to
-- skip duplicate webhook deliveries and track delivery receipts.
-- ============================================================

-- ------------------------------------------------------------
-- WHATSAPP_ACCOUNTS: one Cloud API number per brand (for now)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS whatsapp_accounts (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid               TEXT NOT NULL UNIQUE,      -- owning account's email
  provider                TEXT NOT NULL DEFAULT 'cloud_api' CHECK (provider IN ('cloud_api')),
  phone_number_id         TEXT NOT NULL UNIQUE,      -- Meta's id; incoming webhooks are routed by it
  waba_id                 TEXT,                      -- WhatsApp Business Account id
  display_phone_number    TEXT,
  verified_name           TEXT,
  access_token_encrypted  TEXT NOT NULL,             -- AES-256-GCM, see config/crypto.js
  status                  TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_whatsapp_accounts_updated_at ON whatsapp_accounts;
CREATE TRIGGER trg_whatsapp_accounts_updated_at BEFORE UPDATE ON whatsapp_accounts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- CHATBOT_CONVERSATIONS: customer's WhatsApp name and the 24-hour window
-- ------------------------------------------------------------
ALTER TABLE chatbot_conversations ADD COLUMN IF NOT EXISTS contact_name    TEXT;
-- Last message FROM the customer. Free-form replies are only allowed by
-- WhatsApp within 24 hours of this; after that only templates can be sent.
ALTER TABLE chatbot_conversations ADD COLUMN IF NOT EXISTS last_inbound_at TIMESTAMPTZ;

-- ------------------------------------------------------------
-- CHATBOT_MESSAGES: transport, WhatsApp message id and delivery status
-- ------------------------------------------------------------
ALTER TABLE chatbot_messages ADD COLUMN IF NOT EXISTS provider     TEXT;   -- cloud_api | baileys | web
-- WhatsApp's message id ("wamid..." on the Cloud API). Unique per account, so a
-- webhook that Meta delivers twice is stored once and answered once.
ALTER TABLE chatbot_messages ADD COLUMN IF NOT EXISTS external_id  TEXT;
-- Outgoing messages only: sent -> delivered -> read, or failed
ALTER TABLE chatbot_messages ADD COLUMN IF NOT EXISTS status       TEXT;
ALTER TABLE chatbot_messages ADD COLUMN IF NOT EXISTS status_at    TIMESTAMPTZ;
ALTER TABLE chatbot_messages ADD COLUMN IF NOT EXISTS error        TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chatbot_messages_status_check') THEN
    ALTER TABLE chatbot_messages ADD CONSTRAINT chatbot_messages_status_check
      CHECK (status IS NULL OR status IN ('pending', 'sent', 'delivered', 'read', 'failed'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_messages_external_id
  ON chatbot_messages (user_uuid, external_id) WHERE external_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_messages_external_id ON chatbot_messages (external_id);
