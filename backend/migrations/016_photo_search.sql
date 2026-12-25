-- ============================================================
-- 016_photo_search.sql
-- Run after 015_billing.sql. Safe to re-run. Changes no existing data.
--
-- Finding products by picture: a customer sends a photo and the bot answers
-- with the products that look like it. Off until a brand switches it on.
-- ============================================================

ALTER TABLE public.bot_settings
  ADD COLUMN IF NOT EXISTS match_photos BOOLEAN NOT NULL DEFAULT FALSE;

-- What each product photo looks like, as numbers that can be compared.
-- image_url says which photo that was, so a changed photo is read again.
CREATE TABLE IF NOT EXISTS public.product_images (
  product_id   UUID PRIMARY KEY REFERENCES public.products(id) ON DELETE CASCADE,
  user_uuid    TEXT NOT NULL,
  image_url    TEXT NOT NULL,
  embedding    vector(768),                        -- empty while it couldn't be read
  attempts     INTEGER NOT NULL DEFAULT 0,
  next_try_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  error        TEXT,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_product_images_brand ON public.product_images (user_uuid, image_url);

-- Photos still to read, for brands that switched this on. The brands take
-- turns, so one with thousands of products doesn't hold up the others.
-- known: the same photo already read for another product (sizes and colours often share one)
CREATE OR REPLACE FUNCTION public.product_images_due(top INTEGER DEFAULT 50)
RETURNS TABLE (product_id UUID, user_uuid TEXT, image_url TEXT, attempts INTEGER, known TEXT)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH due AS (
    SELECT p.id, p.user_uuid, p.image_url,
           CASE WHEN i.image_url = p.image_url THEN i.attempts ELSE 0 END AS attempts,
           row_number() OVER (PARTITION BY p.user_uuid ORDER BY i.next_try_at NULLS FIRST, p.id) AS turn
    FROM public.products p
    JOIN public.bot_settings s ON s.user_uuid = p.user_uuid AND s.match_photos
    LEFT JOIN public.product_images i ON i.product_id = p.id
    WHERE p.image_url <> ''
      AND (i.product_id IS NULL OR i.image_url <> p.image_url
           OR (i.embedding IS NULL AND i.attempts < 5 AND i.next_try_at <= now()))
  )
  SELECT due.id, due.user_uuid, due.image_url, due.attempts,
         (SELECT e.embedding::text FROM public.product_images e
          WHERE e.user_uuid = due.user_uuid AND e.image_url = due.image_url AND e.embedding IS NOT NULL LIMIT 1)
  FROM due
  ORDER BY due.turn, due.user_uuid
  LIMIT LEAST(GREATEST(top, 1), 500)
$$;

-- One brand's products whose photo looks most like the picture. Compares them
-- all, like match_embeddings: an index over everybody's could miss a small brand's.
CREATE OR REPLACE FUNCTION public.match_product_images(tenant TEXT, query TEXT, top INTEGER DEFAULT 40)
RETURNS TABLE (product_id UUID, similarity DOUBLE PRECISION)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH mine AS MATERIALIZED (
    SELECT i.product_id, i.embedding FROM public.product_images i
    JOIN public.products p ON p.id = i.product_id AND p.image_url = i.image_url
    WHERE i.user_uuid = tenant AND p.user_uuid = tenant AND i.embedding IS NOT NULL
  )
  SELECT mine.product_id, 1 - (mine.embedding <=> query::vector) AS similarity
  FROM mine
  ORDER BY mine.embedding <=> query::vector, mine.product_id
  LIMIT LEAST(GREATEST(top, 1), 100)
$$;

-- How far along a brand is: products with a photo, read, and given up on.
CREATE OR REPLACE FUNCTION public.product_images_status(tenant TEXT)
RETURNS TABLE (total INTEGER, ready INTEGER, failed INTEGER)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, extensions
AS $$
  SELECT count(*)::int,
         (count(*) FILTER (WHERE i.embedding IS NOT NULL))::int,
         (count(*) FILTER (WHERE i.embedding IS NULL AND i.attempts >= 5))::int
  FROM public.products p
  LEFT JOIN public.product_images i ON i.product_id = p.id AND i.image_url = p.image_url
  WHERE p.user_uuid = tenant AND p.image_url <> ''
$$;

-- Same rule as 007: only the backend's secret key may touch any of it.
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON FUNCTION public.product_images_due(INTEGER), public.match_product_images(TEXT, TEXT, INTEGER), public.product_images_status(TEXT) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    REVOKE ALL ON public.product_images FROM anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_images TO service_role;
    REVOKE ALL ON FUNCTION public.product_images_due(INTEGER), public.match_product_images(TEXT, TEXT, INTEGER), public.product_images_status(TEXT) FROM anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.product_images_due(INTEGER), public.match_product_images(TEXT, TEXT, INTEGER), public.product_images_status(TEXT) TO service_role;
  END IF;
END $$;
