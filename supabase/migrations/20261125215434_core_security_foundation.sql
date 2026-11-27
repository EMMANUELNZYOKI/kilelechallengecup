-- Kilele Challenge Cup core identity and security foundation.
-- Additive only: preserves the existing public-content schema and policies.
-- New business tables have RLS enabled and no API grants/policies yet, so they
-- remain inaccessible until workflow-specific authorization is reviewed.

DO $$ BEGIN
  CREATE TYPE public.app_role AS ENUM (
    'super_admin', 'tournament_admin', 'academy_admin', 'coach_manager', 'match_official'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.organization_type AS ENUM (
    'academy', 'school', 'club', 'independent_team'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.academy_application_status AS ENUM (
    'pending', 'under_review', 'approved', 'rejected', 'more_information_required'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.academy_membership_role AS ENUM (
    'owner', 'academy_admin', 'coach_manager'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.membership_status AS ENUM ('pending', 'active', 'suspended', 'revoked');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.team_entry_status AS ENUM (
    'draft', 'pending_review', 'approved', 'rejected', 'requires_correction', 'suspended'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Extend the existing public academy identity without exposing application contacts.
ALTER TABLE public.academies
  ADD COLUMN IF NOT EXISTS organization_type public.organization_type NOT NULL DEFAULT 'academy';

CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.academy_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_reference text NOT NULL UNIQUE DEFAULT
    ('KCC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  applicant_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  organization_type public.organization_type NOT NULL,
  organization_name text NOT NULL,
  registration_number text,
  country text NOT NULL DEFAULT 'Kenya',
  county text,
  town text,
  physical_address text,
  primary_contact_name text NOT NULL,
  primary_contact_email text NOT NULL,
  primary_contact_phone text NOT NULL,
  alternative_contact_name text,
  alternative_contact_email text,
  alternative_contact_phone text,
  website_url text,
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  intended_categories text[] NOT NULL DEFAULT ARRAY[]::text[],
  intended_team_count integer NOT NULL DEFAULT 1 CHECK (intended_team_count > 0),
  rules_accepted_at timestamptz NOT NULL DEFAULT now(),
  status public.academy_application_status NOT NULL DEFAULT 'pending',
  review_notes text,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.academy_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academy_id uuid NOT NULL REFERENCES public.academies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.academy_membership_role NOT NULL,
  status public.membership_status NOT NULL DEFAULT 'pending',
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academy_memberships_academy_user_role_key UNIQUE (academy_id, user_id, role)
);

CREATE TABLE IF NOT EXISTS public.teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academy_id uuid NOT NULL REFERENCES public.academies(id) ON DELETE RESTRICT,
  name text NOT NULL,
  logo_path text,
  manager_name text,
  manager_email text,
  manager_phone text,
  head_coach_name text,
  assistant_coach_name text,
  kit_home text,
  kit_away text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teams_academy_name_key UNIQUE (academy_id, name)
);

-- Needed for the composite category/edition reference above; the single-column
-- category primary key remains unchanged and all existing public relations survive.
ALTER TABLE public.tournament_categories
  ADD CONSTRAINT tournament_categories_id_edition_key UNIQUE (id, edition_id);

CREATE TABLE IF NOT EXISTS public.team_category_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  edition_id uuid NOT NULL REFERENCES public.tournament_editions(id) ON DELETE RESTRICT,
  category_id uuid NOT NULL,
  status public.team_entry_status NOT NULL DEFAULT 'draft',
  submitted_at timestamptz,
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT team_category_entries_category_edition_fkey
    FOREIGN KEY (category_id, edition_id)
    REFERENCES public.tournament_categories(id, edition_id) ON DELETE RESTRICT,
  CONSTRAINT team_category_entries_team_edition_category_key
    UNIQUE (team_id, edition_id, category_id)
);

CREATE TABLE IF NOT EXISTS public.user_role_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  edition_id uuid REFERENCES public.tournament_editions(id) ON DELETE CASCADE,
  academy_id uuid REFERENCES public.academies(id) ON DELETE CASCADE,
  team_id uuid REFERENCES public.teams(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_role_assignments_scope_check CHECK (
    (role = 'super_admin' AND edition_id IS NULL AND academy_id IS NULL AND team_id IS NULL)
    OR (role = 'tournament_admin' AND edition_id IS NOT NULL AND academy_id IS NULL AND team_id IS NULL)
    OR (role = 'academy_admin' AND edition_id IS NULL AND academy_id IS NOT NULL AND team_id IS NULL)
    OR (role = 'coach_manager' AND edition_id IS NULL AND academy_id IS NULL AND team_id IS NOT NULL)
    OR (role = 'match_official' AND edition_id IS NOT NULL AND academy_id IS NULL AND team_id IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS user_role_assignments_global_unique
  ON public.user_role_assignments (user_id, role)
  WHERE edition_id IS NULL AND academy_id IS NULL AND team_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS user_role_assignments_edition_unique
  ON public.user_role_assignments (user_id, role, edition_id)
  WHERE edition_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS user_role_assignments_academy_unique
  ON public.user_role_assignments (user_id, role, academy_id)
  WHERE academy_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS user_role_assignments_team_unique
  ON public.user_role_assignments (user_id, role, team_id)
  WHERE team_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.audit_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_table text NOT NULL,
  resource_id uuid,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  request_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS academy_applications_applicant_created_idx
  ON public.academy_applications (applicant_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS academy_applications_status_created_idx
  ON public.academy_applications (status, created_at DESC);
CREATE INDEX IF NOT EXISTS academy_memberships_user_status_idx
  ON public.academy_memberships (user_id, status);
CREATE INDEX IF NOT EXISTS teams_academy_active_idx
  ON public.teams (academy_id, is_active);
CREATE INDEX IF NOT EXISTS team_category_entries_edition_category_status_idx
  ON public.team_category_entries (edition_id, category_id, status);
CREATE INDEX IF NOT EXISTS user_role_assignments_user_role_idx
  ON public.user_role_assignments (user_id, role);
CREATE INDEX IF NOT EXISTS audit_events_resource_idx
  ON public.audit_events (resource_table, resource_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION public.has_tournament_role(
  requested_role public.app_role,
  requested_edition_id uuid DEFAULT NULL,
  requested_academy_id uuid DEFAULT NULL,
  requested_team_id uuid DEFAULT NULL
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.user_role_assignments assignment
    WHERE assignment.user_id = auth.uid()
      AND (
        assignment.role = 'super_admin'
        OR (
          assignment.role = requested_role
          AND (requested_edition_id IS NULL OR assignment.edition_id = requested_edition_id)
          AND (requested_academy_id IS NULL OR assignment.academy_id = requested_academy_id)
          AND (requested_team_id IS NULL OR assignment.team_id = requested_team_id)
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.has_tournament_role(public.app_role, uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_tournament_role(public.app_role, uuid, uuid, uuid) TO authenticated;

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_category_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_role_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  public.user_profiles,
  public.academy_applications,
  public.academy_memberships,
  public.teams,
  public.team_category_entries,
  public.user_role_assignments,
  public.audit_events
FROM PUBLIC, anon, authenticated;

-- Create empty private buckets only. No storage.objects policies are added here;
-- uploads/downloads remain impossible to API roles until a later reviewed RLS migration.
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('academy-logos', 'academy-logos', false),
  ('player-photos', 'player-photos', false),
  ('player-verification-documents', 'player-verification-documents', false),
  ('tournament-resources', 'tournament-resources', false)
ON CONFLICT (id) DO NOTHING;
