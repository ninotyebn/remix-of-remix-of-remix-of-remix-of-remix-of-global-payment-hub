CREATE TABLE public.content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  parent_id uuid REFERENCES public.content_items(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('folder','file')),
  name text NOT NULL,
  storage_path text,
  mime text,
  size bigint,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_items TO authenticated;
GRANT ALL ON public.content_items TO service_role;
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;
CREATE INDEX content_items_user_parent_idx ON public.content_items (user_id, parent_id);
CREATE INDEX content_items_parent_idx ON public.content_items (parent_id);
CREATE POLICY "own content read" ON public.content_items FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);
CREATE POLICY "own content insert" ON public.content_items FOR INSERT TO authenticated WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "own content update" ON public.content_items FOR UPDATE TO authenticated USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
CREATE POLICY "own content delete" ON public.content_items FOR DELETE TO authenticated USING ((select auth.uid()) = user_id);

ALTER TABLE public.payment_links ADD COLUMN description text;
ALTER TABLE public.payment_links ADD COLUMN methods text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.payment_links ADD COLUMN content_id uuid REFERENCES public.content_items(id) ON DELETE CASCADE;
CREATE INDEX payment_links_content_idx ON public.payment_links (content_id);
CREATE INDEX payment_links_user_idx ON public.payment_links (user_id);
GRANT ALL ON public.payment_links TO service_role;
GRANT ALL ON public.transactions TO service_role;

CREATE POLICY "own content files read" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'content' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "own content files insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'content' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "own content files delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'content' AND (storage.foldername(name))[1] = (select auth.uid())::text);