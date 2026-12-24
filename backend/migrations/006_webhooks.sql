-- ============================================================
-- 006_webhooks.sql   (Phase 6)
-- Run after 005_campaigns.sql. Safe to re-run.
--
-- Outgoing webhooks: a brand registers URLs of its own systems (CRM,
-- helpdesk, Zapier...) and we POST signed events to them, with retries.
-- ============================================================

CREATE TABLE IF NOT EXISTS webhook_endpoints (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid             TEXT NOT NULL,
  url                   TEXT NOT NULL,
  description           TEXT,
  secret_encrypted      TEXT NOT NULL,          -- signing secret, encrypted with TOKEN_ENCRYPTION_KEY
  events                TEXT[] NOT NULL DEFAULT '{}',
  active                BOOLEAN NOT NULL DEFAULT true,
  disabled_reason       TEXT,
  consecutive_failures  INTEGER NOT NULL DEFAULT 0,
  last_success_at       TIMESTAMPTZ,
  last_failure_at       TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_webhook_endpoints_user ON webhook_endpoints (user_uuid);

DROP TRIGGER IF EXISTS trg_webhook_endpoints_updated_at ON webhook_endpoints;
CREATE TRIGGER trg_webhook_endpoints_updated_at BEFORE UPDATE ON webhook_endpoints
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- One row per event per endpoint
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_id      UUID NOT NULL REFERENCES webhook_endpoints(id) ON DELETE CASCADE,
  user_uuid        TEXT NOT NULL,
  event_id         UUID NOT NULL,               -- same for every endpoint receiving this event
  event            TEXT NOT NULL,
  payload          JSONB NOT NULL,
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'delivering', 'succeeded', 'failed')),
  attempts         INTEGER NOT NULL DEFAULT 0,
  next_attempt_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  response_code    INTEGER,
  response_body    TEXT,                        -- first 500 characters
  error            TEXT,
  duration_ms      INTEGER,
  delivered_at     TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_due ON webhook_deliveries (next_attempt_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_endpoint ON webhook_deliveries (endpoint_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_webhook_deliveries_updated_at ON webhook_deliveries;
CREATE TRIGGER trg_webhook_deliveries_updated_at BEFORE UPDATE ON webhook_deliveries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
