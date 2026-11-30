-- Restores scheduling conflict RPCs omitted from the condensed live migration.

CREATE OR REPLACE FUNCTION public.check_fixture_schedule_conflict(
  requested_category_id uuid,
  requested_home_team_id uuid,
  requested_away_team_id uuid,
  requested_kickoff_at timestamptz,
  requested_venue text,
  requested_duration_minutes integer DEFAULT 90
)
RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE conflict_reason text;
BEGIN
  IF requested_kickoff_at IS NULL THEN RETURN NULL; END IF;
  IF requested_duration_minutes < 1 THEN RETURN 'duration must be positive'; END IF;
  SELECT 'home team has an overlapping fixture' INTO conflict_reason
  FROM public.fixtures fixture
  WHERE fixture.match_status NOT IN ('cancelled','postponed')
    AND fixture.kickoff_at IS NOT NULL
    AND fixture.home_team_id IS NOT NULL
    AND fixture.home_team_id IN (requested_home_team_id, requested_away_team_id)
    AND tstzrange(fixture.kickoff_at, fixture.kickoff_at + interval '1 minute' * requested_duration_minutes, '[)') && tstzrange(requested_kickoff_at, requested_kickoff_at + interval '1 minute' * requested_duration_minutes, '[)')
  LIMIT 1;
  IF conflict_reason IS NOT NULL THEN RETURN conflict_reason; END IF;
  SELECT 'away team has an overlapping fixture' INTO conflict_reason
  FROM public.fixtures fixture
  WHERE fixture.match_status NOT IN ('cancelled','postponed')
    AND fixture.kickoff_at IS NOT NULL
    AND fixture.away_team_id IS NOT NULL
    AND fixture.away_team_id IN (requested_home_team_id, requested_away_team_id)
    AND tstzrange(fixture.kickoff_at, fixture.kickoff_at + interval '1 minute' * requested_duration_minutes, '[)') && tstzrange(requested_kickoff_at, requested_kickoff_at + interval '1 minute' * requested_duration_minutes, '[)')
  LIMIT 1;
  IF conflict_reason IS NOT NULL THEN RETURN conflict_reason; END IF;
  IF requested_venue IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.fixtures fixture
    WHERE fixture.match_status NOT IN ('cancelled','postponed') AND fixture.venue = requested_venue AND fixture.kickoff_at IS NOT NULL
      AND tstzrange(fixture.kickoff_at, fixture.kickoff_at + interval '1 minute' * requested_duration_minutes, '[)') && tstzrange(requested_kickoff_at, requested_kickoff_at + interval '1 minute' * requested_duration_minutes, '[)')
  ) THEN RETURN 'venue has an overlapping fixture'; END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.preview_round_robin_conflicts(
  requested_category_id uuid,
  requested_start_at timestamptz,
  requested_interval_minutes integer DEFAULT 120,
  requested_duration_minutes integer DEFAULT 90,
  requested_venue text DEFAULT NULL
)
RETURNS TABLE(home_team_id uuid, away_team_id uuid, kickoff_at timestamptz, conflict_reason text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  category_row public.tournament_categories%ROWTYPE;
  team_ids uuid[];
  h uuid;
  a uuid;
  k timestamptz := requested_start_at;
  i integer;
  j integer;
BEGIN
  SELECT * INTO category_row FROM public.tournament_categories WHERE id = requested_category_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'competition_not_found' USING ERRCODE = 'P0002'; END IF;
  IF NOT (public.is_system_admin() OR public.has_tournament_role('tournament_admin'::public.app_role, category_row.edition_id, NULL, NULL)) THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  SELECT array_agg(team_id ORDER BY team_id) INTO team_ids FROM public.team_category_entries WHERE category_id = requested_category_id AND edition_id = category_row.edition_id AND status = 'approved';
  IF coalesce(array_length(team_ids, 1), 0) < 2 THEN RETURN; END IF;
  FOR i IN 1..array_length(team_ids, 1)-1 LOOP
    FOR j IN i+1..array_length(team_ids, 1) LOOP
      h := team_ids[i]; a := team_ids[j]; home_team_id := h; away_team_id := a; kickoff_at := k;
      conflict_reason := public.check_fixture_schedule_conflict(requested_category_id, h, a, k, requested_venue, requested_duration_minutes);
      IF conflict_reason IS NULL AND EXISTS (SELECT 1 FROM public.fixtures fixture WHERE fixture.category_id = requested_category_id AND fixture.match_status NOT IN ('cancelled','postponed') AND ((fixture.home_team_id = h AND fixture.away_team_id = a) OR (fixture.home_team_id = a AND fixture.away_team_id = h))) THEN conflict_reason := 'duplicate team pairing'; END IF;
      RETURN NEXT;
      k := k + interval '1 minute' * requested_interval_minutes;
    END LOOP;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.check_fixture_schedule_conflict(uuid, uuid, uuid, timestamptz, text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.preview_round_robin_conflicts(uuid, timestamptz, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_fixture_schedule_conflict(uuid, uuid, uuid, timestamptz, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.preview_round_robin_conflicts(uuid, timestamptz, integer, integer, text) TO authenticated;
