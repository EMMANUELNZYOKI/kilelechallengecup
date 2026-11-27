-- Kilele Challenge Cup official management and shared match-reporting workflow.
-- Additive only: no users, fixtures, assignments, reports, scores or events are seeded.

-- Explicit schedule windows are required to make appointment-overlap checks reliable.
ALTER TABLE public.fixtures
  ADD COLUMN IF NOT EXISTS scheduled_end_at timestamptz;

DO $constraints$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.fixtures'::regclass
      AND conname = 'fixtures_scheduled_window_check'
  ) THEN
    ALTER TABLE public.fixtures
      ADD CONSTRAINT fixtures_scheduled_window_check
      CHECK (scheduled_end_at IS NULL OR (kickoff_at IS NOT NULL AND scheduled_end_at > kickoff_at));
  END IF;
END
$constraints$;

CREATE TABLE IF NOT EXISTS public.match_official_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  phone text,
  official_role text NOT NULL CHECK (official_role IN (
    'centre_referee', 'assistant_referee_1', 'assistant_referee_2',
    'fourth_official', 'match_commissioner'
  )),
  license_number text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT match_official_profiles_email_check CHECK (email = lower(btrim(email)) AND length(email) BETWEEN 5 AND 254),
  CONSTRAINT match_official_profiles_name_check CHECK (length(btrim(full_name)) BETWEEN 2 AND 120),
  CONSTRAINT match_official_profiles_phone_check CHECK (phone IS NULL OR length(btrim(phone)) BETWEEN 7 AND 40),
  CONSTRAINT match_official_profiles_license_check CHECK (license_number IS NULL OR length(btrim(license_number)) <= 120)
);
CREATE UNIQUE INDEX IF NOT EXISTS match_official_profiles_email_lower_key
  ON public.match_official_profiles (lower(email));
ALTER TABLE public.match_official_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.match_official_profiles FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.match_official_profiles TO authenticated;
CREATE POLICY match_official_profiles_select_scoped ON public.match_official_profiles
  FOR SELECT TO authenticated USING (
    user_id = (SELECT auth.uid())
    OR public.is_system_admin()
  );

ALTER TABLE public.match_official_assignments
  ADD COLUMN IF NOT EXISTS assignment_role text NOT NULL DEFAULT 'centre_referee';
DO $assignment_constraints$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.match_official_assignments'::regclass
      AND conname = 'match_official_assignments_role_check'
  ) THEN
    ALTER TABLE public.match_official_assignments
      ADD CONSTRAINT match_official_assignments_role_check
      CHECK (assignment_role IN (
        'centre_referee', 'assistant_referee_1', 'assistant_referee_2',
        'fourth_official', 'match_commissioner'
      ));
  END IF;
END
$assignment_constraints$;
CREATE UNIQUE INDEX IF NOT EXISTS match_official_assignments_fixture_role_key
  ON public.match_official_assignments (fixture_id, assignment_role);
CREATE INDEX IF NOT EXISTS match_official_assignments_official_idx
  ON public.match_official_assignments (official_user_id, fixture_id);

CREATE TABLE IF NOT EXISTS public.match_report_cases (
  fixture_id uuid PRIMARY KEY REFERENCES public.fixtures(id) ON DELETE CASCADE,
  report_status text NOT NULL DEFAULT 'live' CHECK (report_status IN (
    'live', 'submitted', 'disputed', 'approved', 'rejected', 'requires_correction'
  )),
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  review_notes text,
  revision integer NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT match_report_cases_review_check CHECK (
    (reviewed_by IS NULL AND reviewed_at IS NULL)
    OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL)
  ),
  CONSTRAINT match_report_cases_notes_length_check CHECK (review_notes IS NULL OR length(review_notes) <= 2000)
);
CREATE INDEX IF NOT EXISTS match_report_cases_status_updated_idx
  ON public.match_report_cases (report_status, updated_at DESC);
ALTER TABLE public.match_report_cases ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.match_report_cases FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.match_report_cases TO authenticated;
CREATE POLICY match_report_cases_select_scoped ON public.match_report_cases
  FOR SELECT TO authenticated USING (public.can_access_fixture(match_report_cases.fixture_id));

CREATE TABLE IF NOT EXISTS public.match_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id uuid NOT NULL REFERENCES public.fixtures(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN (
    'goal', 'own_goal', 'yellow_card', 'red_card', 'substitution',
    'incident', 'halftime', 'fulltime'
  )),
  minute smallint CHECK (minute BETWEEN 0 AND 150),
  team_side text NOT NULL DEFAULT 'neutral' CHECK (team_side IN ('home', 'away', 'neutral')),
  details text,
  is_current boolean NOT NULL DEFAULT true,
  recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT match_events_details_length_check CHECK (details IS NULL OR length(details) <= 500)
);
ALTER TABLE public.match_events
  ADD COLUMN IF NOT EXISTS is_current boolean NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS match_events_fixture_minute_idx
  ON public.match_events (fixture_id, minute, created_at);
