-- Global active Match Official reporting and audited announcement management.
-- Additive compatibility layer; no users, fixtures, results, or announcements are seeded.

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
      SELECT 1
      FROM public.fixtures fixture
      JOIN public.user_role_assignments assignment
        ON assignment.edition_id = fixture.edition_id
       AND assignment.user_id = (SELECT auth.uid())
       AND assignment.role = 'tournament_admin'::public.app_role
      WHERE fixture.id = requested_fixture_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.fixtures fixture
      JOIN public.match_official_profiles profile
        ON profile.user_id = (SELECT auth.uid())
       AND profile.is_active = true
      WHERE fixture.id = requested_fixture_id
        AND fixture.is_published = true
        AND fixture.match_status NOT IN ('cancelled', 'postponed')
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.submit_match_result(
  requested_fixture_id uuid,
  requested_home_score integer,
  requested_away_score integer,
  requested_statistics jsonb DEFAULT '{}'::jsonb
)
RETURNS public.match_results
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  result_row public.match_results;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'authentication_required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.match_official_profiles profile
    WHERE profile.user_id = (SELECT auth.uid()) AND profile.is_active = true
  ) THEN
    RAISE EXCEPTION 'active_match_official_required' USING ERRCODE = '42501';
  END IF;
  IF NOT public.can_access_fixture(requested_fixture_id) THEN
    RAISE EXCEPTION 'fixture_not_reportable' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.fixtures WHERE id = requested_fixture_id AND kickoff_at IS NOT NULL AND kickoff_at > now()) THEN
    RAISE EXCEPTION 'fixture_not_yet_played' USING ERRCODE = '22023';
  END IF;
  IF requested_home_score IS NULL OR requested_away_score IS NULL
     OR requested_home_score < 0 OR requested_away_score < 0 THEN
    RAISE EXCEPTION 'scores_must_be_non_negative' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.match_results (
    fixture_id, home_score, away_score, is_published, approved_at,
    submitted_by, submitted_at, reviewed_by, reviewed_at, review_notes,
    match_statistics, result_status
  ) VALUES (
    requested_fixture_id, requested_home_score, requested_away_score, false, NULL,
    (SELECT auth.uid()), now(), NULL, NULL, NULL,
    COALESCE(requested_statistics, '{}'::jsonb), 'submitted'
  )
  ON CONFLICT (fixture_id) DO UPDATE SET
    home_score = EXCLUDED.home_score,
    away_score = EXCLUDED.away_score,
    is_published = false,
    approved_at = NULL,
    submitted_by = EXCLUDED.submitted_by,
    submitted_at = EXCLUDED.submitted_at,
    reviewed_by = NULL,
    reviewed_at = NULL,
    review_notes = NULL,
    match_statistics = EXCLUDED.match_statistics,
    result_status = 'submitted'
  RETURNING * INTO result_row;
  UPDATE public.fixtures SET match_status = 'completed' WHERE id = requested_fixture_id;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'match_result_submitted', 'match_results', requested_fixture_id,
          jsonb_build_object('home_score', requested_home_score, 'away_score', requested_away_score));
  RETURN result_row;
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
SET search_path = public, pg_temp
AS $$
DECLARE
  actor_id uuid := (SELECT auth.uid());
  fixture_row public.fixtures%ROWTYPE;
  case_row public.match_report_cases%ROWTYPE;
  event_item jsonb;
  event_count integer := 0;
  new_status text;
