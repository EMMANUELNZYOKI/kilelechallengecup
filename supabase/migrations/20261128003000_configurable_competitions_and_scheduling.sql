-- Configurable independent competitions and conflict-safe scheduling.
-- Extends tournament_categories as the existing competition record; no duplicate hierarchy.

ALTER TABLE public.tournament_categories
  ADD COLUMN IF NOT EXISTS competition_status text NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS min_age_years integer,
  ADD COLUMN IF NOT EXISTS max_age_years integer,
  ADD COLUMN IF NOT EXISTS team_capacity integer,
  ADD COLUMN IF NOT EXISTS registration_opens_at timestamptz,
  ADD COLUMN IF NOT EXISTS registration_closes_at timestamptz,
  ADD COLUMN IF NOT EXISTS points_for_win integer NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS points_for_draw integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS points_for_loss integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS group_count integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS tie_breakers jsonb NOT NULL DEFAULT '["points","goal_difference","goals_for"]'::jsonb,
  ADD COLUMN IF NOT EXISTS public_summary text;

ALTER TABLE public.tournament_categories
  DROP CONSTRAINT IF EXISTS tournament_categories_competition_status_check,
  DROP CONSTRAINT IF EXISTS tournament_categories_age_range_check,
  DROP CONSTRAINT IF EXISTS tournament_categories_points_check,
  DROP CONSTRAINT IF EXISTS tournament_categories_group_count_check,
  DROP CONSTRAINT IF EXISTS tournament_categories_capacity_check;
ALTER TABLE public.tournament_categories
  ADD CONSTRAINT tournament_categories_competition_status_check CHECK (competition_status IN ('draft','active','suspended','archived')),
  ADD CONSTRAINT tournament_categories_age_range_check CHECK (min_age_years IS NULL OR max_age_years IS NULL OR min_age_years <= max_age_years),
  ADD CONSTRAINT tournament_categories_points_check CHECK (points_for_win >= 0 AND points_for_draw >= 0 AND points_for_loss >= 0),
  ADD CONSTRAINT tournament_categories_group_count_check CHECK (group_count > 0),
  ADD CONSTRAINT tournament_categories_capacity_check CHECK (team_capacity IS NULL OR team_capacity > 0);

CREATE INDEX IF NOT EXISTS tournament_categories_status_idx
  ON public.tournament_categories (edition_id, competition_status, is_published);

CREATE TABLE IF NOT EXISTS public.competition_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.tournament_categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  is_locked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competition_groups_category_name_key UNIQUE (category_id, name),
  CONSTRAINT competition_groups_category_order_key UNIQUE (category_id, sort_order)
);

CREATE TABLE IF NOT EXISTS public.competition_group_teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.competition_groups(id) ON DELETE CASCADE,
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  entry_id uuid NOT NULL REFERENCES public.team_category_entries(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competition_group_teams_group_team_key UNIQUE (group_id, team_id),
  CONSTRAINT competition_group_teams_entry_key UNIQUE (entry_id)
);

CREATE TABLE IF NOT EXISTS public.competition_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.tournament_categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  round_type text NOT NULL DEFAULT 'league' CHECK (round_type IN ('league','group_stage','quarter_final','semi_final','third_place','final','custom')),
  sequence_no integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','completed','archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT competition_rounds_category_sequence_key UNIQUE (category_id, sequence_no)
);

CREATE INDEX IF NOT EXISTS competition_groups_category_idx ON public.competition_groups (category_id, sort_order);
CREATE INDEX IF NOT EXISTS competition_group_teams_team_idx ON public.competition_group_teams (team_id);
CREATE INDEX IF NOT EXISTS competition_rounds_category_idx ON public.competition_rounds (category_id, sequence_no);

ALTER TABLE public.team_category_entries
  ADD COLUMN IF NOT EXISTS eligibility_checked_at timestamptz,
  ADD COLUMN IF NOT EXISTS eligibility_notes text;