ALTER TABLE public.match_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.match_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.match_events TO authenticated;
CREATE POLICY match_events_select_scoped ON public.match_events
  FOR SELECT TO authenticated USING (public.can_access_fixture(match_events.fixture_id));

-- Active profiles are a necessary condition for Match Official fixture access.
CREATE OR REPLACE FUNCTION public.can_access_fixture(requested_fixture_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT requested_fixture_id IS NOT NULL AND (
    public.is_system_admin()
    OR EXISTS (
      SELECT 1 FROM public.fixtures fixture
      JOIN public.user_role_assignments assignment
        ON assignment.edition_id = fixture.edition_id
       AND assignment.user_id = (SELECT auth.uid())
       AND assignment.role = 'tournament_admin'::public.app_role
      WHERE fixture.id = requested_fixture_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.match_official_assignments appointment
      JOIN public.match_official_profiles profile
        ON profile.user_id = appointment.official_user_id
       AND profile.is_active = true
      WHERE appointment.fixture_id = requested_fixture_id
        AND appointment.official_user_id = (SELECT auth.uid())
    )
  );
$$;
REVOKE ALL ON FUNCTION public.can_access_fixture(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_fixture(uuid) TO authenticated;

DROP POLICY IF EXISTS match_results_select_fixture_scoped ON public.match_results;
CREATE POLICY match_results_select_fixture_scoped ON public.match_results
  FOR SELECT TO authenticated
  USING (public.can_access_fixture(match_results.fixture_id));

DROP POLICY IF EXISTS match_official_assignments_select_scoped ON public.match_official_assignments;
CREATE POLICY match_official_assignments_select_scoped ON public.match_official_assignments
  FOR SELECT TO authenticated
  USING (
    (official_user_id = (SELECT auth.uid()) AND EXISTS (
      SELECT 1 FROM public.match_official_profiles profile
      WHERE profile.user_id = match_official_assignments.official_user_id AND profile.is_active = true
    ))
    OR public.is_system_admin()
    OR public.has_tournament_role(
      'tournament_admin'::public.app_role,
      (SELECT fixture.edition_id FROM public.fixtures fixture WHERE fixture.id = match_official_assignments.fixture_id),
      NULL, NULL
    )
  );

CREATE OR REPLACE FUNCTION public.register_match_official(
  requested_user_id uuid,
  requested_email text,
  requested_full_name text,
  requested_phone text,
  requested_official_role text,
  requested_license_number text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  normalized_email text := lower(btrim(coalesce(requested_email, '')));
  normalized_name text := btrim(coalesce(requested_full_name, ''));
  normalized_phone text := nullif(btrim(coalesce(requested_phone, '')), '');
  normalized_license text := nullif(btrim(coalesce(requested_license_number, '')), '');
BEGIN
  IF NOT public.is_system_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF requested_user_id IS NULL OR normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     OR length(normalized_email) > 254 THEN
    RAISE EXCEPTION 'invalid_official_email' USING ERRCODE = '22023';
  END IF;
  IF length(normalized_name) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'invalid_official_name' USING ERRCODE = '22023';
  END IF;
  IF normalized_phone IS NOT NULL AND length(normalized_phone) NOT BETWEEN 7 AND 40 THEN
    RAISE EXCEPTION 'invalid_official_phone' USING ERRCODE = '22023';
  END IF;
  IF normalized_license IS NOT NULL AND length(normalized_license) > 120 THEN
    RAISE EXCEPTION 'invalid_official_license' USING ERRCODE = '22023';
  END IF;
  IF requested_official_role IS NULL OR requested_official_role NOT IN (
    'centre_referee', 'assistant_referee_1', 'assistant_referee_2',
    'fourth_official', 'match_commissioner'
  ) THEN
    RAISE EXCEPTION 'invalid_official_role' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM auth.users auth_user
    WHERE auth_user.id = requested_user_id AND lower(auth_user.email) = normalized_email
  ) THEN
    RAISE EXCEPTION 'invited_user_not_found' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.match_official_profiles (
    user_id, email, full_name, phone, official_role, license_number, is_active, created_by
  ) VALUES (
    requested_user_id, normalized_email, normalized_name, normalized_phone,
    requested_official_role, normalized_license, true, (SELECT auth.uid())
  );
  INSERT INTO public.user_role_assignments (user_id, role, assigned_by)
  VALUES (requested_user_id, 'match_official'::public.app_role, (SELECT auth.uid()))
  ON CONFLICT DO NOTHING;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'match_official_registered', 'match_official_profiles', requested_user_id,
          jsonb_build_object('official_role', requested_official_role));
  RETURN requested_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_match_official_profile(
  requested_user_id uuid,
  requested_full_name text,
  requested_phone text,
  requested_official_role text,
  requested_license_number text,
  requested_is_active boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  prior_profile public.match_official_profiles%ROWTYPE;
  normalized_name text := btrim(coalesce(requested_full_name, ''));
  normalized_phone text := nullif(btrim(coalesce(requested_phone, '')), '');
  normalized_license text := nullif(btrim(coalesce(requested_license_number, '')), '');
BEGIN
  IF NOT public.is_system_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF requested_user_id IS NULL OR requested_is_active IS NULL
     OR length(normalized_name) NOT BETWEEN 2 AND 120
     OR (normalized_phone IS NOT NULL AND length(normalized_phone) NOT BETWEEN 7 AND 40)
     OR (normalized_license IS NOT NULL AND length(normalized_license) > 120)
     OR requested_official_role IS NULL
     OR requested_official_role NOT IN (
       'centre_referee', 'assistant_referee_1', 'assistant_referee_2',
       'fourth_official', 'match_commissioner'
     ) THEN
    RAISE EXCEPTION 'invalid_official_profile' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO prior_profile
  FROM public.match_official_profiles
  WHERE user_id = requested_user_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'official_not_found' USING ERRCODE = 'P0002'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(requested_user_id::text, 0));
  IF prior_profile.official_role IS DISTINCT FROM requested_official_role
     AND EXISTS (
       SELECT 1 FROM public.match_official_assignments appointment
       WHERE appointment.official_user_id = requested_user_id
     ) THEN
    RAISE EXCEPTION 'remove_or_reassign_appointments_before_changing_official_role' USING ERRCODE = '55000';
  END IF;

  IF prior_profile.is_active AND NOT requested_is_active THEN
    INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
    SELECT (SELECT auth.uid()), 'match_official_unassigned_due_to_deactivation', 'fixtures', appointment.fixture_id,
           jsonb_build_object('official_user_id', requested_user_id, 'assignment_role', appointment.assignment_role)
    FROM public.match_official_assignments appointment
    WHERE appointment.official_user_id = requested_user_id;
    DELETE FROM public.match_official_assignments WHERE official_user_id = requested_user_id;
  END IF;

  UPDATE public.match_official_profiles
  SET full_name = normalized_name,
      phone = normalized_phone,
      official_role = requested_official_role,
      license_number = normalized_license,
      is_active = requested_is_active,
      updated_at = now()
  WHERE user_id = requested_user_id;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'match_official_profile_updated', 'match_official_profiles', requested_user_id,
          jsonb_build_object(
            'role_changed', prior_profile.official_role IS DISTINCT FROM requested_official_role,
            'active_changed', prior_profile.is_active IS DISTINCT FROM requested_is_active,
            'is_active', requested_is_active
          ));
  RETURN jsonb_build_object('user_id', requested_user_id, 'is_active', requested_is_active);
