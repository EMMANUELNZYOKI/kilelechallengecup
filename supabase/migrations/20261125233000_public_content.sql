-- Kilele Challenge Cup safe-prototype public content foundation.
-- Deliberately contains no player, guardian, certificate, login-submission, or payment tables.

CREATE TABLE IF NOT EXISTS public.tournament_editions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  season_label text,
  summary text,
  start_date date,
  end_date date,
  primary_venue text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tournament_editions_published_at_check CHECK (status <> 'published' OR published_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.tournament_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid NOT NULL REFERENCES public.tournament_editions(id) ON DELETE CASCADE,
  slug text NOT NULL,
  name text NOT NULL,
  age_band text,
  gender_division text,
  eligibility_cutoff date,
  competition_format text,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tournament_categories_edition_slug_key UNIQUE (edition_id, slug),
  CONSTRAINT tournament_categories_published_at_check CHECK (NOT is_published OR published_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.academies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  county text,
  town text,
  public_description text,
  website_url text,
  logo_url text,
  public_status text NOT NULL DEFAULT 'pending' CHECK (public_status IN ('pending', 'approved', 'hidden')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academies_approved_at_check CHECK (public_status <> 'approved' OR published_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.fixtures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid NOT NULL REFERENCES public.tournament_editions(id) ON DELETE CASCADE,
  category_id uuid NOT NULL,
  home_academy_id uuid NOT NULL,
  away_academy_id uuid NOT NULL,
  kickoff_at timestamptz,
  venue text,
  match_status text NOT NULL DEFAULT 'scheduled' CHECK (match_status IN ('scheduled', 'live', 'completed', 'postponed', 'cancelled')),
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fixtures_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.tournament_categories(id) ON DELETE CASCADE,
  CONSTRAINT fixtures_home_academy_id_fkey FOREIGN KEY (home_academy_id) REFERENCES public.academies(id),
  CONSTRAINT fixtures_away_academy_id_fkey FOREIGN KEY (away_academy_id) REFERENCES public.academies(id),
  CONSTRAINT fixtures_two_distinct_academies_check CHECK (home_academy_id <> away_academy_id),
  CONSTRAINT fixtures_published_at_check CHECK (NOT is_published OR published_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.match_results (
  fixture_id uuid PRIMARY KEY,
  home_score integer NOT NULL CHECK (home_score >= 0),
  away_score integer NOT NULL CHECK (away_score >= 0),
  is_published boolean NOT NULL DEFAULT false,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT match_results_fixture_id_fkey FOREIGN KEY (fixture_id) REFERENCES public.fixtures(id) ON DELETE CASCADE,
  CONSTRAINT match_results_approved_at_check CHECK (NOT is_published OR approved_at IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition_id uuid REFERENCES public.tournament_editions(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT announcements_published_at_check CHECK (status <> 'published' OR published_at IS NOT NULL)
);

ALTER TABLE public.tournament_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tournament_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.tournament_editions,
  public.tournament_categories,
  public.academies,
  public.fixtures,
  public.match_results,
  public.announcements
FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE
  public.tournament_editions,
  public.tournament_categories,
  public.academies,
  public.fixtures,
  public.match_results,
  public.announcements
TO anon, authenticated;

DROP POLICY IF EXISTS tournament_editions_public_read ON public.tournament_editions;
CREATE POLICY tournament_editions_public_read ON public.tournament_editions
  FOR SELECT TO anon, authenticated
  USING (status = 'published' AND published_at IS NOT NULL AND published_at <= now());

DROP POLICY IF EXISTS tournament_categories_public_read ON public.tournament_categories;
CREATE POLICY tournament_categories_public_read ON public.tournament_categories
  FOR SELECT TO anon, authenticated
  USING (
    is_published = true
    AND published_at IS NOT NULL
    AND published_at <= now()
    AND EXISTS (
      SELECT 1 FROM public.tournament_editions edition
      WHERE edition.id = tournament_categories.edition_id
        AND edition.status = 'published'
        AND edition.published_at IS NOT NULL
        AND edition.published_at <= now()
    )
  );

DROP POLICY IF EXISTS academies_public_read ON public.academies;
CREATE POLICY academies_public_read ON public.academies
  FOR SELECT TO anon, authenticated
  USING (public_status = 'approved' AND published_at IS NOT NULL AND published_at <= now());

DROP POLICY IF EXISTS fixtures_public_read ON public.fixtures;
CREATE POLICY fixtures_public_read ON public.fixtures
  FOR SELECT TO anon, authenticated
  USING (
    is_published = true
    AND published_at IS NOT NULL
    AND published_at <= now()
    AND EXISTS (
      SELECT 1 FROM public.tournament_editions edition
      WHERE edition.id = fixtures.edition_id
        AND edition.status = 'published'
        AND edition.published_at IS NOT NULL
        AND edition.published_at <= now()
    )
    AND EXISTS (
      SELECT 1 FROM public.tournament_categories category
      WHERE category.id = fixtures.category_id
        AND category.edition_id = fixtures.edition_id
        AND category.is_published = true
        AND category.published_at IS NOT NULL
        AND category.published_at <= now()
    )
    AND EXISTS (
      SELECT 1 FROM public.academies home_academy
      WHERE home_academy.id = fixtures.home_academy_id
        AND home_academy.public_status = 'approved'
        AND home_academy.published_at IS NOT NULL
        AND home_academy.published_at <= now()
    )
    AND EXISTS (
      SELECT 1 FROM public.academies away_academy
      WHERE away_academy.id = fixtures.away_academy_id
        AND away_academy.public_status = 'approved'
        AND away_academy.published_at IS NOT NULL
        AND away_academy.published_at <= now()
    )
  );

DROP POLICY IF EXISTS match_results_public_read ON public.match_results;
CREATE POLICY match_results_public_read ON public.match_results
  FOR SELECT TO anon, authenticated
  USING (
    is_published = true
    AND approved_at IS NOT NULL
    AND approved_at <= now()
    AND EXISTS (
      SELECT 1 FROM public.fixtures fixture
      WHERE fixture.id = match_results.fixture_id
    )
  );

DROP POLICY IF EXISTS announcements_public_read ON public.announcements;
CREATE POLICY announcements_public_read ON public.announcements
  FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    AND published_at IS NOT NULL
    AND published_at <= now()
    AND (
      edition_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.tournament_editions edition
        WHERE edition.id = announcements.edition_id
          AND edition.status = 'published'
          AND edition.published_at IS NOT NULL
          AND edition.published_at <= now()
      )
    )
  );

-- Preserve Supabase's optional postgres-owned DDL trigger, but hide its helper from API roles.
DO $guard$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated';
  END IF;
END
$guard$;