ALTER TABLE public.fixtures
  ADD COLUMN IF NOT EXISTS home_team_id uuid REFERENCES public.teams(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS away_team_id uuid REFERENCES public.teams(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS group_id uuid REFERENCES public.competition_groups(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS round_id uuid REFERENCES public.competition_rounds(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS scheduling_notes text;

ALTER TABLE public.fixtures
  DROP CONSTRAINT IF EXISTS fixtures_team_pair_check;
ALTER TABLE public.fixtures
  ADD CONSTRAINT fixtures_team_pair_check CHECK (
    home_team_id IS NULL OR away_team_id IS NULL OR home_team_id <> away_team_id
  );

CREATE INDEX IF NOT EXISTS fixtures_team_schedule_idx ON public.fixtures (home_team_id, kickoff_at);
CREATE INDEX IF NOT EXISTS fixtures_away_team_schedule_idx ON public.fixtures (away_team_id, kickoff_at);
CREATE INDEX IF NOT EXISTS fixtures_category_schedule_idx ON public.fixtures (category_id, kickoff_at);

ALTER TABLE public.competition_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competition_group_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competition_rounds ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.competition_groups, public.competition_group_teams, public.competition_rounds TO authenticated;

CREATE OR REPLACE FUNCTION public.can_manage_competition(requested_category_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  SELECT requested_category_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.tournament_categories category
    WHERE category.id = requested_category_id
      AND (public.is_system_admin() OR public.has_tournament_role('tournament_admin'::public.app_role, category.edition_id, NULL, NULL))
  );
$$;

DROP POLICY IF EXISTS competition_groups_public_read ON public.competition_groups;
CREATE POLICY competition_groups_public_read ON public.competition_groups FOR SELECT
USING (EXISTS (SELECT 1 FROM public.tournament_categories category WHERE category.id = category_id AND category.is_published));
DROP POLICY IF EXISTS competition_groups_admin_read ON public.competition_groups;
CREATE POLICY competition_groups_admin_read ON public.competition_groups FOR SELECT TO authenticated
USING (public.can_manage_competition(category_id));
DROP POLICY IF EXISTS competition_group_teams_public_read ON public.competition_group_teams;
CREATE POLICY competition_group_teams_public_read ON public.competition_group_teams FOR SELECT
USING (EXISTS (SELECT 1 FROM public.competition_groups grp JOIN public.tournament_categories category ON category.id = grp.category_id WHERE grp.id = group_id AND category.is_published));
DROP POLICY IF EXISTS competition_group_teams_admin_read ON public.competition_group_teams;
CREATE POLICY competition_group_teams_admin_read ON public.competition_group_teams FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.competition_groups grp WHERE grp.id = group_id AND public.can_manage_competition(grp.category_id)));
DROP POLICY IF EXISTS competition_rounds_public_read ON public.competition_rounds;
CREATE POLICY competition_rounds_public_read ON public.competition_rounds FOR SELECT
USING (EXISTS (SELECT 1 FROM public.tournament_categories category WHERE category.id = category_id AND category.is_published));
DROP POLICY IF EXISTS competition_rounds_admin_read ON public.competition_rounds;
CREATE POLICY competition_rounds_admin_read ON public.competition_rounds FOR SELECT TO authenticated
USING (public.can_manage_competition(category_id));

CREATE OR REPLACE FUNCTION public.register_team_for_competition(
  requested_team_id uuid,
  requested_category_id uuid
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  category_row public.tournament_categories%ROWTYPE;
  team_row public.teams%ROWTYPE;
  entry_id uuid;
  active_entries integer;
BEGIN
  SELECT * INTO category_row FROM public.tournament_categories WHERE id = requested_category_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'competition_not_found' USING ERRCODE = 'P0002'; END IF;
  SELECT * INTO team_row FROM public.teams WHERE id = requested_team_id FOR SHARE;
  IF NOT FOUND OR NOT team_row.is_active THEN RAISE EXCEPTION 'team_not_found_or_inactive' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.can_manage_academy(team_row.academy_id) THEN RAISE EXCEPTION 'not_authorized_for_team' USING ERRCODE = '42501'; END IF;
  IF category_row.competition_status NOT IN ('draft','active') THEN RAISE EXCEPTION 'competition_not_open' USING ERRCODE = '22023'; END IF;
  IF category_row.registration_opens_at IS NOT NULL AND now() < category_row.registration_opens_at THEN RAISE EXCEPTION 'registration_not_open' USING ERRCODE = '22023'; END IF;
  IF category_row.registration_closes_at IS NOT NULL AND now() > category_row.registration_closes_at THEN RAISE EXCEPTION 'registration_closed' USING ERRCODE = '22023'; END IF;
  IF EXISTS (SELECT 1 FROM public.team_category_entries WHERE team_id = requested_team_id AND edition_id = category_row.edition_id AND category_id = requested_category_id) THEN
    RAISE EXCEPTION 'team_already_registered' USING ERRCODE = '23505';
  END IF;
  SELECT count(*) INTO active_entries FROM public.team_category_entries
  WHERE category_id = requested_category_id AND status IN ('draft','pending_review','approved');
  IF category_row.team_capacity IS NOT NULL AND active_entries >= category_row.team_capacity THEN RAISE EXCEPTION 'competition_capacity_reached' USING ERRCODE = '22023'; END IF;

  INSERT INTO public.team_category_entries (team_id, edition_id, category_id, status, submitted_at, eligibility_checked_at, eligibility_notes)
  VALUES (requested_team_id, category_row.edition_id, requested_category_id, 'pending_review', now(), now(), 'Academy and competition scope checks passed; player eligibility remains subject to roster verification.')
  RETURNING id INTO entry_id;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'team_competition_registration_submitted', 'team_category_entries', entry_id,
          jsonb_build_object('team_id', requested_team_id, 'category_id', requested_category_id));
  RETURN entry_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_competition(
  requested_edition_id uuid,
  requested_slug text,
  requested_name text,
  requested_age_band text DEFAULT NULL,
  requested_gender_division text DEFAULT NULL,
  requested_format text DEFAULT 'round_robin',
  requested_min_age integer DEFAULT NULL,
  requested_max_age integer DEFAULT NULL,
  requested_team_capacity integer DEFAULT NULL,
  requested_group_count integer DEFAULT 1
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE category_id uuid;
BEGIN
  IF NOT public.has_tournament_role('super_admin'::public.app_role, NULL, NULL, NULL) THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_name IS NULL OR length(btrim(requested_name)) < 2 OR requested_slug IS NULL OR requested_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' THEN RAISE EXCEPTION 'valid_competition_name_and_slug_required' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.tournament_categories (edition_id, slug, name, age_band, gender_division, competition_format, min_age_years, max_age_years, team_capacity, group_count, competition_status)
  VALUES (requested_edition_id, lower(btrim(requested_slug)), btrim(requested_name), NULLIF(btrim(requested_age_band), ''), NULLIF(btrim(requested_gender_division), ''), NULLIF(btrim(requested_format), ''), requested_min_age, requested_max_age, requested_team_capacity, greatest(1, requested_group_count), 'draft')
  RETURNING id INTO category_id;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'competition_created', 'tournament_categories', category_id, jsonb_build_object('name', requested_name, 'edition_id', requested_edition_id));
  RETURN category_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_competition_publication(
  requested_category_id uuid,
  requested_action text
)
RETURNS public.tournament_categories
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE updated_category public.tournament_categories;
BEGIN
  IF NOT public.can_manage_competition(requested_category_id) THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_action NOT IN ('publish','unpublish','archive','activate','suspend') THEN RAISE EXCEPTION 'invalid_publication_action' USING ERRCODE = '22023'; END IF;
  UPDATE public.tournament_categories
  SET is_published = CASE WHEN requested_action = 'publish' THEN true WHEN requested_action IN ('unpublish','archive') THEN false ELSE is_published END,
      published_at = CASE WHEN requested_action = 'publish' THEN coalesce(published_at, now()) WHEN requested_action IN ('unpublish','archive') THEN NULL ELSE published_at END,
      competition_status = CASE requested_action WHEN 'archive' THEN 'archived' WHEN 'activate' THEN 'active' WHEN 'suspend' THEN 'suspended' ELSE competition_status END
  WHERE id = requested_category_id
  RETURNING * INTO updated_category;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'competition_' || requested_action, 'tournament_categories', requested_category_id, jsonb_build_object('action', requested_action));
  RETURN updated_category;
END;
$$;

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

-- Admins can see unpublished competition records and operational scheduling tables;
-- public visitors continue to see only published records through existing policies.
GRANT SELECT ON public.tournament_categories, public.fixtures TO authenticated;
DROP POLICY IF EXISTS tournament_categories_admin_read ON public.tournament_categories;
CREATE POLICY tournament_categories_admin_read ON public.tournament_categories FOR SELECT TO authenticated
USING (public.is_system_admin() OR public.has_tournament_role('tournament_admin'::public.app_role, edition_id, NULL, NULL));
DROP POLICY IF EXISTS fixtures_admin_read ON public.fixtures;
CREATE POLICY fixtures_admin_read ON public.fixtures FOR SELECT TO authenticated
USING (public.is_system_admin() OR public.can_access_fixture(id));

REVOKE ALL ON FUNCTION public.can_manage_competition(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.register_team_for_competition(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_competition(uuid, text, text, text, text, text, integer, integer, integer, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_competition_publication(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.check_fixture_schedule_conflict(uuid, uuid, uuid, timestamptz, text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.preview_round_robin_conflicts(uuid, timestamptz, integer, integer, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.generate_round_robin_fixtures(uuid, timestamptz, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_competition(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_team_for_competition(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_competition(uuid, text, text, text, text, text, integer, integer, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_competition_publication(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_fixture_schedule_conflict(uuid, uuid, uuid, timestamptz, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.preview_round_robin_conflicts(uuid, timestamptz, integer, integer, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.generate_round_robin_fixtures(uuid, timestamptz, integer, integer, text) TO authenticated;
