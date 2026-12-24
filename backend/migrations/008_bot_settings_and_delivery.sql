-- ============================================================
-- 008_bot_settings_and_delivery.sql
-- Run after 007_lock_down_api_access.sql. Safe to re-run.
--
-- Orders keep the delivery address the customer confirmed, and each brand
-- chooses how its bot talks. Until this has been run the bot works as before:
-- friendly style, no address question, no status messages.
-- ============================================================

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_address TEXT;

-- One row per brand; no row means the defaults
CREATE TABLE IF NOT EXISTS public.bot_settings (
  user_uuid      TEXT PRIMARY KEY,
  style          TEXT NOT NULL DEFAULT 'friendly'
                 CHECK (style IN ('friendly', 'professional', 'casual', 'brief')),
  instructions   TEXT CHECK (char_length(instructions) <= 1000),  -- the brand's own notes for the bot
  ask_address    BOOLEAN NOT NULL DEFAULT true,    -- an order needs a delivery address
  notify_status  BOOLEAN NOT NULL DEFAULT false,   -- message the customer when their order moves on
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_bot_settings_updated_at ON public.bot_settings;
CREATE TRIGGER trg_bot_settings_updated_at BEFORE UPDATE ON public.bot_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Same rule as 007: only the backend's secret key may touch it.
-- (The roles exist on Supabase; a plain Postgres may not have them.)
ALTER TABLE public.bot_settings ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    REVOKE ALL ON public.bot_settings FROM anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.bot_settings TO service_role;
  END IF;
END $$;
