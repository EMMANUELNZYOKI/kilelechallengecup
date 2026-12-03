-- Category creation is immediately active. Super Admin review is reserved for players/documents.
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
  SELECT * INTO category_row FROM public.tournament_categories
  WHERE id = requested_category_id AND is_published = true FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'published_competition_not_found' USING ERRCODE = 'P0002'; END IF;
  IF category_row.competition_status NOT IN ('draft', 'active') THEN RAISE EXCEPTION 'competition_not_open' USING ERRCODE = '22023'; END IF;
  IF category_row.registration_opens_at IS NOT NULL AND now() < category_row.registration_opens_at THEN RAISE EXCEPTION 'registration_not_open' USING ERRCODE = '22023'; END IF;
  IF category_row.registration_closes_at IS NOT NULL AND now() > category_row.registration_closes_at THEN RAISE EXCEPTION 'registration_closed' USING ERRCODE = '22023'; END IF;
  IF coach_name IS NOT NULL AND length(coach_name) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'invalid_coach_name' USING ERRCODE = '22023'; END IF;
  IF coach_email IS NOT NULL AND coach_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' THEN RAISE EXCEPTION 'invalid_coach_email' USING ERRCODE = '22023'; END IF;
  IF coach_phone IS NOT NULL AND length(coach_phone) NOT BETWEEN 7 AND 40 THEN RAISE EXCEPTION 'invalid_coach_phone' USING ERRCODE = '22023'; END IF;
  IF EXISTS (SELECT 1 FROM public.teams team JOIN public.team_category_entries entry ON entry.team_id = team.id WHERE team.academy_id = requested_academy_id AND entry.edition_id = category_row.edition_id AND entry.category_id = requested_category_id) THEN
    RAISE EXCEPTION 'category_already_registered' USING ERRCODE = '23505';
  END IF;
  INSERT INTO public.teams (academy_id, name, manager_name, manager_email, manager_phone)
  VALUES (requested_academy_id, category_row.name, coach_name, coach_email, coach_phone)
  RETURNING id INTO category_team_id;
  INSERT INTO public.team_category_entries (team_id, edition_id, category_id, status, submitted_at, eligibility_checked_at, eligibility_notes)
  VALUES (category_team_id, category_row.edition_id, requested_category_id, 'approved', now(), now(), 'Category created by academy. Player documents require Super Admin verification.')
  RETURNING id INTO entry_id;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES (auth.uid(), 'academy_category_registered', 'team_category_entries', entry_id, jsonb_build_object('academy_id', requested_academy_id, 'category_id', requested_category_id, 'category_team_id', category_team_id, 'coach_name', coach_name));
  RETURN entry_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'category_already_registered' USING ERRCODE = '23505';
END
$$;

ALTER TABLE public.player_documents
  ADD COLUMN IF NOT EXISTS extracted_given_name text,
  ADD COLUMN IF NOT EXISTS extracted_family_name text,
  ADD COLUMN IF NOT EXISTS extraction_confidence numeric(5,4),
  ADD COLUMN IF NOT EXISTS authenticity_status text NOT NULL DEFAULT 'unverified';
DO $$ BEGIN
  ALTER TABLE public.player_documents ADD CONSTRAINT player_documents_authenticity_status_check CHECK (authenticity_status IN ('unverified','candidate_original','suspected_duplicate','unreadable'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.complete_player_document_extraction(
  requested_document_id uuid,
  requested_given_name text,
  requested_family_name text,
  requested_date_of_birth date,
  requested_confidence numeric DEFAULT NULL,
  requested_authenticity_status text DEFAULT 'unverified'
)
RETURNS public.player_documents
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  document_row public.player_documents;
  player_row public.players;
  category_row public.tournament_categories;
  entry_row public.team_category_entries;
  cutoff date;
  age_at_cutoff integer;
  matched_category_count integer := 0;
BEGIN
  IF NOT public.is_system_admin() THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_authenticity_status NOT IN ('unverified','candidate_original','suspected_duplicate','unreadable') THEN RAISE EXCEPTION 'invalid_authenticity_status' USING ERRCODE = '22023'; END IF;
  SELECT * INTO document_row FROM public.player_documents WHERE id = requested_document_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'player_document_not_found' USING ERRCODE = 'P0002'; END IF;
  IF requested_given_name IS NULL OR requested_family_name IS NULL OR requested_date_of_birth IS NULL THEN RAISE EXCEPTION 'document_identity_incomplete' USING ERRCODE = '22023'; END IF;
  UPDATE public.players SET given_name = btrim(requested_given_name), family_name = btrim(requested_family_name), date_of_birth = requested_date_of_birth, updated_at = now() WHERE id = document_row.player_id RETURNING * INTO player_row;
  UPDATE public.player_documents SET extracted_given_name = btrim(requested_given_name), extracted_family_name = btrim(requested_family_name), extracted_date_of_birth = requested_date_of_birth, extraction_confidence = requested_confidence, extraction_status = 'candidate_ready', authenticity_status = requested_authenticity_status WHERE id = requested_document_id RETURNING * INTO document_row;
  FOR entry_row IN SELECT entry.* FROM public.team_category_entries entry WHERE entry.team_id = player_row.team_id AND entry.status = 'approved' LOOP
    SELECT * INTO category_row FROM public.tournament_categories WHERE id = entry_row.category_id;
    cutoff := coalesce(category_row.eligibility_cutoff, (SELECT start_date FROM public.tournament_editions WHERE id = category_row.edition_id));
    age_at_cutoff := extract(year FROM age(cutoff, requested_date_of_birth))::integer;
    IF cutoff IS NOT NULL AND category_row.min_age_years IS NOT NULL AND category_row.max_age_years IS NOT NULL AND age_at_cutoff BETWEEN category_row.min_age_years AND category_row.max_age_years THEN
      INSERT INTO public.player_category_registrations (player_id, category_id, edition_id, status, calculated_age, eligibility_reason)
      VALUES (player_row.id, category_row.id, category_row.edition_id, 'pending', age_at_cutoff, 'Automatically matched from birth-certificate date; awaiting Super Admin document approval.')
      ON CONFLICT (player_id, category_id) DO UPDATE SET calculated_age = excluded.calculated_age, eligibility_reason = excluded.eligibility_reason, updated_at = now();
      matched_category_count := matched_category_count + 1;
    END IF;
  END LOOP;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES (auth.uid(), 'player_document_extracted', 'player_documents', requested_document_id, jsonb_build_object('player_id', player_row.id, 'matched_categories', matched_category_count, 'authenticity_status', requested_authenticity_status));
  RETURN document_row;
END
$$;
REVOKE ALL ON FUNCTION public.complete_player_document_extraction(uuid,text,text,date,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.complete_player_document_extraction(uuid,text,text,date,numeric,text) TO authenticated;
