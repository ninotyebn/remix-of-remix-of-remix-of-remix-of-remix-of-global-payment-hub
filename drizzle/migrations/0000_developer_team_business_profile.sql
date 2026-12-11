ALTER TABLE public.profiles ADD COLUMN logo_url text, ADD COLUMN website text, ADD COLUMN support_email text;
GRANT UPDATE (logo_url, website, support_email) ON public.profiles TO authenticated;

CREATE TABLE public.api_keys (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  publishable_key text NOT NULL,
  secret_hash text NOT NULL,
  secret_hint text NOT NULL,
  rotated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT (user_id, publishable_key, secret_hint, rotated_at, created_at) ON public.api_keys TO authenticated;
GRANT ALL ON public.api_keys TO service_role;
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own api key read" ON public.api_keys FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE FUNCTION public.issue_api_key(p_rotate boolean DEFAULT false) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  secret text;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
  IF NOT p_rotate AND EXISTS (SELECT 1 FROM public.api_keys WHERE user_id = uid) THEN RETURN NULL; END IF;
  secret := 'sk_live_' || replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  INSERT INTO public.api_keys (user_id, publishable_key, secret_hash, secret_hint)
  VALUES (uid, 'pk_live_' || replace(gen_random_uuid()::text, '-', ''), encode(sha256(convert_to(secret, 'UTF8')), 'hex'), right(secret, 4))
  ON CONFLICT (user_id) DO UPDATE SET secret_hash = EXCLUDED.secret_hash, secret_hint = EXCLUDED.secret_hint, rotated_at = now();
  RETURN secret;
END $$;
REVOKE EXECUTE ON FUNCTION public.issue_api_key(boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.issue_api_key(boolean) TO authenticated, service_role;

CREATE TABLE public.webhook_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  url text NOT NULL CHECK (url ~ '^https://[^\s]+$' AND length(url) <= 500),
  events text[] NOT NULL DEFAULT '{}',
  secret text NOT NULL DEFAULT ('whsec_' || replace(gen_random_uuid()::text, '-', '')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX webhook_endpoints_user_idx ON public.webhook_endpoints (user_id, created_at DESC);
GRANT SELECT, DELETE ON public.webhook_endpoints TO authenticated;
GRANT INSERT (url, events), UPDATE (url, events, active) ON public.webhook_endpoints TO authenticated;
GRANT ALL ON public.webhook_endpoints TO service_role;
ALTER TABLE public.webhook_endpoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own webhooks read" ON public.webhook_endpoints FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "own webhooks insert" ON public.webhook_endpoints FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "own webhooks update" ON public.webhook_endpoints FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "own webhooks delete" ON public.webhook_endpoints FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE TABLE public.team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  email text NOT NULL CHECK (length(email) <= 160),
  full_name text NOT NULL CHECK (length(full_name) <= 80),
  role text NOT NULL CHECK (role IN ('Admin', 'Finance', 'Developer', 'Support', 'Viewer')),
  access text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'invited',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX team_members_owner_email_idx ON public.team_members (owner_id, lower(email));
GRANT SELECT, DELETE ON public.team_members TO authenticated;
GRANT INSERT (email, full_name, role, access), UPDATE (full_name, role, access) ON public.team_members TO authenticated;
GRANT ALL ON public.team_members TO service_role;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owner team read" ON public.team_members FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY "owner team insert" ON public.team_members FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY "owner team update" ON public.team_members FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY "owner team delete" ON public.team_members FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));