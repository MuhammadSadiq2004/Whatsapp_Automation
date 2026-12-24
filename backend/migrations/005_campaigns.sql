-- ============================================================
-- 005_campaigns.sql   (Phase 5)
-- Run after 004_tickets.sql. Safe to re-run.
--
-- Contacts with marketing opt-in/opt-out, WhatsApp message templates synced
-- from Meta, and broadcast campaigns with per-recipient delivery tracking.
-- ============================================================

-- ------------------------------------------------------------
-- CONTACTS: every customer of a brand
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contacts (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid        TEXT NOT NULL,
  phone            TEXT NOT NULL,                 -- digits only, with country code
  name             TEXT,
  tags             TEXT[] NOT NULL DEFAULT '{}',
  source           TEXT NOT NULL DEFAULT 'whatsapp' CHECK (source IN ('whatsapp', 'import', 'manual')),
  -- Marketing consent. Customers who message the brand are opted in; imported
  -- contacts only when the brand confirms they agreed.
  opted_in         BOOLEAN NOT NULL DEFAULT false,
  opted_in_at      TIMESTAMPTZ,
  opted_out_at     TIMESTAMPTZ,                   -- set by STOP; never sent marketing while set
  opt_out_reason   TEXT,
  first_seen_at    TIMESTAMPTZ,
  last_seen_at     TIMESTAMPTZ,                   -- last message from the customer
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_uuid, phone)
);
CREATE INDEX IF NOT EXISTS idx_contacts_user_seen ON contacts (user_uuid, last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_contacts_tags ON contacts USING GIN (tags);

DROP TRIGGER IF EXISTS trg_contacts_updated_at ON contacts;
CREATE TRIGGER trg_contacts_updated_at BEFORE UPDATE ON contacts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- WHATSAPP_TEMPLATES: copy of the brand's templates on Meta
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS whatsapp_templates (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid     TEXT NOT NULL,
  meta_id       TEXT,
  name          TEXT NOT NULL,
  language      TEXT NOT NULL,
  category      TEXT,                              -- MARKETING, UTILITY, AUTHENTICATION
  status        TEXT,                              -- APPROVED, PENDING, REJECTED, PAUSED, DISABLED
  body_text     TEXT,
  param_count   INTEGER NOT NULL DEFAULT 0,        -- {{1}}..{{n}} in the body
  components    JSONB NOT NULL DEFAULT '[]'::jsonb,
  synced_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_uuid, name, language)
);

-- ------------------------------------------------------------
-- CAMPAIGNS
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS campaigns (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid          TEXT NOT NULL,
  name               TEXT NOT NULL,
  template_name      TEXT NOT NULL,
  template_language  TEXT NOT NULL,
  template_body      TEXT,                          -- copy for display
  body_params        JSONB NOT NULL DEFAULT '[]'::jsonb,  -- values for {{1}}..; "{name}" = contact's name
  audience           JSONB NOT NULL DEFAULT '{}'::jsonb,  -- { tags: [], last_seen_days: n }
  status             TEXT NOT NULL DEFAULT 'sending'
                     CHECK (status IN ('sending', 'paused', 'completed', 'cancelled')),
  status_reason      TEXT,
  recipient_count    INTEGER NOT NULL DEFAULT 0,
  created_by         TEXT,
  started_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_campaigns_user ON campaigns (user_uuid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_campaigns_sending ON campaigns (status) WHERE status = 'sending';

DROP TRIGGER IF EXISTS trg_campaigns_updated_at ON campaigns;
CREATE TRIGGER trg_campaigns_updated_at BEFORE UPDATE ON campaigns
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- CAMPAIGN_RECIPIENTS: one row per contact per campaign
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS campaign_recipients (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id   UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_uuid     TEXT NOT NULL,
  contact_id    UUID REFERENCES contacts(id) ON DELETE SET NULL,
  phone         TEXT NOT NULL,
  name          TEXT,
  status        TEXT NOT NULL DEFAULT 'queued'
                CHECK (status IN ('queued', 'sending', 'sent', 'delivered', 'read', 'failed', 'skipped')),
  external_id   TEXT,                              -- wamid
  error         TEXT,
  sent_at       TIMESTAMPTZ,
  delivered_at  TIMESTAMPTZ,
  read_at       TIMESTAMPTZ,
  failed_at     TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, phone)
);
CREATE INDEX IF NOT EXISTS idx_recipients_queue ON campaign_recipients (campaign_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS uq_recipients_external_id
  ON campaign_recipients (user_uuid, external_id) WHERE external_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_campaign_recipients_updated_at ON campaign_recipients;
CREATE TRIGGER trg_campaign_recipients_updated_at BEFORE UPDATE ON campaign_recipients
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- Existing customers become contacts (opted in: they messaged the brand)
-- ------------------------------------------------------------
INSERT INTO contacts (user_uuid, phone, name, source, opted_in, opted_in_at, first_seen_at, last_seen_at)
SELECT user_uuid, contact_phone, contact_name, 'whatsapp', true, COALESCE(created_at, now()),
       created_at, COALESCE(last_inbound_at, last_message_at)
FROM chatbot_conversations
WHERE contact_phone ~ '^[0-9]{8,15}$'
ON CONFLICT (user_uuid, phone) DO NOTHING;
