-- ============================================================
-- 012_shopify.sql
-- Run after 011_product_settings.sql. Safe to re-run.
--
-- A brand can connect its Shopify shop: products, prices and stock come from
-- there, and orders placed on WhatsApp are created there.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.shopify_stores (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_uuid                TEXT NOT NULL UNIQUE,
  shop_domain              TEXT NOT NULL UNIQUE,   -- name.myshopify.com
  shop_name                TEXT,
  site_host                TEXT,                   -- the address customers see
  currency                 TEXT NOT NULL,
  country                  TEXT,
  access_token_encrypted   TEXT NOT NULL,          -- encrypted with TOKEN_ENCRYPTION_KEY
  access_expires_at        TIMESTAMPTZ,
  refresh_token_encrypted  TEXT,
  status                   TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'needs_reconnect')),
  live_updates             BOOLEAN NOT NULL DEFAULT false,  -- Shopify tells us about changes at once
  last_synced_at           TIMESTAMPTZ,
  sync_error               TEXT,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_shopify_stores_updated_at ON public.shopify_stores;
CREATE TRIGGER trg_shopify_stores_updated_at BEFORE UPDATE ON public.shopify_stores
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.shopify_stores ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    REVOKE ALL ON public.shopify_stores FROM anon, authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.shopify_stores TO service_role;
  END IF;
END $$;

-- One product row per Shopify variant (size or colour), as each has its own stock
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS shopify_product_id   TEXT,
  ADD COLUMN IF NOT EXISTS shopify_variant_id   TEXT,
  ADD COLUMN IF NOT EXISTS shopify_inventory_id TEXT,
  -- Shopify doesn't count it, or sells it at 0 too
  ADD COLUMN IF NOT EXISTS always_in_stock      BOOLEAN NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_shopify_variant ON public.products (user_uuid, shopify_variant_id) WHERE shopify_variant_id IS NOT NULL;

-- waiting: still to be created there. cancelling: still to be cancelled there.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS shopify_status     TEXT CHECK (shopify_status IN ('waiting', 'sent', 'failed', 'cancelling', 'cancelled', 'cancel_failed')),
  ADD COLUMN IF NOT EXISTS shopify_order_id   TEXT,
  ADD COLUMN IF NOT EXISTS shopify_order_name TEXT,
  ADD COLUMN IF NOT EXISTS shopify_error      TEXT,
  ADD COLUMN IF NOT EXISTS shopify_attempts   INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS shopify_tried_at   TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_orders_shopify_open ON public.orders (created_at) WHERE shopify_status IN ('waiting', 'cancelling');
