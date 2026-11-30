-- Restores RPCs referenced by the connected Academy, Super Admin, and Match Official frontends.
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

CREATE OR REPLACE FUNCTION public.generate_round_robin_fixtures(
  requested_category_id uuid,
  requested_start_at timestamptz,
  requested_interval_minutes integer DEFAULT 120,
  requested_duration_minutes integer DEFAULT 90,
  requested_venue text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  category_row public.tournament_categories%ROWTYPE;
  team_ids uuid[];
  home_id uuid;
  away_id uuid;
  kickoff timestamptz := requested_start_at;
  conflict_reason text;
  created_count integer := 0;
  v_edition_id uuid;
  i integer;
  j integer;
BEGIN
  SELECT * INTO category_row FROM public.tournament_categories WHERE id = requested_category_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'competition_not_found' USING ERRCODE = 'P0002'; END IF;
  v_edition_id := category_row.edition_id;
  IF NOT (public.is_system_admin() OR public.has_tournament_role('tournament_admin'::public.app_role, v_edition_id, NULL, NULL)) THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_start_at IS NULL OR requested_interval_minutes < requested_duration_minutes THEN RAISE EXCEPTION 'invalid_schedule_window' USING ERRCODE = '22023'; END IF;
  SELECT array_agg(team_id ORDER BY team_id) INTO team_ids
  FROM public.team_category_entries
  WHERE category_id = requested_category_id AND edition_id = v_edition_id AND status = 'approved';
  IF coalesce(array_length(team_ids, 1), 0) < 2 THEN RAISE EXCEPTION 'at_least_two_approved_teams_required' USING ERRCODE = '22023'; END IF;

  FOR i IN 1..array_length(team_ids, 1)-1 LOOP
    FOR j IN i+1..array_length(team_ids, 1) LOOP
      home_id := team_ids[i]; away_id := team_ids[j];
      IF EXISTS (
        SELECT 1 FROM public.fixtures fixture
        WHERE fixture.category_id = requested_category_id
          AND fixture.match_status NOT IN ('cancelled','postponed')
          AND ((fixture.home_team_id = home_id AND fixture.away_team_id = away_id)
            OR (fixture.home_team_id = away_id AND fixture.away_team_id = home_id))
      ) THEN
        RAISE EXCEPTION 'duplicate_team_pairing' USING ERRCODE = '23505';
      END IF;
      conflict_reason := public.check_fixture_schedule_conflict(requested_category_id, home_id, away_id, kickoff, requested_venue, requested_duration_minutes);
      IF conflict_reason IS NOT NULL THEN RAISE EXCEPTION 'schedule_conflict: %', conflict_reason USING ERRCODE = '23P01'; END IF;
      INSERT INTO public.fixtures (edition_id, category_id, home_academy_id, away_academy_id, home_team_id, away_team_id, kickoff_at, venue, match_status, is_published, scheduling_notes)
      SELECT v_edition_id, requested_category_id, home.academy_id, away.academy_id, home.id, away.id, kickoff, requested_venue, 'scheduled', false, 'Generated by approved round-robin scheduling.'
      FROM public.teams home JOIN public.teams away ON away.id = away_id WHERE home.id = home_id;
      created_count := created_count + 1;
      kickoff := kickoff + interval '1 minute' * requested_interval_minutes;
    END LOOP;
  END LOOP;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'round_robin_fixtures_generated', 'tournament_categories', requested_category_id, jsonb_build_object('fixture_count', created_count));
  RETURN created_count;
END;
$$;

REVOKE ALL ON FUNCTION public.update_match_official_profile(uuid, text, text, text, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_assignable_match_officials(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_match_official_assignment(uuid, text, uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_match_report(uuid, integer, integer, boolean, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_match_report(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.generate_round_robin_fixtures(uuid, timestamptz, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_match_official_profile(uuid, text, text, text, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_assignable_match_officials(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_match_official_assignment(uuid, text, uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_match_report(uuid, integer, integer, boolean, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_match_report(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_round_robin_fixtures(uuid, timestamptz, integer, integer, text) TO authenticated;
