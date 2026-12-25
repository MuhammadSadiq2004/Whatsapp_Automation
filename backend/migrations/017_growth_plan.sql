-- ============================================================
-- 017_growth_plan.sql
-- Run after 016_photo_search.sql. Safe to re-run. Changes no existing data.
--
-- Lets accounts, payments and promo codes use the "growth" plan. Its price
-- and messages are in backend/config/plans.json, like those of the others.
-- ============================================================

ALTER TABLE public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_plan_check,
  ADD CONSTRAINT subscriptions_plan_check CHECK (plan IN ('trial', 'starter', 'growth', 'professional', 'enterprise'));

ALTER TABLE public.promo_codes
  DROP CONSTRAINT IF EXISTS promo_codes_plan_check,
  ADD CONSTRAINT promo_codes_plan_check CHECK (plan IN ('starter', 'growth', 'professional'));   -- empty: every plan

ALTER TABLE public.billing_payments
  DROP CONSTRAINT IF EXISTS billing_payments_plan_check,
  ADD CONSTRAINT billing_payments_plan_check CHECK (plan IN ('starter', 'growth', 'professional'));
