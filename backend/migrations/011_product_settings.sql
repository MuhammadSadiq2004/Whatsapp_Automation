-- ============================================================
-- 011_product_settings.sql
-- Run after 010_saved_bot_styles.sql. Safe to re-run.
--
-- How the bot sells: whether it keeps to the stock numbers, sends photos and
-- suggests other products. The defaults are how it worked before.
-- ============================================================

ALTER TABLE public.bot_settings
  ADD COLUMN IF NOT EXISTS track_stock      BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS send_photos      BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS suggest_products BOOLEAN NOT NULL DEFAULT FALSE;
