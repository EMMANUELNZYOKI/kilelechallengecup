-- Supabase Auth portal foundation: explicit API grants, RLS and trusted role transitions.
-- No user, application, academy, team, player, payment or fixture records are created.

CREATE OR REPLACE FUNCTION public.is_system_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (SELECT auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.user_role_assignments assignment
    WHERE assignment.user_id = (SELECT auth.uid())
      AND assignment.role = 'super_admin'::public.app_role
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_academy(requested_academy_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT requested_academy_id IS NOT NULL AND (
    public.is_system_admin()
    OR EXISTS (
      SELECT 1 FROM public.user_role_assignments assignment
      WHERE assignment.user_id = (SELECT auth.uid())
        AND assignment.role = 'academy_admin'::public.app_role
        AND assignment.academy_id = requested_academy_id
    )
    OR EXISTS (
      SELECT 1 FROM public.academy_memberships membership
      WHERE membership.user_id = (SELECT auth.uid())
        AND membership.academy_id = requested_academy_id
        AND membership.status = 'active'::public.membership_status
        AND membership.role IN ('owner'::public.academy_membership_role, 'academy_admin'::public.academy_membership_role)
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_team(requested_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT requested_team_id IS NOT NULL AND (
    public.is_system_admin()
    OR EXISTS (
      SELECT 1 FROM public.teams team
      WHERE team.id = requested_team_id
        AND public.can_manage_academy(team.academy_id)
    )
    OR EXISTS (
      SELECT 1 FROM public.user_role_assignments assignment
      WHERE assignment.user_id = (SELECT auth.uid())
        AND assignment.role = 'coach_manager'::public.app_role
        AND assignment.team_id = requested_team_id
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_team_in_edition(requested_team_id uuid, requested_edition_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT requested_team_id IS NOT NULL AND requested_edition_id IS NOT NULL AND (
    public.can_access_team(requested_team_id)
    OR (public.has_tournament_role('tournament_admin'::public.app_role, requested_edition_id, NULL, NULL)
        AND EXISTS (
          SELECT 1 FROM public.team_category_entries entry
          WHERE entry.team_id = requested_team_id AND entry.edition_id = requested_edition_id
        ))
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_academy_in_edition(requested_academy_id uuid, requested_edition_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT requested_academy_id IS NOT NULL AND requested_edition_id IS NOT NULL AND (
    public.is_system_admin()
    OR (public.has_tournament_role('tournament_admin'::public.app_role, requested_edition_id, NULL, NULL)
        AND EXISTS (
          SELECT 1 FROM public.teams team
          JOIN public.team_category_entries entry ON entry.team_id = team.id
          WHERE team.academy_id = requested_academy_id AND entry.edition_id = requested_edition_id
        ))
  );
$$;

CREATE TABLE IF NOT EXISTS public.match_official_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id uuid NOT NULL REFERENCES public.fixtures(id) ON DELETE CASCADE,
  official_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT match_official_assignments_fixture_official_key UNIQUE (fixture_id, official_user_id)
);
CREATE INDEX IF NOT EXISTS match_official_assignments_user_fixture_idx
  ON public.match_official_assignments (official_user_id, fixture_id);
ALTER TABLE public.match_official_assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.match_official_assignments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.match_official_assignments TO authenticated;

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
      SELECT 1 FROM public.match_official_assignments assignment
      WHERE assignment.fixture_id = requested_fixture_id
        AND assignment.official_user_id = (SELECT auth.uid())
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.review_academy_application(
  requested_application_id uuid,
  requested_status public.academy_application_status,
  requested_message text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  application_row public.academy_applications%ROWTYPE;
  academy_id uuid;
  academy_slug text;
BEGIN
  IF NOT public.is_system_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF requested_status NOT IN (
    'under_review'::public.academy_application_status,
    'approved'::public.academy_application_status,
    'rejected'::public.academy_application_status,
    'more_information_required'::public.academy_application_status
  ) THEN
    RAISE EXCEPTION 'invalid_application_status' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO application_row
  FROM public.academy_applications
  WHERE id = requested_application_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'application_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF application_row.status = 'approved'::public.academy_application_status THEN
    RAISE EXCEPTION 'application_already_approved' USING ERRCODE = '23505';
  END IF;

  IF requested_status = 'approved'::public.academy_application_status THEN
    academy_slug := trim(both '-' from regexp_replace(lower(application_row.organization_name), '[^a-z0-9]+', '-', 'g'));
    IF academy_slug = '' THEN academy_slug := 'academy'; END IF;
    academy_slug := left(academy_slug, 80) || '-' || lower(substr(replace(application_row.id::text, '-', ''), 1, 8));
    INSERT INTO public.academies (slug, name, county, town, organization_type, public_status)
    VALUES (academy_slug, application_row.organization_name, application_row.county, application_row.town,
            application_row.organization_type, 'pending')
    RETURNING id INTO academy_id;
    INSERT INTO public.academy_memberships (academy_id, user_id, role, status, invited_by)
    VALUES (academy_id, application_row.applicant_user_id, 'owner', 'active', (SELECT auth.uid()));
    INSERT INTO public.user_role_assignments (user_id, role, academy_id, assigned_by)
    VALUES (application_row.applicant_user_id, 'academy_admin', academy_id, (SELECT auth.uid()));
  END IF;

  UPDATE public.academy_applications
  SET status = requested_status,
      review_notes = NULLIF(left(coalesce(requested_message, ''), 2000), ''),
      reviewed_by = (SELECT auth.uid()),
      reviewed_at = now(),
      updated_at = now()
  WHERE id = requested_application_id;

  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'academy_application_reviewed', 'academy_applications', requested_application_id,
          jsonb_build_object('status', requested_status::text, 'academy_id', academy_id));

  RETURN jsonb_build_object('application_id', requested_application_id, 'status', requested_status,
                            'academy_id', academy_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.assign_match_official(
  requested_fixture_id uuid,
  requested_official_user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  fixture_edition_id uuid;
  assignment_id uuid;
BEGIN
  SELECT edition_id INTO fixture_edition_id FROM public.fixtures WHERE id = requested_fixture_id;
  IF fixture_edition_id IS NULL THEN RAISE EXCEPTION 'fixture_not_found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.is_system_admin()
     AND NOT public.has_tournament_role('tournament_admin'::public.app_role, fixture_edition_id, NULL, NULL) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.user_role_assignments (user_id, role, edition_id, assigned_by)
  VALUES (requested_official_user_id, 'match_official', fixture_edition_id, (SELECT auth.uid()))
  ON CONFLICT DO NOTHING;
  INSERT INTO public.match_official_assignments (fixture_id, official_user_id, assigned_by)
  VALUES (requested_fixture_id, requested_official_user_id, (SELECT auth.uid()))
  ON CONFLICT (fixture_id, official_user_id) DO UPDATE SET assigned_by = EXCLUDED.assigned_by
  RETURNING id INTO assignment_id;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'match_official_assigned', 'fixtures', requested_fixture_id,
          jsonb_build_object('official_user_id', requested_official_user_id));
  RETURN assignment_id;
END;
$$;

-- Profiles are private and user-editable only for their own non-role fields.
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON public.user_profiles TO authenticated;
GRANT UPDATE (display_name, phone) ON public.user_profiles TO authenticated;
CREATE POLICY user_profiles_select_self ON public.user_profiles
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY user_profiles_update_self ON public.user_profiles
  FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.user_profiles (user_id, display_name, phone)
  VALUES (NEW.id, NULLIF(NEW.raw_user_meta_data ->> 'display_name', ''), NULLIF(NEW.raw_user_meta_data ->> 'phone', ''))
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_created_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- Applicants submit only their own pending applications and can read only their own status.
GRANT SELECT ON public.academy_applications TO authenticated;
GRANT INSERT (applicant_user_id, organization_type, organization_name, registration_number,
              country, county, town, physical_address, primary_contact_name, primary_contact_email,
              primary_contact_phone, intended_categories, intended_team_count, rules_accepted_at)
  ON public.academy_applications TO authenticated;
CREATE POLICY academy_applications_select_own_or_admin ON public.academy_applications
  FOR SELECT TO authenticated
  USING (applicant_user_id = (SELECT auth.uid()) OR public.is_system_admin());
CREATE POLICY academy_applications_insert_own_pending ON public.academy_applications
  FOR INSERT TO authenticated
  WITH CHECK (
    applicant_user_id = (SELECT auth.uid())
    AND country = 'Kenya'
    AND length(btrim(organization_name)) BETWEEN 2 AND 160
    AND length(btrim(primary_contact_name)) BETWEEN 2 AND 120
    AND intended_team_count BETWEEN 1 AND 100
    AND rules_accepted_at <= now()
    AND status = 'pending'::public.academy_application_status
    AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_notes IS NULL
  );

-- Role and membership records are readable only by their subject or a system admin.
GRANT SELECT ON public.user_role_assignments, public.academy_memberships TO authenticated;
CREATE POLICY user_role_assignments_select_own_or_admin ON public.user_role_assignments
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_system_admin());
CREATE POLICY academy_memberships_select_own_or_admin ON public.academy_memberships
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_system_admin());

-- Academy/team data is scoped to active owners/admins and assigned coaches.
GRANT SELECT ON public.teams, public.team_category_entries TO authenticated;
GRANT INSERT (academy_id, name, logo_path, manager_name, manager_email, manager_phone,
              head_coach_name, assistant_coach_name, kit_home, kit_away)
  ON public.teams TO authenticated;
GRANT INSERT (team_id, edition_id, category_id) ON public.team_category_entries TO authenticated;
GRANT UPDATE (name, logo_path, manager_name, manager_email, manager_phone, head_coach_name,
              assistant_coach_name, kit_home, kit_away, updated_at)
  ON public.teams TO authenticated;
CREATE POLICY academies_select_scoped ON public.academies
  FOR SELECT TO authenticated USING (
    public.can_manage_academy(id)
    OR EXISTS (SELECT 1 FROM public.team_category_entries entry
               WHERE public.can_access_academy_in_edition(id, entry.edition_id))
  );
CREATE POLICY teams_select_scoped ON public.teams
  FOR SELECT TO authenticated USING (
    public.can_manage_academy(academy_id) OR public.can_access_team(id)
    OR EXISTS (SELECT 1 FROM public.team_category_entries entry
               WHERE entry.team_id = id AND public.can_access_team_in_edition(id, entry.edition_id))
  );
CREATE POLICY teams_insert_scoped ON public.teams
  FOR INSERT TO authenticated WITH CHECK (public.can_manage_academy(academy_id));
CREATE POLICY teams_update_scoped ON public.teams
  FOR UPDATE TO authenticated USING (public.can_manage_academy(academy_id))
  WITH CHECK (public.can_manage_academy(academy_id));
CREATE POLICY team_entries_select_scoped ON public.team_category_entries
  FOR SELECT TO authenticated USING (public.can_access_team_in_edition(team_id, edition_id));
CREATE POLICY team_entries_insert_scoped ON public.team_category_entries
  FOR INSERT TO authenticated WITH CHECK (
    status = 'draft'::public.team_entry_status AND submitted_at IS NULL
    AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_notes IS NULL
    AND EXISTS (SELECT 1 FROM public.teams team WHERE team.id = team_id AND public.can_manage_academy(team.academy_id))
  );

GRANT SELECT ON public.fixtures, public.match_results TO authenticated;

-- Assigned match officials see only assigned fixture records; delegated admins retain edition scope.
CREATE POLICY match_official_assignments_select_scoped ON public.match_official_assignments
  FOR SELECT TO authenticated
  USING (official_user_id = (SELECT auth.uid()) OR public.is_system_admin()
    OR public.has_tournament_role('tournament_admin'::public.app_role,
        (SELECT fixture.edition_id FROM public.fixtures fixture WHERE fixture.id = fixture_id), NULL, NULL));
CREATE POLICY fixtures_select_assigned_or_admin ON public.fixtures
  FOR SELECT TO authenticated USING (public.can_access_fixture(id));
CREATE POLICY match_results_select_assigned_or_admin ON public.match_results
  FOR SELECT TO authenticated USING (public.can_access_fixture(fixture_id));

REVOKE ALL ON FUNCTION public.is_system_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_manage_academy(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_access_team(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_access_team_in_edition(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_access_academy_in_edition(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_access_fixture(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_academy_application(uuid, public.academy_application_status, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.assign_match_official(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_system_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_academy(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_team(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_team_in_edition(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_academy_in_edition(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_fixture(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_academy_application(uuid, public.academy_application_status, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_match_official(uuid, uuid) TO authenticated;

-- No client API writes to role assignments, memberships, review status or private storage.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.user_role_assignments FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.academy_memberships FROM anon, authenticated;
