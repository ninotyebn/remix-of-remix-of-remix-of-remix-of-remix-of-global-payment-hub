CREATE TABLE public.airtime_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  network text NOT NULL CHECK (length(network) BETWEEN 1 AND 60),
  country text NOT NULL,
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  face_value numeric NOT NULL CHECK (face_value > 0),
  price numeric NOT NULL CHECK (price > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.airtime_prices TO authenticated;
ALTER TABLE public.airtime_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own prices read" ON public.airtime_prices FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "own prices insert" ON public.airtime_prices FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "own prices update" ON public.airtime_prices FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "own prices delete" ON public.airtime_prices FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);
CREATE INDEX airtime_prices_user_idx ON public.airtime_prices(user_id, country, network);