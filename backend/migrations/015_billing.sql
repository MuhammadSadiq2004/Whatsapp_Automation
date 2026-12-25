-- ============================================================
-- 015_billing.sql
-- Run after 014_document_search.sql. Safe to re-run.
--
-- Free trial, monthly plans, payments a person approves, and promo codes.
-- Changes no existing data. As soon as it has run, limits apply: every
-- account's trial starts the first time it is used or opened after that.
-- The plans, prices and trial size are in backend/config/plans.json.
-- ============================================================

-- One row per account: what it may use now, and until when
CREATE TABLE IF NOT EXISTS public.subscriptions (
  user_uuid      TEXT PRIMARY KEY,
  plan           TEXT NOT NULL CHECK (plan IN ('trial', 'starter', 'professional', 'enterprise')),
  message_limit  INTEGER NOT NULL CHECK (message_limit >= 0),
  messages_used  INTEGER NOT NULL DEFAULT 0 CHECK (messages_used >= 0),
  period_start   TIMESTAMPTZ NOT NULL DEFAULT now(),
  period_end     TIMESTAMPTZ NOT NULL,
  -- number_used: the WhatsApp number already had a trial with another account
  ended_reason   TEXT CHECK (ended_reason IN ('number_used')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
DROP TRIGGER IF EXISTS trg_subscriptions_updated_at ON public.subscriptions;
CREATE TRIGGER trg_subscriptions_updated_at BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- One trial per WhatsApp number, whatever the account's email
CREATE TABLE IF NOT EXISTS public.trial_numbers (
  phone       TEXT PRIMARY KEY,   -- digits only
  user_uuid   TEXT NOT NULL,      -- the first account that connected it
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO public.trial_numbers (phone, user_uuid)
  SELECT regexp_replace(display_phone_number, '\D', '', 'g'), user_uuid FROM public.whatsapp_accounts
  WHERE regexp_replace(coalesce(display_phone_number, ''), '\D', '', 'g') <> ''
  ON CONFLICT (phone) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.promo_codes (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code             TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9-]{3,30}$'),
  kind             TEXT NOT NULL CHECK (kind IN ('percent', 'amount')),
  value            INTEGER NOT NULL CHECK (value > 0 AND (kind = 'amount' OR value <= 100)),
  plan             TEXT CHECK (plan IN ('starter', 'professional')),   -- empty: every plan
  max_uses         INTEGER CHECK (max_uses > 0),                       -- empty: no limit
  uses_per_account INTEGER NOT NULL DEFAULT 1 CHECK (uses_per_account > 0),
  expires_at       TIMESTAMPTZ,
  active           BOOLEAN NOT NULL DEFAULT true,
  created_by       TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- What was bought is copied in, so changing a price later doesn't change an old payment
CREATE TABLE IF NOT EXISTS public.billing_payments (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid      TEXT NOT NULL,
  plan           TEXT NOT NULL CHECK (plan IN ('starter', 'professional')),
  message_limit  INTEGER NOT NULL CHECK (message_limit > 0),
  currency       TEXT NOT NULL,
  price          INTEGER NOT NULL CHECK (price >= 0),
  discount       INTEGER NOT NULL DEFAULT 0 CHECK (discount >= 0 AND discount <= price),
  amount         INTEGER NOT NULL CHECK (amount = price - discount),
  promo_code_id  UUID REFERENCES public.promo_codes(id),
  proof_path     TEXT,   -- a file in the private bucket below
  reference      TEXT CHECK (char_length(reference) <= 100),
  status         TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  note           TEXT CHECK (char_length(note) <= 500),
  decided_by     TEXT,
  decided_at     TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_billing_one_pending ON public.billing_payments (user_uuid) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_billing_payments_user ON public.billing_payments (user_uuid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_billing_payments_recent ON public.billing_payments (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_billing_payments_code ON public.billing_payments (promo_code_id) WHERE promo_code_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.billing_settings (
  id               INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  payment_details  TEXT CHECK (char_length(payment_details) <= 1000)
);

-- Counts one message if the account may still send. ok | ended | limit | none (no row yet)
CREATE OR REPLACE FUNCTION public.billing_use(p_tenant TEXT) RETURNS TEXT
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE s public.subscriptions;
BEGIN
  UPDATE public.subscriptions SET messages_used = messages_used + 1
    WHERE user_uuid = p_tenant AND period_end > now() AND messages_used < message_limit;
  IF FOUND THEN RETURN 'ok'; END IF;
  SELECT * INTO s FROM public.subscriptions WHERE user_uuid = p_tenant;
  IF NOT FOUND THEN RETURN 'none'; END IF;
  RETURN CASE WHEN s.period_end <= now() THEN 'ended' ELSE 'limit' END;
END $$;

-- The message was counted but never sent
CREATE OR REPLACE FUNCTION public.billing_give_back(p_tenant TEXT) RETURNS VOID
LANGUAGE sql SECURITY INVOKER SET search_path = public AS $$
  UPDATE public.subscriptions SET messages_used = greatest(messages_used - 1, 0) WHERE user_uuid = p_tenant
$$;

-- A WhatsApp number was connected. Ends the trial if another account had one with it. true: ended now
CREATE OR REPLACE FUNCTION public.billing_claim_number(p_tenant TEXT, p_phone TEXT) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
  INSERT INTO public.trial_numbers (phone, user_uuid) VALUES (p_phone, p_tenant) ON CONFLICT (phone) DO NOTHING;
  IF EXISTS (SELECT 1 FROM public.trial_numbers WHERE phone = p_phone AND user_uuid = p_tenant) THEN RETURN false; END IF;
  UPDATE public.subscriptions SET period_end = now(), ended_reason = 'number_used'
    WHERE user_uuid = p_tenant AND plan = 'trial' AND period_end > now();
  RETURN FOUND;
END $$;

-- What a plan costs this account with a code. problem: unknown | expired | wrong_plan | used_up | already_used
CREATE OR REPLACE FUNCTION public.billing_quote(p_tenant TEXT, p_plan TEXT, p_price INTEGER, p_code TEXT)
RETURNS TABLE (code_id UUID, discount INTEGER, amount INTEGER, problem TEXT)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = public AS $$
DECLARE c public.promo_codes; off INTEGER;
BEGIN
  IF p_code IS NULL THEN RETURN QUERY SELECT NULL::UUID, 0, p_price, NULL::TEXT; RETURN; END IF;
  SELECT * INTO c FROM public.promo_codes k WHERE k.code = p_code AND k.active;
  IF NOT FOUND THEN problem := 'unknown';
  ELSIF c.expires_at <= now() THEN problem := 'expired';
  ELSIF c.plan <> p_plan THEN problem := 'wrong_plan';
  -- Payments waiting for approval hold their use of the code; refused ones give it back
  ELSIF c.max_uses <= (SELECT count(*) FROM public.billing_payments b WHERE b.promo_code_id = c.id AND b.status IN ('pending', 'approved')) THEN problem := 'used_up';
  ELSIF c.uses_per_account <= (SELECT count(*) FROM public.billing_payments b WHERE b.promo_code_id = c.id AND b.user_uuid = p_tenant AND b.status IN ('pending', 'approved')) THEN problem := 'already_used';
  END IF;
  IF problem IS NOT NULL THEN RETURN QUERY SELECT NULL::UUID, 0, p_price, problem; RETURN; END IF;
  off := CASE c.kind WHEN 'percent' THEN round(p_price * c.value / 100.0)::INTEGER ELSE least(c.value, p_price) END;
  RETURN QUERY SELECT c.id, off, p_price - off, NULL::TEXT;
END $$;

-- Switches the paid plan on for one more month. What is left of a paid month is
-- added to the new one, so paying early loses nothing. false: already decided
CREATE OR REPLACE FUNCTION public.billing_approve(p_payment UUID, p_by TEXT) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE b public.billing_payments;
BEGIN
  UPDATE public.billing_payments SET status = 'approved', decided_by = p_by, decided_at = now(), note = NULL
    WHERE id = p_payment AND status = 'pending' RETURNING * INTO b;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.subscriptions AS s (user_uuid, plan, message_limit, period_end)
    VALUES (b.user_uuid, b.plan, b.message_limit, now() + interval '1 month')
  ON CONFLICT (user_uuid) DO UPDATE SET
    plan = b.plan,
    message_limit = b.message_limit + CASE WHEN s.plan <> 'trial' AND s.period_end > now() THEN greatest(s.message_limit - s.messages_used, 0) ELSE 0 END,
    messages_used = 0,
    period_start = now(),
    period_end = CASE WHEN s.plan <> 'trial' AND s.period_end > now() THEN s.period_end ELSE now() END + interval '1 month',
    ended_reason = NULL;
  RETURN true;
END $$;

-- Saves a payment for a person to check. Nothing to pay: the plan starts at once.
-- problem: those of billing_quote | pending_exists | price_changed | proof_missing
CREATE OR REPLACE FUNCTION public.billing_submit(
  p_tenant TEXT, p_plan TEXT, p_limit INTEGER, p_price INTEGER, p_currency TEXT,
  p_code TEXT, p_amount INTEGER, p_proof TEXT, p_reference TEXT)
RETURNS TABLE (payment_id UUID, problem TEXT)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE deal RECORD; new_id UUID;
BEGIN
  -- Two shops can't both take the last use of a code
  PERFORM 1 FROM public.promo_codes k WHERE k.code = p_code FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public.billing_payments b WHERE b.user_uuid = p_tenant AND b.status = 'pending') THEN
    RETURN QUERY SELECT NULL::UUID, 'pending_exists'::TEXT; RETURN;
  END IF;
  SELECT * INTO deal FROM public.billing_quote(p_tenant, p_plan, p_price, p_code);
  IF deal.problem IS NOT NULL THEN RETURN QUERY SELECT NULL::UUID, deal.problem; RETURN; END IF;
  IF deal.amount <> p_amount THEN RETURN QUERY SELECT NULL::UUID, 'price_changed'::TEXT; RETURN; END IF;
  IF deal.amount > 0 AND p_proof IS NULL THEN RETURN QUERY SELECT NULL::UUID, 'proof_missing'::TEXT; RETURN; END IF;
  BEGIN
    INSERT INTO public.billing_payments (user_uuid, plan, message_limit, currency, price, discount, amount, promo_code_id, proof_path, reference)
      VALUES (p_tenant, p_plan, p_limit, p_currency, p_price, deal.discount, deal.amount, deal.code_id, p_proof, p_reference)
      RETURNING id INTO new_id;
  EXCEPTION WHEN unique_violation THEN
    RETURN QUERY SELECT NULL::UUID, 'pending_exists'::TEXT; RETURN;
  END;
  IF deal.amount = 0 THEN PERFORM public.billing_approve(new_id, 'promo code'); END IF;
  RETURN QUERY SELECT new_id, NULL::TEXT;
END $$;

-- Same rule as 007: only the backend's secret key may touch any of it.
ALTER TABLE public.subscriptions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trial_numbers    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_settings ENABLE ROW LEVEL SECURITY;
DO $$
DECLARE f REGPROCEDURE;
BEGIN
  FOR f IN SELECT p.oid::REGPROCEDURE FROM pg_proc p WHERE p.pronamespace = 'public'::REGNAMESPACE AND p.proname LIKE 'billing\_%' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC', f);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM anon, authenticated', f);
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
    END IF;
  END LOOP;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    REVOKE ALL ON public.subscriptions, public.trial_numbers, public.promo_codes, public.billing_payments, public.billing_settings FROM anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.subscriptions, public.trial_numbers, public.promo_codes, public.billing_payments, public.billing_settings TO service_role;
  END IF;
  -- A plain Postgres has no file storage
  IF to_regclass('storage.buckets') IS NOT NULL THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES ('billing-proofs', 'billing-proofs', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
    ON CONFLICT (id) DO NOTHING;
  END IF;
END $$;
