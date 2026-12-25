CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Proyek Tanpa Judul',
  active_field TEXT NOT NULL DEFAULT 'graphic' CHECK (
    active_field IN (
      'graphic',
      'illustrator',
      'comic',
      'architect',
      'interior',
      'game_asset',
      'fashion'
    )
  ),
  canvas_width INTEGER NOT NULL DEFAULT 1280,
  canvas_height INTEGER NOT NULL DEFAULT 800,
  thumbnail_url TEXT,
  scene_url TEXT,
  model_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.project_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  field TEXT NOT NULL,
  snapshot_url TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_user_updated
  ON public.projects(user_id, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_revisions_project_created
  ON public.project_revisions(project_id, created_at DESC);

ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_revisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "projects_select_own" ON public.projects;
CREATE POLICY "projects_select_own"
  ON public.projects FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "projects_insert_own" ON public.projects;
CREATE POLICY "projects_insert_own"
  ON public.projects FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "projects_update_own" ON public.projects;
CREATE POLICY "projects_update_own"
  ON public.projects FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "projects_delete_own" ON public.projects;
CREATE POLICY "projects_delete_own"
  ON public.projects FOR DELETE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "revisions_select_own" ON public.project_revisions;
CREATE POLICY "revisions_select_own"
  ON public.project_revisions FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "revisions_insert_own" ON public.project_revisions;
CREATE POLICY "revisions_insert_own"
  ON public.project_revisions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "revisions_delete_own" ON public.project_revisions;
CREATE POLICY "revisions_delete_own"
  ON public.project_revisions FOR DELETE
  USING (auth.uid() = user_id);

INSERT INTO storage.buckets (id, name, public)
VALUES ('vektra-assets', 'vektra-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "vektra_assets_select_public" ON storage.objects;
CREATE POLICY "vektra_assets_select_public"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'vektra-assets');

DROP POLICY IF EXISTS "vektra_assets_insert_own" ON storage.objects;
CREATE POLICY "vektra_assets_insert_own"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'vektra-assets'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "vektra_assets_update_own" ON storage.objects;
CREATE POLICY "vektra_assets_update_own"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'vektra-assets'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "vektra_assets_delete_own" ON storage.objects;
CREATE POLICY "vektra_assets_delete_own"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'vektra-assets'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
