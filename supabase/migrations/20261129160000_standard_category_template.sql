-- Standard Kilele category template. Records remain configurable and unpublished until Super Admin activates and publishes them.
CREATE OR REPLACE FUNCTION public.seed_kilele_standard_categories(requested_edition_id uuid)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  inserted_count integer := 0;
  item record;
BEGIN
  IF NOT public.has_tournament_role('super_admin'::public.app_role, NULL, NULL, NULL) THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.tournament_editions WHERE id = requested_edition_id) THEN
    RAISE EXCEPTION 'edition_not_found' USING ERRCODE = 'P0002';
  END IF;
  FOR item IN
    SELECT * FROM (VALUES
      ('u5', 'U5 — Under 5', 'Under 5', NULL::text, 0, 4),
      ('u7', 'U7 — Under 7', 'Under 7', NULL::text, 0, 6),
      ('u9', 'U9 — Under 9', 'Under 9', NULL::text, 0, 8),
      ('u11', 'U11 — Under 11', 'Under 11', NULL::text, 0, 10),
      ('u13-boys', 'U13 Boys', 'Under 13', 'Boys', 0, 12),
      ('u13-girls', 'U13 Girls', 'Under 13', 'Girls', 0, 12),
      ('u15-boys', 'U15 Boys', 'Under 15', 'Boys', 0, 14),
      ('u15-girls', 'U15 Girls', 'Under 15', 'Girls', 0, 14),
      ('u18-boys', 'U18 Boys', 'Under 18', 'Boys', 0, 17),
      ('u18-girls', 'U18 Girls', 'Under 18', 'Girls', 0, 17)
    ) AS categories(slug, name, age_band, gender_division, min_age, max_age)
  LOOP
    INSERT INTO public.tournament_categories (edition_id, slug, name, age_band, gender_division, competition_format, min_age_years, max_age_years, group_count, competition_status, is_published)
    VALUES (requested_edition_id, item.slug, item.name, item.age_band, item.gender_division, 'round_robin', item.min_age, item.max_age, 1, 'draft', false)
    ON CONFLICT (edition_id, slug) DO NOTHING;
    IF FOUND THEN inserted_count := inserted_count + 1; END IF;
  END LOOP;
  RETURN inserted_count;
END;
$$;
REVOKE ALL ON FUNCTION public.seed_kilele_standard_categories(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_kilele_standard_categories(uuid) TO authenticated;