BEGIN
  IF actor_id IS NULL THEN RAISE EXCEPTION 'authentication_required' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.match_official_profiles WHERE user_id = actor_id AND is_active = true) THEN
    RAISE EXCEPTION 'active_match_official_required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO fixture_row FROM public.fixtures WHERE id = requested_fixture_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fixture_not_found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.can_access_fixture(requested_fixture_id) THEN RAISE EXCEPTION 'not_authorized_for_fixture' USING ERRCODE = '42501'; END IF;
  IF fixture_row.kickoff_at IS NOT NULL AND fixture_row.kickoff_at > now() THEN RAISE EXCEPTION 'fixture_not_yet_played' USING ERRCODE = '22023'; END IF;
  IF fixture_row.match_status IN ('cancelled', 'postponed') THEN RAISE EXCEPTION 'fixture_not_reportable' USING ERRCODE = '22023'; END IF;
  IF requested_is_final IS NULL THEN RAISE EXCEPTION 'final_flag_required' USING ERRCODE = '22023'; END IF;
  IF requested_events IS NULL OR jsonb_typeof(requested_events) <> 'array' OR jsonb_array_length(requested_events) > 50 THEN
    RAISE EXCEPTION 'invalid_event_batch' USING ERRCODE = '22023';
  END IF;
  IF requested_home_score IS NOT NULL OR requested_away_score IS NOT NULL THEN
    IF requested_home_score IS NULL OR requested_away_score IS NULL OR requested_home_score < 0 OR requested_away_score < 0 THEN
      RAISE EXCEPTION 'valid_score_pair_required' USING ERRCODE = '22023';
    END IF;
    new_status := CASE WHEN requested_is_final THEN 'submitted' ELSE 'live' END;
    INSERT INTO public.match_results (fixture_id, home_score, away_score, is_published, approved_at, submitted_by, submitted_at, match_statistics, result_status)
    VALUES (requested_fixture_id, requested_home_score, requested_away_score, false, NULL, actor_id, now(), '{}'::jsonb, 'submitted')
    ON CONFLICT (fixture_id) DO UPDATE SET home_score = EXCLUDED.home_score, away_score = EXCLUDED.away_score,
      is_published = false, approved_at = NULL, submitted_by = actor_id, submitted_at = now(),
      reviewed_by = NULL, reviewed_at = NULL, review_notes = NULL, result_status = 'submitted';
    INSERT INTO public.match_report_cases (fixture_id, report_status, submitted_by, submitted_at, revision, updated_at)
    VALUES (requested_fixture_id, new_status, actor_id, now(), 1, now())
    ON CONFLICT (fixture_id) DO UPDATE SET report_status = EXCLUDED.report_status, submitted_by = actor_id,
      submitted_at = now(), reviewed_by = NULL, reviewed_at = NULL, review_notes = NULL,
      revision = public.match_report_cases.revision + 1, updated_at = now();
    UPDATE public.fixtures SET match_status = CASE WHEN requested_is_final THEN 'completed' ELSE 'live' END WHERE id = requested_fixture_id;
  ELSIF jsonb_array_length(requested_events) = 0 THEN
    RAISE EXCEPTION 'score_or_event_required' USING ERRCODE = '22023';
  END IF;
  FOR event_item IN SELECT value FROM jsonb_array_elements(requested_events) AS elements(value) LOOP
    IF jsonb_typeof(event_item) <> 'object'
       OR coalesce(event_item ->> 'event_type', '') NOT IN ('goal','own_goal','yellow_card','red_card','substitution','incident','halftime','fulltime')
       OR coalesce(event_item ->> 'team_side', 'neutral') NOT IN ('home','away','neutral')
       OR (nullif(event_item ->> 'minute', '') IS NOT NULL AND (event_item ->> 'minute') !~ '^[0-9]{1,3}$')
       OR (nullif(event_item ->> 'minute', '') IS NOT NULL AND (event_item ->> 'minute')::integer NOT BETWEEN 0 AND 150)
       OR length(coalesce(event_item ->> 'details', '')) > 500 THEN
      RAISE EXCEPTION 'invalid_match_event' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.match_events (fixture_id, event_type, minute, team_side, details, recorded_by)
    VALUES (requested_fixture_id, event_item ->> 'event_type', nullif(event_item ->> 'minute', '')::smallint,
      coalesce(event_item ->> 'team_side', 'neutral'), nullif(btrim(coalesce(event_item ->> 'details', '')), ''), actor_id);
    event_count := event_count + 1;
  END LOOP;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES (actor_id, CASE WHEN requested_is_final THEN 'match_report_submitted' ELSE 'match_report_live_update' END,
    'match_results', requested_fixture_id, jsonb_build_object('is_final', requested_is_final, 'events_added', event_count));
  RETURN jsonb_build_object('fixture_id', requested_fixture_id, 'report_status', CASE WHEN requested_is_final THEN 'submitted' ELSE 'live' END, 'events_added', event_count);
END;
$$;

