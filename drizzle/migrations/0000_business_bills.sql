CREATE TABLE public.bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  category text NOT NULL,
  country text NOT NULL,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  amount numeric CHECK (amount IS NULL OR amount > 0),
  account_ref text,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bills TO authenticated;
ALTER TABLE public.bills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own bills read" ON public.bills FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "own bills insert" ON public.bills FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "own bills update" ON public.bills FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "own bills delete" ON public.bills FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);
CREATE INDEX bills_user_idx ON public.bills(user_id, created_at DESC);