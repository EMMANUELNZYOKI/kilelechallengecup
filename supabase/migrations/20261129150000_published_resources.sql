-- Shared Super Admin-published resources for academy downloads.
CREATE TABLE IF NOT EXISTS public.published_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid REFERENCES public.tournament_editions(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  file_url text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT published_resources_published_at_check CHECK (status <> 'published' OR published_at IS NOT NULL)
);
ALTER TABLE public.published_resources ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.published_resources TO anon, authenticated;
DROP POLICY IF EXISTS published_resources_public_read ON public.published_resources;
CREATE POLICY published_resources_public_read ON public.published_resources FOR SELECT TO anon, authenticated
USING (status = 'published' AND published_at IS NOT NULL AND published_at <= now());
