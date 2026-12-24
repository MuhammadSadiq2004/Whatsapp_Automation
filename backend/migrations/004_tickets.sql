-- ============================================================
-- 004_tickets.sql   (Phase 3)
-- Run after 003_structured_bot.sql. Safe to re-run.
--
-- Complaint tickets, handing a conversation to a person (bot paused),
-- and what staff need to reply from the Inbox.
-- ============================================================

-- ------------------------------------------------------------
-- TICKETS: one per complaint or request for a person
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tickets (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid          TEXT NOT NULL,
  conversation_id    UUID NOT NULL REFERENCES chatbot_conversations(id) ON DELETE CASCADE,
  contact_phone      TEXT NOT NULL,
  contact_name       TEXT,
  source_message_id  UUID REFERENCES chatbot_messages(id) ON DELETE SET NULL,
  category           TEXT NOT NULL DEFAULT 'other'
                     CHECK (category IN ('delivery', 'product_quality', 'wrong_item', 'payment_refund', 'pricing', 'service', 'human_request', 'other')),
  summary            TEXT NOT NULL,
  severity           TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high')),
  status             TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  needs_human        BOOLEAN NOT NULL DEFAULT false,
  escalation_reason  TEXT,
  escalated_at       TIMESTAMPTZ,
  first_response_at  TIMESTAMPTZ,       -- first reply from a person
  resolved_at        TIMESTAMPTZ,
  resolved_by        TEXT CHECK (resolved_by IS NULL OR resolved_by IN ('bot', 'agent')),
  resolution_note    TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- At most one unresolved ticket per conversation; new complaints in the same
-- conversation are added to it.
CREATE UNIQUE INDEX IF NOT EXISTS uq_tickets_one_open_per_conversation
  ON tickets (conversation_id) WHERE status <> 'resolved';
CREATE INDEX IF NOT EXISTS idx_tickets_user_status ON tickets (user_uuid, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_needs_human ON tickets (user_uuid, needs_human) WHERE status <> 'resolved';

DROP TRIGGER IF EXISTS trg_tickets_updated_at ON tickets;
CREATE TRIGGER trg_tickets_updated_at BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ------------------------------------------------------------
-- CHATBOT_CONVERSATIONS: human handoff and how to reply
-- ------------------------------------------------------------
-- While paused, the bot stores customer messages but does not answer them.
ALTER TABLE chatbot_conversations ADD COLUMN IF NOT EXISTS bot_paused    BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE chatbot_conversations ADD COLUMN IF NOT EXISTS paused_at     TIMESTAMPTZ;
ALTER TABLE chatbot_conversations ADD COLUMN IF NOT EXISTS paused_reason TEXT;
-- Transport and address of the customer's latest message, so staff replies
-- go out the same way (cloud_api + wa_id, or baileys + JID).
ALTER TABLE chatbot_conversations ADD COLUMN IF NOT EXISTS provider      TEXT;
ALTER TABLE chatbot_conversations ADD COLUMN IF NOT EXISTS reply_to      TEXT;

CREATE INDEX IF NOT EXISTS idx_conversations_user_recent ON chatbot_conversations (user_uuid, last_message_at DESC);
