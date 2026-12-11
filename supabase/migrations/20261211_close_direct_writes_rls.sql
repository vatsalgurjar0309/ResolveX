-- Migration: Close broad allow_all_access policies and prevent direct browser-role writes
-- to complaints, complaint_updates, notifications, and private tables.
-- All mutations must go through authorized Next.js API routes using SUPABASE_SERVICE_ROLE_KEY.

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users',
    'complaints',
    'complaint_updates',
    'notifications',
    'feedback',
    'escalations',
    'voice_sessions'
  ]
  LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('DROP POLICY IF EXISTS "allow_all_access" ON public.%I', t);
      EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.%I FROM anon, authenticated', t);
      EXECUTE format('REVOKE SELECT ON public.%I FROM anon, authenticated', t);
    END IF;
  END LOOP;

  FOREACH t IN ARRAY ARRAY['departments', 'staff', 'complaint_categories']
  LOOP
    IF to_regclass(format('public.%I', t)) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('DROP POLICY IF EXISTS "allow_all_access" ON public.%I', t);
      EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.%I FROM anon, authenticated', t);
    END IF;
  END LOOP;
END $$;
