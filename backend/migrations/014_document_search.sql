-- ============================================================
-- 014_document_search.sql
-- Run after 013_delivery_payments_reminders.sql. Safe to re-run.
-- Changes no data.
--
-- Finds the passages of a brand's documents that fit a customer's message
-- inside the database. Without it the backend loads every passage of the
-- brand for each message, which gets slow with more documents.
-- ============================================================

-- One brand's passages are few enough to compare them all. The vector index
-- searches everybody's at once and could miss a small brand's completely.
CREATE OR REPLACE FUNCTION public.match_embeddings(tenant TEXT, query TEXT, top INTEGER DEFAULT 5)
RETURNS TABLE (content TEXT, similarity DOUBLE PRECISION)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH mine AS MATERIALIZED (
    SELECT e.content, e.embedding FROM public.embeddings e
    WHERE e.user_uuid = tenant AND e.embedding IS NOT NULL
  )
  SELECT mine.content, 1 - (mine.embedding <=> query::vector) AS similarity
  FROM mine
  ORDER BY mine.embedding <=> query::vector
  LIMIT LEAST(GREATEST(top, 1), 50)
$$;

-- Only the backend's secret key may call it. Checked first, so this also runs on a plain Postgres.
REVOKE ALL ON FUNCTION public.match_embeddings(TEXT, TEXT, INTEGER) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.match_embeddings(TEXT, TEXT, INTEGER) FROM anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.match_embeddings(TEXT, TEXT, INTEGER) TO service_role;
  END IF;
END $$;
