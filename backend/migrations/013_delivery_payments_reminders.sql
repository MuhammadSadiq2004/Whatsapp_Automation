-- ============================================================
-- 013_delivery_payments_reminders.sql
-- Run after 012_shopify.sql. Safe to re-run.
--
-- "Out for delivery" with a tracking number, payment screenshots a person
-- checks, reminders for orders nobody confirmed, and the language of each chat.
-- Everything that sends messages is off until the brand switches it on.
-- ============================================================

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_status_check
  CHECK (status IN ('pending', 'confirmed', 'processing', 'shipped', 'completed', 'cancelled'));

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS courier         TEXT,
  ADD COLUMN IF NOT EXISTS tracking_number TEXT,
  -- Empty: payment wasn't asked for. review: a screenshot is waiting for a person
  ADD COLUMN IF NOT EXISTS payment_status  TEXT CHECK (payment_status IN ('awaiting', 'review', 'rejected', 'paid'));

CREATE INDEX IF NOT EXISTS idx_orders_payment_review ON public.orders (user_uuid) WHERE payment_status = 'review';

ALTER TABLE public.bot_settings
  ADD COLUMN IF NOT EXISTS ask_payment        BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS payment_details    TEXT CHECK (char_length(payment_details) <= 1000),
  ADD COLUMN IF NOT EXISTS allow_cod          BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS remind_unconfirmed BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.chatbot_conversations
  ADD COLUMN IF NOT EXISTS language          TEXT CHECK (language IN ('en', 'roman', 'ur')),
  ADD COLUMN IF NOT EXISTS order_reminded_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_conversations_awaiting ON public.chatbot_conversations (last_inbound_at) WHERE state = 'awaiting_confirmation';

-- The pictures themselves are files in the private bucket below
CREATE TABLE IF NOT EXISTS public.payment_proofs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid   TEXT NOT NULL,
  order_id    UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  path        TEXT NOT NULL,
  mime_type   TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payment_proofs_order ON public.payment_proofs (order_id, created_at);

-- Same rule as 007: only the backend's secret key may touch it.
ALTER TABLE public.payment_proofs ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    REVOKE ALL ON public.payment_proofs FROM anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.payment_proofs TO service_role;
  END IF;
  -- A plain Postgres has no file storage
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('payment-proofs', 'payment-proofs', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;
