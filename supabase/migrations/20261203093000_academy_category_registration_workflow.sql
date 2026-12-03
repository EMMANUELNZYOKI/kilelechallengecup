-- Category-first Academy Portal workflow.
-- The underlying teams table remains an implementation detail; the academy UI creates
-- a category entry with coach details and submits it for administrator review.

UPDATE public.academies academy
SET approval_status = 'approved'
FROM public.academy_applications application
WHERE academy.source_application_id = application.id
  AND application.status = 'approved'::public.academy_application_status
  AND academy.approval_status <> 'approved';

CREATE OR REPLACE FUNCTION public.create_academy_category(
  requested_academy_id uuid,
  requested_category_id uuid,
  requested_coach_name text DEFAULT NULL,
  requested_coach_email text DEFAULT NULL,
  requested_coach_phone text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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
    category_team_id, category_row.edition_id, requested_category_id,
    'pending_review', now(), now(),
    'Category registration submitted by the academy; player eligibility remains subject to roster verification.'
  )
  RETURNING id INTO entry_id;

  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES (
    (SELECT auth.uid()),
    'academy_category_registration_submitted',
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
END
$$;

REVOKE ALL ON FUNCTION public.create_academy_category(uuid, uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_academy_category(uuid, uuid, text, text, text) TO authenticated;
