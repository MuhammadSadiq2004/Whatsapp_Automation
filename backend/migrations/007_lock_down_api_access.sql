-- ============================================================
-- 007_lock_down_api_access.sql
-- Run after 006_webhooks.sql. Safe to re-run.
--
-- Only the backend talks to the database, using the project's SECRET key
-- (service_role; set SUPABASE_SERVICE_ROLE_KEY in backend/.env). The public
-- anon/publishable key gets no access at all, so even if it leaks nobody can
-- read password hashes, chats or tokens through Supabase's REST API.
--
-- Row Level Security is switched on with no policies: anon and authenticated
-- see nothing, and service_role bypasses RLS.
-- ============================================================

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users', 'documents', 'embeddings', 'products', 'orders',
    'chatbot_conversations', 'chatbot_messages', 'whatsapp_accounts', 'tickets',
    'contacts', 'whatsapp_templates', 'campaigns', 'campaign_recipients',
    'webhook_endpoints', 'webhook_deliveries'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- users.id is a BIGSERIAL
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

-- The updated_at trigger function: fixed search_path (Supabase security advisor)
ALTER FUNCTION public.set_updated_at() SET search_path = '';
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM anon, authenticated;
