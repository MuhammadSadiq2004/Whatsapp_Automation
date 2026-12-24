-- ============================================================
-- 010_saved_bot_styles.sql
-- Run after 009_custom_bot_style.sql. Safe to re-run.
--
-- A brand can keep several styles of its own: [{ id, name, text }].
-- custom_style stays the text of the one in use, which is what the bot reads.
-- ============================================================

ALTER TABLE public.bot_settings ADD COLUMN IF NOT EXISTS saved_styles JSONB NOT NULL DEFAULT '[]'::jsonb
  CHECK (jsonb_typeof(saved_styles) = 'array');

-- A custom style saved before this becomes the first one in the list
UPDATE public.bot_settings
SET saved_styles = jsonb_build_array(jsonb_build_object('id', 'custom', 'name', 'My style', 'text', custom_style))
WHERE custom_style IS NOT NULL AND saved_styles = '[]'::jsonb;
