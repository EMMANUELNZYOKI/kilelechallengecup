-- Category registration is an operational academy action, not a Super Admin approval queue.
-- Player documents and player-category registrations remain subject to Super Admin review.

UPDATE public.team_category_entries
SET status = 'approved',
    reviewed_by = NULL,
    reviewed_at = NULL,
    review_notes = NULL,
    updated_at = now()
WHERE status = 'pending_review';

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
  SELECT * INTO category_row
  FROM public.tournament_categories
  WHERE id = requested_category_id
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'competition_not_found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO team_row
  FROM public.teams
  WHERE id = requested_team_id
  FOR SHARE;
  IF NOT FOUND OR NOT team_row.is_active THEN
    RAISE EXCEPTION 'team_not_found_or_inactive' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.can_manage_academy(team_row.academy_id) THEN
    RAISE EXCEPTION 'not_authorized_for_team' USING ERRCODE = '42501';
  END IF;
  IF category_row.competition_status NOT IN ('draft', 'active') THEN
    RAISE EXCEPTION 'competition_not_open' USING ERRCODE = '22023';
  END IF;
  IF category_row.registration_opens_at IS NOT NULL AND now() < category_row.registration_opens_at THEN
    RAISE EXCEPTION 'registration_not_open' USING ERRCODE = '22023';
  END IF;
  IF category_row.registration_closes_at IS NOT NULL AND now() > category_row.registration_closes_at THEN
    RAISE EXCEPTION 'registration_closed' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.team_category_entries
    WHERE team_id = requested_team_id
      AND edition_id = category_row.edition_id
      AND category_id = requested_category_id
  ) THEN
    RAISE EXCEPTION 'team_already_registered' USING ERRCODE = '23505';
  END IF;

  SELECT count(*) INTO active_entries
  FROM public.team_category_entries
  WHERE category_id = requested_category_id
    AND status IN ('draft', 'pending_review', 'approved');
  IF category_row.team_capacity IS NOT NULL AND active_entries >= category_row.team_capacity THEN
    RAISE EXCEPTION 'competition_capacity_reached' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.team_category_entries (
    team_id, edition_id, category_id, status, submitted_at,
    eligibility_checked_at, eligibility_notes
  )
  VALUES (
    requested_team_id,
    category_row.edition_id,
    requested_category_id,
    'approved',
    now(),
    now(),
    'Category registered by an authorized academy. Player eligibility remains subject to Super Admin roster verification.'
  )
  RETURNING id INTO entry_id;

  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES (
    (SELECT auth.uid()),
    'team_competition_registration_approved',
    'team_category_entries',
    entry_id,
    jsonb_build_object('team_id', requested_team_id, 'category_id', requested_category_id)
  );
  RETURN entry_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_academy_category(
  requested_academy_id uuid,
  requested_category_id uuid,
  requested_coach_name text DEFAULT NULL,
  requested_coach_email text DEFAULT NULL,
  requested_coach_phone text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  category_row public.tournament_categories%ROWTYPE;
  category_team_id uuid;
  entry_id uuid;
  coach_name text := NULLIF(btrim(coalesce(requested_coach_name, '')), '');
  coach_email text := NULLIF(lower(btrim(coalesce(requested_coach_email, ''))), '');
  coach_phone text := NULLIF(btrim(coalesce(requested_coach_phone, '')), '');
BEGIN
  IF NOT public.can_manage_academy(requested_academy_id) THEN
    RAISE EXCEPTION 'not_authorized_for_academy' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO category_row
  FROM public.tournament_categories
  WHERE id = requested_category_id
    AND is_published = true
  FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'published_competition_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF category_row.competition_status NOT IN ('draft', 'active') THEN
    RAISE EXCEPTION 'competition_not_open' USING ERRCODE = '22023';
  END IF;
  IF category_row.registration_opens_at IS NOT NULL AND now() < category_row.registration_opens_at THEN
    RAISE EXCEPTION 'registration_not_open' USING ERRCODE = '22023';
  END IF;
  IF category_row.registration_closes_at IS NOT NULL AND now() > category_row.registration_closes_at THEN
    RAISE EXCEPTION 'registration_closed' USING ERRCODE = '22023';
  END IF;
  IF coach_name IS NOT NULL AND length(coach_name) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'invalid_coach_name' USING ERRCODE = '22023';
  END IF;
  IF coach_email IS NOT NULL AND coach_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN
    RAISE EXCEPTION 'invalid_coach_email' USING ERRCODE = '22023';
  END IF;
  IF coach_phone IS NOT NULL AND length(coach_phone) NOT BETWEEN 7 AND 40 THEN
    RAISE EXCEPTION 'invalid_coach_phone' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.teams team
    JOIN public.team_category_entries entry ON entry.team_id = team.id
    WHERE team.academy_id = requested_academy_id
      AND entry.edition_id = category_row.edition_id
      AND entry.category_id = requested_category_id
  ) THEN
    RAISE EXCEPTION 'category_already_registered' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.teams (academy_id, name, manager_name, manager_email, manager_phone)
  VALUES (requested_academy_id, category_row.name, coach_name, coach_email, coach_phone)
  RETURNING id INTO category_team_id;

  INSERT INTO public.team_category_entries (
    team_id, edition_id, category_id, status, submitted_at,
    eligibility_checked_at, eligibility_notes
  )
  VALUES (
    category_team_id,
    category_row.edition_id,
    requested_category_id,
    'approved',
    now(),
    now(),
    'Category created by the academy. Player documents require Super Admin verification.'
  )
  RETURNING id INTO entry_id;

  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES (
    (SELECT auth.uid()),
    'academy_category_registered',
    'team_category_entries',
    entry_id,
    jsonb_build_object(
      'academy_id', requested_academy_id,
      'category_id', requested_category_id,
      'category_team_id', category_team_id,
      'coach_name', coach_name
    )
  );
  RETURN entry_id;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'category_already_registered' USING ERRCODE = '23505';
END;
$$;

REVOKE ALL ON FUNCTION public.register_team_for_competition(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_team_for_competition(uuid, uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.create_academy_category(uuid, uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_academy_category(uuid, uuid, text, text, text) TO authenticated;
