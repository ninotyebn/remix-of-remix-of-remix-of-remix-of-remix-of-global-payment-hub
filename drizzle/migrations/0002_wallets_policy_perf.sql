ALTER POLICY "Users read own wallets" ON public.wallets USING ((select auth.uid()) = user_id);
ALTER POLICY "Users add own wallets" ON public.wallets WITH CHECK ((select auth.uid()) = user_id);