-- Make generated schedules available to the public/academy policies immediately;
-- edition/category publication guards still apply to anonymous readers.
CREATE OR REPLACE FUNCTION public.generate_round_robin_fixtures(
  requested_category_id uuid,
  requested_start_at timestamptz,
  requested_interval_minutes integer DEFAULT 120,
  requested_duration_minutes integer DEFAULT 90,
  requested_venue text DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE
  category_row public.tournament_categories%ROWTYPE;
  team_ids uuid[];
  home_id uuid; away_id uuid; kickoff timestamptz := requested_start_at;
  conflict_reason text; created_count integer := 0; i integer; j integer;
BEGIN
  SELECT * INTO category_row FROM public.tournament_categories WHERE id = requested_category_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'competition_not_found' USING ERRCODE = 'P0002'; END IF;
  IF NOT (public.is_system_admin() OR public.has_tournament_role('tournament_admin'::public.app_role, category_row.edition_id, NULL, NULL)) THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_start_at IS NULL OR requested_interval_minutes < requested_duration_minutes OR requested_duration_minutes < 1 THEN RAISE EXCEPTION 'invalid_schedule_window' USING ERRCODE = '22023'; END IF;
  SELECT array_agg(team_id ORDER BY team_id) INTO team_ids FROM public.team_category_entries WHERE category_id = requested_category_id AND edition_id = category_row.edition_id AND status = 'approved';
  IF coalesce(array_length(team_ids, 1), 0) < 2 THEN RAISE EXCEPTION 'at_least_two_approved_teams_required' USING ERRCODE = '22023'; END IF;
  FOR i IN 1..array_length(team_ids, 1)-1 LOOP FOR j IN i+1..array_length(team_ids, 1) LOOP
    home_id := team_ids[i]; away_id := team_ids[j];
    IF EXISTS (SELECT 1 FROM public.fixtures fixture WHERE fixture.category_id = requested_category_id AND fixture.match_status NOT IN ('cancelled','postponed') AND ((fixture.home_team_id = home_id AND fixture.away_team_id = away_id) OR (fixture.home_team_id = away_id AND fixture.away_team_id = home_id))) THEN RAISE EXCEPTION 'duplicate_team_pairing' USING ERRCODE = '23505'; END IF;
    conflict_reason := public.check_fixture_schedule_conflict(requested_category_id, home_id, away_id, kickoff, requested_venue, requested_duration_minutes);
    IF conflict_reason IS NOT NULL THEN RAISE EXCEPTION 'schedule_conflict: %', conflict_reason USING ERRCODE = '23P01'; END IF;
    INSERT INTO public.fixtures (edition_id, category_id, home_academy_id, away_academy_id, home_team_id, away_team_id, kickoff_at, scheduled_end_at, venue, match_status, is_published, published_at, scheduling_notes)
    SELECT category_row.edition_id, requested_category_id, home.academy_id, away.academy_id, home.id, away.id, kickoff, kickoff + interval '1 minute' * requested_duration_minutes, requested_venue, 'scheduled', true, now(), 'Generated by approved round-robin scheduling.'
    FROM public.teams home JOIN public.teams away ON away.id = away_id WHERE home.id = home_id;
    created_count := created_count + 1; kickoff := kickoff + interval '1 minute' * requested_interval_minutes;
  END LOOP; END LOOP;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata) VALUES ((SELECT auth.uid()), 'round_robin_fixtures_generated', 'tournament_categories', requested_category_id, jsonb_build_object('fixture_count', created_count));
  RETURN created_count;
END;
$$;

DROP POLICY IF EXISTS announcements_admin_read ON public.announcements;
CREATE POLICY announcements_admin_read ON public.announcements FOR SELECT TO authenticated
USING (public.is_system_admin() OR (edition_id IS NOT NULL AND public.has_tournament_role('tournament_admin'::public.app_role, edition_id, NULL, NULL)));

CREATE OR REPLACE FUNCTION public.create_announcement(
  requested_edition_id uuid,
  requested_slug text,
  requested_title text,
  requested_body text
)
RETURNS public.announcements
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE announcement_row public.announcements;
BEGIN
  IF NOT public.is_system_admin() THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_edition_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.tournament_editions WHERE id = requested_edition_id) THEN RAISE EXCEPTION 'edition_not_found' USING ERRCODE = 'P0002'; END IF;
  IF requested_slug IS NULL OR requested_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' OR length(requested_slug) > 120
     OR length(btrim(coalesce(requested_title, ''))) NOT BETWEEN 3 AND 180
     OR length(btrim(coalesce(requested_body, ''))) NOT BETWEEN 3 AND 10000 THEN
    RAISE EXCEPTION 'valid_announcement_fields_required' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.announcements (edition_id, slug, title, body, status) VALUES (requested_edition_id, lower(btrim(requested_slug)), btrim(requested_title), btrim(requested_body), 'draft') RETURNING * INTO announcement_row;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata) VALUES ((SELECT auth.uid()), 'announcement_created', 'announcements', announcement_row.id, jsonb_build_object('slug', announcement_row.slug));
  RETURN announcement_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_announcement_publication(requested_announcement_id uuid, requested_action text)
RETURNS public.announcements
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp
AS $$
DECLARE announcement_row public.announcements;
BEGIN
  IF NOT public.is_system_admin() THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_action NOT IN ('publish','unpublish','archive') THEN RAISE EXCEPTION 'invalid_publication_action' USING ERRCODE = '22023'; END IF;
  UPDATE public.announcements SET status = CASE requested_action WHEN 'publish' THEN 'published' WHEN 'archive' THEN 'archived' ELSE 'draft' END,
    published_at = CASE WHEN requested_action = 'publish' THEN coalesce(published_at, now()) ELSE NULL END
  WHERE id = requested_announcement_id RETURNING * INTO announcement_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'announcement_not_found' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata) VALUES ((SELECT auth.uid()), 'announcement_' || requested_action, 'announcements', requested_announcement_id, jsonb_build_object('action', requested_action));
  RETURN announcement_row;
END;
$$;

REVOKE ALL ON FUNCTION public.can_access_fixture(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_match_result(uuid, integer, integer, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_match_report(uuid, integer, integer, boolean, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.generate_round_robin_fixtures(uuid, timestamptz, integer, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_announcement(uuid, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_announcement_publication(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_fixture(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_match_result(uuid, integer, integer, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_match_report(uuid, integer, integer, boolean, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_round_robin_fixtures(uuid, timestamptz, integer, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_announcement(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_announcement_publication(uuid, text) TO authenticated;