END;
$$;

CREATE OR REPLACE FUNCTION public.list_assignable_match_officials(requested_edition_id uuid)
RETURNS TABLE (user_id uuid, full_name text, official_role text, is_active boolean)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF requested_edition_id IS NULL THEN
    RAISE EXCEPTION 'edition_required' USING ERRCODE = '22023';
  END IF;
  IF NOT public.is_system_admin()
     AND NOT public.has_tournament_role('tournament_admin'::public.app_role, requested_edition_id, NULL, NULL) THEN
    RAISE EXCEPTION 'not_authorized_for_edition' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT profile.user_id, profile.full_name, profile.official_role, profile.is_active
  FROM public.match_official_profiles profile
  ORDER BY profile.full_name;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_match_official_assignment(
  requested_fixture_id uuid,
  requested_assignment_role text,
  requested_official_user_id uuid DEFAULT NULL,
  requested_reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  fixture_row public.fixtures%ROWTYPE;
  prior_user_id uuid;
  assignment_id uuid;
  normalized_reason text := nullif(btrim(coalesce(requested_reason, '')), '');
BEGIN
  SELECT * INTO fixture_row
  FROM public.fixtures
  WHERE id = requested_fixture_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fixture_not_found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.is_system_admin()
     AND NOT public.has_tournament_role('tournament_admin'::public.app_role, fixture_row.edition_id, NULL, NULL) THEN
    RAISE EXCEPTION 'not_authorized_for_fixture' USING ERRCODE = '42501';
  END IF;
  IF requested_assignment_role IS NULL OR requested_assignment_role NOT IN (
    'centre_referee', 'assistant_referee_1', 'assistant_referee_2',
    'fourth_official', 'match_commissioner'
  ) THEN
    RAISE EXCEPTION 'invalid_assignment_role' USING ERRCODE = '22023';
  END IF;
  IF fixture_row.match_status IN ('cancelled', 'postponed') THEN
    RAISE EXCEPTION 'fixture_not_assignable' USING ERRCODE = '22023';
  END IF;
  IF fixture_row.match_status = 'completed' AND requested_official_user_id IS NOT NULL
     AND (NOT public.is_system_admin() OR length(coalesce(normalized_reason, '')) < 10) THEN
    RAISE EXCEPTION 'completed_fixture_assignment_requires_super_admin_reason' USING ERRCODE = '42501';
  END IF;

  SELECT official_user_id INTO prior_user_id
  FROM public.match_official_assignments
  WHERE fixture_id = requested_fixture_id AND assignment_role = requested_assignment_role;

  IF requested_official_user_id IS NOT NULL THEN
    -- Serialize all scheduling checks for this official, including assignments to different fixtures.
    PERFORM pg_advisory_xact_lock(hashtextextended(requested_official_user_id::text, 0));
    IF fixture_row.kickoff_at IS NULL OR fixture_row.scheduled_end_at IS NULL THEN
      RAISE EXCEPTION 'fixture_schedule_window_required' USING ERRCODE = '22023';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.match_official_profiles profile
      WHERE profile.user_id = requested_official_user_id AND profile.is_active = true
        AND profile.official_role = requested_assignment_role
    ) THEN
      RAISE EXCEPTION 'official_inactive_missing_or_role_mismatch' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.match_official_assignments other_appointment
      JOIN public.fixtures other_fixture ON other_fixture.id = other_appointment.fixture_id
      WHERE other_appointment.official_user_id = requested_official_user_id
        AND other_appointment.fixture_id <> requested_fixture_id
        AND other_fixture.match_status NOT IN ('cancelled', 'postponed')
        AND (
          other_fixture.kickoff_at IS NULL
          OR other_fixture.scheduled_end_at IS NULL
          OR tstzrange(other_fixture.kickoff_at, other_fixture.scheduled_end_at, '[)')
             && tstzrange(fixture_row.kickoff_at, fixture_row.scheduled_end_at, '[)')
        )
    ) THEN
      RAISE EXCEPTION 'official_has_overlapping_or_unscheduled_assignment' USING ERRCODE = '23P01';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.match_official_assignments other_role
      WHERE other_role.fixture_id = requested_fixture_id
        AND other_role.official_user_id = requested_official_user_id
        AND other_role.assignment_role <> requested_assignment_role
    ) THEN
      RAISE EXCEPTION 'official_already_assigned_to_fixture' USING ERRCODE = '23505';
    END IF;
  END IF;

  DELETE FROM public.match_official_assignments
  WHERE fixture_id = requested_fixture_id AND assignment_role = requested_assignment_role;
  IF requested_official_user_id IS NOT NULL THEN
    INSERT INTO public.match_official_assignments (
      fixture_id, official_user_id, assigned_by, assignment_role
    ) VALUES (
      requested_fixture_id, requested_official_user_id, (SELECT auth.uid()), requested_assignment_role
    )
    RETURNING id INTO assignment_id;
    INSERT INTO public.user_role_assignments (user_id, role, edition_id, assigned_by)
    VALUES (requested_official_user_id, 'match_official'::public.app_role, fixture_row.edition_id, (SELECT auth.uid()))
    ON CONFLICT DO NOTHING;
  END IF;

  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()),
          CASE WHEN requested_official_user_id IS NULL THEN 'match_official_unassigned' ELSE 'match_official_assigned' END,
          'fixtures', requested_fixture_id,
          jsonb_build_object(
            'assignment_role', requested_assignment_role,
            'previous_official_user_id', prior_user_id,
            'official_user_id', requested_official_user_id,
            'reason', normalized_reason
          ));
  RETURN assignment_id;
