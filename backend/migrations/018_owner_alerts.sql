-- ============================================================
-- 018_owner_alerts.sql
-- Run after 017_growth_plan.sql. Safe to re-run. Changes no existing data.
--
-- Alerts for new orders and waiting customers: the phones and computers shop owners switched them
-- on for. The browser makes the address (endpoint) and the keys.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  endpoint    TEXT PRIMARY KEY,
  user_uuid   TEXT NOT NULL,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON public.push_subscriptions (user_uuid, created_at);

-- Same rule as 007: only the backend's secret key may touch it.
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    REVOKE ALL ON public.push_subscriptions FROM anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO service_role;
  END IF;
END $$;
