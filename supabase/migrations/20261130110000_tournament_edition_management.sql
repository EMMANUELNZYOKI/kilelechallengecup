-- Secure tournament edition management for the integrated administration portal.
-- Editions remain private drafts until a Super Administrator publishes them.

GRANT SELECT ON public.tournament_editions TO authenticated;

DROP POLICY IF EXISTS tournament_editions_admin_read ON public.tournament_editions;
CREATE POLICY tournament_editions_admin_read ON public.tournament_editions
  FOR SELECT TO authenticated
  USING (public.is_system_admin());

CREATE OR REPLACE FUNCTION public.create_tournament_edition(
  requested_slug text,
  requested_name text,
  requested_season_label text DEFAULT NULL,
  requested_summary text DEFAULT NULL,
  requested_start_date date DEFAULT NULL,
  requested_end_date date DEFAULT NULL,
  requested_primary_venue text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE edition_id uuid;
BEGIN
  IF NOT public.is_system_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF requested_name IS NULL OR length(btrim(requested_name)) < 2
     OR requested_slug IS NULL
     OR requested_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
     OR (requested_start_date IS NOT NULL AND requested_end_date IS NOT NULL AND requested_start_date > requested_end_date) THEN
    RAISE EXCEPTION 'valid_edition_details_required' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.tournament_editions (
    slug, name, season_label, summary, start_date, end_date, primary_venue, status
  ) VALUES (
    lower(btrim(requested_slug)), btrim(requested_name),
    NULLIF(btrim(coalesce(requested_season_label, '')), ''),
    NULLIF(btrim(coalesce(requested_summary, '')), ''),
    requested_start_date, requested_end_date,
    NULLIF(btrim(coalesce(requested_primary_venue, '')), ''), 'draft'
  )
  RETURNING id INTO edition_id;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'tournament_edition_created', 'tournament_editions', edition_id,
          jsonb_build_object('name', requested_name, 'slug', requested_slug));
  RETURN edition_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_tournament_edition_publication(
  requested_edition_id uuid,
  requested_action text
)
RETURNS public.tournament_editions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE updated_edition public.tournament_editions;
BEGIN
  IF NOT public.is_system_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF requested_action NOT IN ('publish', 'unpublish', 'archive') THEN
    RAISE EXCEPTION 'invalid_edition_publication_action' USING ERRCODE = '22023';
  END IF;
  UPDATE public.tournament_editions
  SET status = CASE requested_action WHEN 'publish' THEN 'published' WHEN 'archive' THEN 'archived' ELSE 'draft' END,
      published_at = CASE WHEN requested_action = 'publish' THEN coalesce(published_at, now()) ELSE NULL END
  WHERE id = requested_edition_id
  RETURNING * INTO updated_edition;
  IF updated_edition.id IS NULL THEN
    RAISE EXCEPTION 'edition_not_found' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'tournament_edition_' || requested_action, 'tournament_editions', requested_edition_id,
          jsonb_build_object('action', requested_action));
  RETURN updated_edition;
END;
$$;

REVOKE ALL ON FUNCTION public.create_tournament_edition(text, text, text, text, date, date, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_tournament_edition(text, text, text, text, date, date, text) TO authenticated;
REVOKE ALL ON FUNCTION public.set_tournament_edition_publication(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_tournament_edition_publication(uuid, text) TO authenticated;
