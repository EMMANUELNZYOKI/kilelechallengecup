-- Academy-scoped roster, document metadata and payment summary foundation.
-- Private files remain in Supabase Storage; this migration stores only metadata and references.

CREATE TABLE IF NOT EXISTS public.player_category_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.tournament_categories(id) ON DELETE RESTRICT,
  edition_id uuid NOT NULL REFERENCES public.tournament_editions(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','eligible','ineligible','approved','rejected')),
  calculated_age integer,
  eligibility_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, category_id)
);

CREATE TABLE IF NOT EXISTS public.player_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  document_type text NOT NULL CHECK (document_type IN ('birth_certificate','passport','other_identity')),
  storage_path text NOT NULL,
  extraction_status text NOT NULL DEFAULT 'pending' CHECK (extraction_status IN ('pending','candidate_ready','failed','not_run')),
  extracted_date_of_birth date,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending','verified','rejected','requires_correction')),
  verification_notes text,
  verified_at timestamptz,
  verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.academy_payment_summary (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  academy_id uuid NOT NULL REFERENCES public.academies(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','partially_paid','failed','refunded')),
  amount_due numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount_due >= 0),
  amount_paid numeric(12,2) NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
  currency text NOT NULL DEFAULT 'KES',
  receipt_reference text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (academy_id)
);

CREATE INDEX IF NOT EXISTS player_category_registrations_category_idx ON public.player_category_registrations (category_id, status);
CREATE INDEX IF NOT EXISTS player_documents_player_idx ON public.player_documents (player_id, verification_status);
CREATE INDEX IF NOT EXISTS academy_payment_summary_academy_idx ON public.academy_payment_summary (academy_id, updated_at DESC);

ALTER TABLE public.player_category_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_payment_summary ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.players, public.player_category_registrations, public.player_documents, public.academy_payment_summary TO authenticated;
GRANT INSERT ON public.players TO authenticated;
GRANT INSERT (player_id, category_id, edition_id) ON public.player_category_registrations TO authenticated;

DROP POLICY IF EXISTS players_select_academy_scoped ON public.players;
CREATE POLICY players_select_academy_scoped ON public.players FOR SELECT TO authenticated
USING (public.can_manage_academy((SELECT team.academy_id FROM public.teams team WHERE team.id = players.team_id)));

DROP POLICY IF EXISTS players_insert_academy_scoped ON public.players;
CREATE POLICY players_insert_academy_scoped ON public.players FOR INSERT TO authenticated
WITH CHECK (public.can_manage_academy((SELECT team.academy_id FROM public.teams team WHERE team.id = players.team_id)));

DROP POLICY IF EXISTS player_category_registrations_select_scoped ON public.player_category_registrations;
CREATE POLICY player_category_registrations_select_scoped ON public.player_category_registrations FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.players player JOIN public.teams team ON team.id = player.team_id WHERE player.id = player_id AND public.can_manage_academy(team.academy_id)));

DROP POLICY IF EXISTS player_category_registrations_insert_scoped ON public.player_category_registrations;
CREATE POLICY player_category_registrations_insert_scoped ON public.player_category_registrations FOR INSERT TO authenticated
WITH CHECK (EXISTS (SELECT 1 FROM public.players player JOIN public.teams team ON team.id = player.team_id WHERE player.id = player_id AND public.can_manage_academy(team.academy_id)));

DROP POLICY IF EXISTS player_documents_select_scoped ON public.player_documents;
CREATE POLICY player_documents_select_scoped ON public.player_documents FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.players player JOIN public.teams team ON team.id = player.team_id WHERE player.id = player_documents.player_id AND public.can_manage_academy(team.academy_id)));

DROP POLICY IF EXISTS academy_payment_summary_select_scoped ON public.academy_payment_summary;
CREATE POLICY academy_payment_summary_select_scoped ON public.academy_payment_summary FOR SELECT TO authenticated
USING (public.can_manage_academy(academy_id));

CREATE OR REPLACE FUNCTION public.register_player_for_category(
  requested_team_id uuid,
  requested_category_id uuid,
  requested_given_name text,
  requested_family_name text,
  requested_date_of_birth date
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  player_id uuid;
  category_row public.tournament_categories%ROWTYPE;
BEGIN
  IF NOT public.can_manage_academy((SELECT academy_id FROM public.teams WHERE id = requested_team_id)) THEN
    RAISE EXCEPTION 'not_authorized_for_team' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO category_row FROM public.tournament_categories WHERE id = requested_category_id;
  IF NOT FOUND OR NOT category_row.is_published THEN RAISE EXCEPTION 'competition_not_found' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.players (team_id, given_name, family_name, date_of_birth)
  VALUES (requested_team_id, btrim(requested_given_name), btrim(requested_family_name), requested_date_of_birth)
  RETURNING id INTO player_id;
  INSERT INTO public.player_category_registrations (player_id, category_id, edition_id)
  VALUES (player_id, requested_category_id, category_row.edition_id);
  RETURN player_id;
END;
$$;

REVOKE ALL ON FUNCTION public.register_player_for_category(uuid, uuid, text, text, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_player_for_category(uuid, uuid, text, text, date) TO authenticated;