END;
$$;


CREATE OR REPLACE FUNCTION public.guard_fixture_official_schedule_overlap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  appointment record;
BEGIN
  IF NEW.kickoff_at IS NOT DISTINCT FROM OLD.kickoff_at
     AND NEW.scheduled_end_at IS NOT DISTINCT FROM OLD.scheduled_end_at THEN
    RETURN NEW;
  END IF;
  FOR appointment IN
    SELECT DISTINCT official_user_id
    FROM public.match_official_assignments
    WHERE fixture_id = NEW.id
    ORDER BY official_user_id
  LOOP
    PERFORM pg_advisory_xact_lock(hashtextextended(appointment.official_user_id::text, 0));
  END LOOP;
  IF EXISTS (SELECT 1 FROM public.match_official_assignments WHERE fixture_id = NEW.id) THEN
    IF NEW.kickoff_at IS NULL OR NEW.scheduled_end_at IS NULL OR NEW.scheduled_end_at <= NEW.kickoff_at THEN
      RAISE EXCEPTION 'fixture_schedule_window_required_for_appointments' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
      SELECT 1
      FROM public.match_official_assignments current_appointment
      JOIN public.match_official_assignments other_appointment
        ON other_appointment.official_user_id = current_appointment.official_user_id
       AND other_appointment.fixture_id <> NEW.id
      JOIN public.fixtures other_fixture ON other_fixture.id = other_appointment.fixture_id
      WHERE current_appointment.fixture_id = NEW.id
        AND other_fixture.match_status NOT IN ('cancelled', 'postponed')
        AND (
          other_fixture.kickoff_at IS NULL OR other_fixture.scheduled_end_at IS NULL
          OR tstzrange(other_fixture.kickoff_at, other_fixture.scheduled_end_at, '[)')
             && tstzrange(NEW.kickoff_at, NEW.scheduled_end_at, '[)')
        )
    ) THEN
      RAISE EXCEPTION 'reschedule_would_overlap_match_official' USING ERRCODE = '23P01';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_fixture_official_schedule_overlap() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS fixtures_guard_match_official_schedule ON public.fixtures;
