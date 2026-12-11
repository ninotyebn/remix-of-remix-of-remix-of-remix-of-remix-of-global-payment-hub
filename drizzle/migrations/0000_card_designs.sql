ALTER TABLE public.virtual_cards
  ADD COLUMN template text NOT NULL DEFAULT 'indigo',
  ADD COLUMN color text,
  ADD COLUMN bg_image text,
  ADD COLUMN logo_url text;
GRANT UPDATE (template, color, bg_image, logo_url) ON public.virtual_cards TO authenticated;
ALTER TABLE public.transactions ADD COLUMN card_id uuid REFERENCES public.virtual_cards(id) ON DELETE SET NULL;
CREATE INDEX transactions_card_id_idx ON public.transactions(card_id);
CREATE POLICY "card designs own upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'card-designs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "card designs own update" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'card-designs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "card designs own delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'card-designs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "card designs own read" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'card-designs' AND (storage.foldername(name))[1] = auth.uid()::text);