-- ============================================================
-- 009_custom_bot_style.sql
-- Run after 008_bot_settings_and_delivery.sql. Safe to re-run.
--
-- Adds a "custom" bot style: the brand describes in its own words how the bot
-- should chat. Until this has been run the four built-in styles work as before.
-- ============================================================

ALTER TABLE public.bot_settings ADD COLUMN IF NOT EXISTS custom_style TEXT CHECK (char_length(custom_style) <= 1000);

ALTER TABLE public.bot_settings DROP CONSTRAINT IF EXISTS bot_settings_style_check;
ALTER TABLE public.bot_settings ADD CONSTRAINT bot_settings_style_check
  CHECK (style IN ('friendly', 'professional', 'casual', 'brief', 'custom'));