CREATE TRIGGER fixtures_guard_match_official_schedule
BEFORE UPDATE OF kickoff_at, scheduled_end_at ON public.fixtures
FOR EACH ROW EXECUTE FUNCTION public.guard_fixture_official_schedule_overlap();

-- Backward-compatible wrapper for the previously deployed invitation function.
CREATE OR REPLACE FUNCTION public.assign_match_official(
  requested_fixture_id uuid,
  requested_official_user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN public.set_match_official_assignment(
    requested_fixture_id, 'centre_referee', requested_official_user_id, NULL
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_match_report(
  requested_fixture_id uuid,
  requested_home_score integer,
  requested_away_score integer,
  requested_is_final boolean,
  requested_events jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  actor_id uuid := (SELECT auth.uid());
  fixture_row public.fixtures%ROWTYPE;
  case_row public.match_report_cases%ROWTYPE;
  prior_home integer;
  prior_away integer;
  official_assignment_role text;
  is_admin boolean;
  event_item jsonb;
  event_count integer := 0;
  new_status text;
BEGIN
  IF actor_id IS NULL THEN RAISE EXCEPTION 'authentication_required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO fixture_row
  FROM public.fixtures
  WHERE id = requested_fixture_id
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fixture_not_found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.can_access_fixture(requested_fixture_id) THEN
    RAISE EXCEPTION 'not_authorized_for_fixture' USING ERRCODE = '42501';
  END IF;
  IF fixture_row.match_status IN ('cancelled', 'postponed') THEN
    RAISE EXCEPTION 'fixture_not_reportable' USING ERRCODE = '22023';
  END IF;
  IF requested_events IS NULL OR jsonb_typeof(requested_events) <> 'array'
     OR jsonb_array_length(requested_events) > 50 THEN
    RAISE EXCEPTION 'invalid_event_batch' USING ERRCODE = '22023';
  END IF;

  is_admin := public.is_system_admin()
    OR public.has_tournament_role('tournament_admin'::public.app_role, fixture_row.edition_id, NULL, NULL);
  SELECT appointment.assignment_role INTO official_assignment_role
  FROM public.match_official_assignments appointment
  WHERE appointment.fixture_id = requested_fixture_id AND appointment.official_user_id = actor_id;
  IF official_assignment_role IS NULL THEN
    RAISE EXCEPTION 'official_assignment_required' USING ERRCODE = '42501';
  END IF;
  IF official_assignment_role <> 'centre_referee'
     AND (requested_home_score IS NOT NULL OR requested_away_score IS NOT NULL OR coalesce(requested_is_final, false)) THEN
    RAISE EXCEPTION 'centre_referee_only_score_submission' USING ERRCODE = '42501';
  END IF;
  IF requested_is_final IS NULL THEN RAISE EXCEPTION 'final_flag_required' USING ERRCODE = '22023'; END IF;
  IF requested_is_final AND official_assignment_role <> 'centre_referee' THEN
    RAISE EXCEPTION 'centre_referee_only_final_submission' USING ERRCODE = '42501';
  END IF;
  IF requested_is_final AND (requested_home_score IS NULL OR requested_away_score IS NULL) THEN
    RAISE EXCEPTION 'final_report_requires_both_scores' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO case_row
  FROM public.match_report_cases
  WHERE fixture_id = requested_fixture_id
  FOR UPDATE;
  IF FOUND AND case_row.report_status IN ('approved', 'disputed')
     AND NOT is_admin THEN
    RAISE EXCEPTION 'report_locked_pending_admin_decision' USING ERRCODE = '55000';
  END IF;
  IF FOUND AND case_row.report_status IN ('approved', 'disputed') AND is_admin THEN
    RAISE EXCEPTION 'admin_must_resolve_report_before_edit' USING ERRCODE = '55000';
  END IF;
  IF fixture_row.match_status = 'completed'
     AND NOT (coalesce(case_row.report_status = 'requires_correction', false)
              AND requested_is_final
              AND official_assignment_role = 'centre_referee') THEN
    RAISE EXCEPTION 'completed_fixture_requires_correction_decision' USING ERRCODE = '55000';
  END IF;

  IF case_row.report_status = 'requires_correction' THEN
    UPDATE public.match_events SET is_current = false
    WHERE fixture_id = requested_fixture_id AND is_current = true;
  END IF;

  IF requested_home_score IS NOT NULL OR requested_away_score IS NOT NULL THEN
    IF requested_home_score IS NULL OR requested_away_score IS NULL
       OR requested_home_score < 0 OR requested_away_score < 0 THEN
      RAISE EXCEPTION 'valid_score_pair_required' USING ERRCODE = '22023';
    END IF;
    SELECT home_score, away_score INTO prior_home, prior_away
    FROM public.match_results WHERE fixture_id = requested_fixture_id;
    new_status := CASE WHEN requested_is_final THEN 'submitted' ELSE 'live' END;
    INSERT INTO public.match_results (fixture_id, home_score, away_score, is_published, approved_at)
    VALUES (requested_fixture_id, requested_home_score, requested_away_score, false, NULL)
    ON CONFLICT (fixture_id) DO UPDATE
      SET home_score = EXCLUDED.home_score, away_score = EXCLUDED.away_score,
          is_published = false, approved_at = NULL;
    IF case_row.fixture_id IS NULL THEN
      INSERT INTO public.match_report_cases (
        fixture_id, report_status, submitted_by, submitted_at, revision, updated_at
      ) VALUES (
        requested_fixture_id, new_status, actor_id, now(), 1, now()
      );
    ELSE
      UPDATE public.match_report_cases
      SET report_status = new_status,
          submitted_by = actor_id,
          submitted_at = now(),
          reviewed_by = NULL,
          reviewed_at = NULL,
          review_notes = NULL,
          revision = revision + 1,
          updated_at = now()
      WHERE fixture_id = requested_fixture_id;
    END IF;
    UPDATE public.fixtures
    SET match_status = CASE WHEN requested_is_final THEN 'completed' ELSE 'live' END
    WHERE id = requested_fixture_id;
    INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
    VALUES (actor_id, CASE WHEN requested_is_final THEN 'match_report_submitted' ELSE 'match_report_live_update' END,
            'match_results', requested_fixture_id,
            jsonb_build_object(
              'previous_home_score', prior_home,
              'previous_away_score', prior_away,
              'home_score', requested_home_score,
              'away_score', requested_away_score,
              'is_final', requested_is_final,
              'revision', CASE WHEN case_row.fixture_id IS NULL THEN 1 ELSE case_row.revision + 1 END
            ));
  ELSIF jsonb_array_length(requested_events) = 0 THEN
    RAISE EXCEPTION 'score_or_event_required' USING ERRCODE = '22023';
  END IF;

  FOR event_item IN SELECT value FROM jsonb_array_elements(requested_events) AS elements(value) LOOP
    IF jsonb_typeof(event_item) <> 'object'
       OR coalesce(event_item ->> 'event_type', '') NOT IN (
         'goal', 'own_goal', 'yellow_card', 'red_card', 'substitution',
         'incident', 'halftime', 'fulltime'
       )
       OR coalesce(event_item ->> 'team_side', 'neutral') NOT IN ('home', 'away', 'neutral')
       OR (event_item ? 'minute' AND nullif(event_item ->> 'minute', '') IS NOT NULL
           AND (event_item ->> 'minute') !~ '^[0-9]{1,3}$')
       OR (nullif(event_item ->> 'minute', '') IS NOT NULL
           AND (event_item ->> 'minute')::integer NOT BETWEEN 0 AND 150)
       OR length(coalesce(event_item ->> 'details', '')) > 500 THEN
      RAISE EXCEPTION 'invalid_match_event' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.match_events (
      fixture_id, event_type, minute, team_side, details, recorded_by
    ) VALUES (
      requested_fixture_id,
      event_item ->> 'event_type',
      nullif(event_item ->> 'minute', '')::smallint,
      coalesce(event_item ->> 'team_side', 'neutral'),
      nullif(btrim(coalesce(event_item ->> 'details', '')), ''),
      actor_id
    );
    event_count := event_count + 1;
  END LOOP;

  IF event_count > 0 AND fixture_row.match_status = 'scheduled' THEN
    UPDATE public.fixtures SET match_status = 'live' WHERE id = requested_fixture_id;
  END IF;
  RETURN jsonb_build_object(
    'fixture_id', requested_fixture_id,
    'report_status', CASE WHEN requested_is_final THEN 'submitted' ELSE 'live' END,
    'events_added', event_count
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.review_match_report(
  requested_fixture_id uuid,
  requested_decision text,
  requested_message text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  fixture_row public.fixtures%ROWTYPE;
  case_row public.match_report_cases%ROWTYPE;
  normalized_message text := nullif(btrim(coalesce(requested_message, '')), '');
  is_admin boolean;
BEGIN
  SELECT * INTO fixture_row FROM public.fixtures WHERE id = requested_fixture_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fixture_not_found' USING ERRCODE = 'P0002'; END IF;
  is_admin := public.is_system_admin()
    OR public.has_tournament_role('tournament_admin'::public.app_role, fixture_row.edition_id, NULL, NULL);
  IF NOT is_admin THEN RAISE EXCEPTION 'not_authorized_to_review' USING ERRCODE = '42501'; END IF;
  IF requested_decision IS NULL OR requested_decision NOT IN ('approved', 'disputed', 'rejected', 'requires_correction') THEN
    RAISE EXCEPTION 'invalid_report_decision' USING ERRCODE = '22023';
  END IF;
  IF requested_decision IN ('disputed', 'rejected', 'requires_correction')
     AND (normalized_message IS NULL OR length(normalized_message) < 5 OR length(normalized_message) > 2000) THEN
    RAISE EXCEPTION 'review_reason_required' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO case_row
  FROM public.match_report_cases
  WHERE fixture_id = requested_fixture_id
  FOR UPDATE;
  IF NOT FOUND OR case_row.report_status NOT IN ('submitted', 'disputed', 'approved') THEN
    RAISE EXCEPTION 'submitted_report_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF requested_decision = 'approved' AND fixture_row.match_status <> 'completed' THEN
    RAISE EXCEPTION 'only_final_reports_can_be_approved' USING ERRCODE = '22023';
  END IF;

  UPDATE public.match_report_cases
  SET report_status = requested_decision,
      reviewed_by = (SELECT auth.uid()),
      reviewed_at = now(),
      review_notes = normalized_message,
      updated_at = now()
  WHERE fixture_id = requested_fixture_id;
  UPDATE public.match_results
  SET is_published = (requested_decision = 'approved'),
      approved_at = CASE WHEN requested_decision = 'approved' THEN now() ELSE NULL END
  WHERE fixture_id = requested_fixture_id;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'match_report_reviewed', 'match_results', requested_fixture_id,
          jsonb_build_object(
            'previous_status', case_row.report_status,
            'decision', requested_decision,
            'reason', normalized_message
          ));
  RETURN jsonb_build_object('fixture_id', requested_fixture_id, 'report_status', requested_decision);
END;
$$;

-- Revoke anonymous table access to match_results: public feeds use restricted, explicit views.
REVOKE SELECT ON TABLE public.match_results FROM PUBLIC, anon;
CREATE OR REPLACE VIEW public.public_match_scores WITH (security_barrier = true) AS
SELECT
  fixture.id AS fixture_id,
  fixture.edition_id,
  fixture.category_id,
  fixture.home_academy_id,
  fixture.away_academy_id,
  fixture.kickoff_at,
  fixture.venue,
  fixture.match_status,
  result.home_score,
  result.away_score,
  report.report_status,
  result.approved_at
FROM public.match_results result
JOIN public.match_report_cases report ON report.fixture_id = result.fixture_id
JOIN public.fixtures fixture ON fixture.id = result.fixture_id
JOIN public.tournament_editions edition ON edition.id = fixture.edition_id
JOIN public.tournament_categories category
  ON category.id = fixture.category_id AND category.edition_id = fixture.edition_id
JOIN public.academies home_academy ON home_academy.id = fixture.home_academy_id
JOIN public.academies away_academy ON away_academy.id = fixture.away_academy_id
WHERE fixture.is_published = true
  AND fixture.published_at IS NOT NULL AND fixture.published_at <= now()
  AND edition.status = 'published'
  AND edition.published_at IS NOT NULL AND edition.published_at <= now()
  AND category.is_published = true
  AND category.published_at IS NOT NULL AND category.published_at <= now()
  AND home_academy.public_status = 'approved'
  AND home_academy.published_at IS NOT NULL AND home_academy.published_at <= now()
  AND away_academy.public_status = 'approved'
  AND away_academy.published_at IS NOT NULL AND away_academy.published_at <= now()
  AND (
    (report.report_status = 'live' AND fixture.match_status = 'live' AND result.is_published = false)
    OR
    (report.report_status = 'approved' AND fixture.match_status = 'completed'
      AND result.is_published = true AND result.approved_at IS NOT NULL AND result.approved_at <= now())
  );
COMMENT ON VIEW public.public_match_scores IS
  'Limited public live scores and approved completed results; excludes submitter, reviewer and private report details.';
GRANT SELECT ON public.public_match_scores TO anon, authenticated;

CREATE OR REPLACE VIEW public.public_tournament_standings WITH (security_barrier = true) AS
WITH finals AS (
  SELECT
    fixture.edition_id,
    edition.name AS edition_name,
    edition.season_label,
    fixture.category_id,
    category.name AS category_name,
    category.age_band,
    fixture.home_academy_id,
    fixture.away_academy_id,
    public_score.home_score,
    public_score.away_score
  FROM public.public_match_scores public_score
  JOIN public.fixtures fixture ON fixture.id = public_score.fixture_id
  JOIN public.tournament_editions edition ON edition.id = fixture.edition_id
  JOIN public.tournament_categories category ON category.id = fixture.category_id
  WHERE public_score.report_status = 'approved'
), team_results AS (
  SELECT
    edition_id, edition_name, season_label, category_id, category_name, age_band,
    home_academy_id AS academy_id,
    1 AS played,
    CASE WHEN home_score > away_score THEN 1 ELSE 0 END AS wins,
    CASE WHEN home_score = away_score THEN 1 ELSE 0 END AS draws,
    CASE WHEN home_score < away_score THEN 1 ELSE 0 END AS losses,
    home_score AS goals_for,
    away_score AS goals_against,
    CASE WHEN home_score > away_score THEN 3 WHEN home_score = away_score THEN 1 ELSE 0 END AS points
  FROM finals
  UNION ALL
  SELECT
    edition_id, edition_name, season_label, category_id, category_name, age_band,
    away_academy_id AS academy_id,
    1 AS played,
    CASE WHEN away_score > home_score THEN 1 ELSE 0 END AS wins,
    CASE WHEN away_score = home_score THEN 1 ELSE 0 END AS draws,
    CASE WHEN away_score < home_score THEN 1 ELSE 0 END AS losses,
    away_score AS goals_for,
    home_score AS goals_against,
    CASE WHEN away_score > home_score THEN 3 WHEN away_score = home_score THEN 1 ELSE 0 END AS points
  FROM finals
)
SELECT
  team_results.edition_id,
  team_results.edition_name,
  team_results.season_label,
  team_results.category_id,
  team_results.category_name,
  team_results.age_band,
  academy.id AS academy_id,
  academy.name AS academy_name,
  sum(team_results.played)::integer AS played,
  sum(team_results.wins)::integer AS wins,
  sum(team_results.draws)::integer AS draws,
  sum(team_results.losses)::integer AS losses,
  sum(team_results.goals_for)::integer AS goals_for,
  sum(team_results.goals_against)::integer AS goals_against,
  (sum(team_results.goals_for) - sum(team_results.goals_against))::integer AS goal_difference,
  sum(team_results.points)::integer AS points
FROM team_results
JOIN public.academies academy ON academy.id = team_results.academy_id
GROUP BY
  team_results.edition_id, team_results.edition_name, team_results.season_label,
  team_results.category_id, team_results.category_name, team_results.age_band,
  academy.id, academy.name;
COMMENT ON VIEW public.public_tournament_standings IS
  'Derived public W/D/L, goals and 3/1/0 points from approved published final scores only; no unapproved or disputed report contributes.';
GRANT SELECT ON public.public_tournament_standings TO anon, authenticated;

REVOKE ALL ON FUNCTION public.register_match_official(uuid, text, text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_match_official_profile(uuid, text, text, text, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_assignable_match_officials(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_match_official_assignment(uuid, text, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.assign_match_official(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_match_report(uuid, integer, integer, boolean, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_match_report(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_match_official(uuid, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_match_official_profile(uuid, text, text, text, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_assignable_match_officials(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_match_official_assignment(uuid, text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_match_official(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_match_report(uuid, integer, integer, boolean, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_match_report(uuid, text, text) TO authenticated;
