-- Secure player roster records and competition-level age eligibility.
-- No player, roster, document, or account data is created by this migration.

DO $$ BEGIN
  CREATE TYPE public.player_verification_status AS ENUM ('pending', 'verified', 'rejected', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id uuid NOT NULL REFERENCES public.teams(id) ON DELETE RESTRICT,
  given_name text NOT NULL,
  family_name text NOT NULL,
  date_of_birth date NOT NULL,
  verification_status public.player_verification_status NOT NULL DEFAULT 'pending',
  verified_at timestamptz,
  verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT players_name_check CHECK (length(btrim(given_name)) > 0 AND length(btrim(family_name)) > 0),
  CONSTRAINT players_birth_date_check CHECK (date_of_birth <= current_date)
);

CREATE INDEX IF NOT EXISTS players_team_status_idx ON public.players (team_id, verification_status);
CREATE INDEX IF NOT EXISTS players_birth_date_idx ON public.players (date_of_birth);

ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE public.players FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.validate_player_competition_eligibility(
  requested_player_id uuid,
  requested_category_id uuid
)
RETURNS TABLE(is_eligible boolean, reason text, cutoff_date date, calculated_age integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  player_row public.players%ROWTYPE;
  category_row public.tournament_categories%ROWTYPE;
  edition_start date;
  effective_cutoff date;
  age_at_cutoff integer;
BEGIN
  SELECT * INTO player_row FROM public.players WHERE id = requested_player_id;
  IF NOT FOUND THEN RETURN QUERY SELECT false, 'player_not_found'::text, NULL::date, NULL::integer; RETURN; END IF;
  SELECT * INTO category_row FROM public.tournament_categories WHERE id = requested_category_id;
  IF NOT FOUND THEN RETURN QUERY SELECT false, 'competition_not_found'::text, NULL::date, NULL::integer; RETURN; END IF;
  IF NOT (
    public.can_manage_academy((SELECT academy_id FROM public.teams WHERE id = player_row.team_id))
    OR public.can_manage_competition(category_row.id)
  ) THEN
    RETURN QUERY SELECT false, 'not_authorized_for_player_team'::text, NULL::date, NULL::integer; RETURN;
  END IF;
  IF player_row.verification_status <> 'verified' THEN
    RETURN QUERY SELECT false, 'player_not_verified'::text, NULL::date, NULL::integer; RETURN;
  END IF;
  SELECT start_date INTO edition_start FROM public.tournament_editions WHERE id = category_row.edition_id;
  effective_cutoff := COALESCE(category_row.eligibility_cutoff, edition_start);
  IF effective_cutoff IS NULL OR category_row.min_age_years IS NULL OR category_row.max_age_years IS NULL THEN
    RETURN QUERY SELECT false, 'competition_age_rules_incomplete'::text, effective_cutoff, NULL::integer; RETURN;
  END IF;
  age_at_cutoff := extract(year FROM age(effective_cutoff, player_row.date_of_birth))::integer;
  IF age_at_cutoff < category_row.min_age_years OR age_at_cutoff > category_row.max_age_years THEN
    RETURN QUERY SELECT false, 'player_age_outside_competition_range'::text, effective_cutoff, age_at_cutoff; RETURN;
  END IF;
  RETURN QUERY SELECT true, 'eligible'::text, effective_cutoff, age_at_cutoff;
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_team_competition_registration(
  requested_entry_id uuid
)
RETURNS public.team_category_entries
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  entry_row public.team_category_entries%ROWTYPE;
  player_row record;
  checked_count integer := 0;
  invalid_reason text;
  updated_entry public.team_category_entries;
BEGIN
  SELECT * INTO entry_row FROM public.team_category_entries WHERE id = requested_entry_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'registration_not_found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.can_manage_competition(entry_row.category_id) THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;

  FOR player_row IN SELECT id FROM public.players WHERE team_id = entry_row.team_id LOOP
    checked_count := checked_count + 1;
    SELECT result.reason INTO invalid_reason
    FROM public.validate_player_competition_eligibility(player_row.id, entry_row.category_id) result
    WHERE NOT result.is_eligible
    LIMIT 1;
    IF invalid_reason IS NOT NULL THEN
      UPDATE public.team_category_entries SET status = 'requires_correction', eligibility_checked_at = now(), eligibility_notes = invalid_reason, reviewed_at = now(), reviewed_by = auth.uid() WHERE id = requested_entry_id RETURNING * INTO updated_entry;
      RETURN updated_entry;
    END IF;
  END LOOP;
  IF checked_count = 0 THEN
    UPDATE public.team_category_entries SET status = 'requires_correction', eligibility_checked_at = now(), eligibility_notes = 'roster_required', reviewed_at = now(), reviewed_by = auth.uid() WHERE id = requested_entry_id RETURNING * INTO updated_entry;
    RETURN updated_entry;
  END IF;
  UPDATE public.team_category_entries SET status = 'approved', eligibility_checked_at = now(), eligibility_notes = 'All verified roster players passed the configured competition age range.', reviewed_at = now(), reviewed_by = auth.uid() WHERE id = requested_entry_id RETURNING * INTO updated_entry;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES (auth.uid(), 'team_competition_registration_approved', 'team_category_entries', requested_entry_id, jsonb_build_object('checked_players', checked_count));
  RETURN updated_entry;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_player_competition_eligibility(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.approve_team_competition_registration(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_player_competition_eligibility(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_team_competition_registration(uuid) TO authenticated;
