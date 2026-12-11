-- Standardize the public KCP category names and keep gender divisions separate.
-- Eligibility ranges remain unchanged.

UPDATE public.tournament_categories
SET name = 'U6 — Under 6',
    age_band = 'Under 6',
    gender_division = NULL,
    min_age_years = 0,
    max_age_years = 6
WHERE slug = 'u6';

UPDATE public.tournament_categories
SET name = 'U7 — Under 7',
    age_band = 'Under 7',
    gender_division = NULL,
    min_age_years = 7,
    max_age_years = 7
WHERE slug = 'u7';

UPDATE public.tournament_categories
SET name = 'U9 — Under 9',
    age_band = 'Under 9',
    gender_division = NULL,
    min_age_years = 8,
    max_age_years = 9
WHERE slug = 'u9';

UPDATE public.tournament_categories
SET name = 'U11 — Under 11',
    age_band = 'Under 11',
    gender_division = NULL,
    min_age_years = 10,
    max_age_years = 11
WHERE slug = 'u11';

UPDATE public.tournament_categories
SET name = 'U13 Boys',
    age_band = 'Under 13',
    gender_division = 'Boys',
    min_age_years = 12,
    max_age_years = 13
WHERE slug = 'u13-boys';

UPDATE public.tournament_categories
SET name = 'U13 Girls',
    age_band = 'Under 13',
    gender_division = 'Girls',
    min_age_years = 12,
    max_age_years = 13
WHERE slug = 'u13-girls';

UPDATE public.tournament_categories
SET name = 'U15 Boys',
    age_band = 'Under 15',
    gender_division = 'Boys',
    min_age_years = 14,
    max_age_years = 15
WHERE slug = 'u15-boys';

UPDATE public.tournament_categories
SET name = 'U15 Girls',
    age_band = 'Under 15',
    gender_division = 'Girls',
    min_age_years = 14,
    max_age_years = 15
WHERE slug = 'u15-girls';

UPDATE public.tournament_categories
SET name = 'U17 Boys',
    age_band = 'Under 17',
    gender_division = 'Boys',
    min_age_years = 16,
    max_age_years = 17
WHERE slug = 'u17-boys';

UPDATE public.tournament_categories
SET name = 'U17 Girls',
    age_band = 'Under 17',
    gender_division = 'Girls',
    min_age_years = 16,
    max_age_years = 17
WHERE slug = 'u17-girls';

UPDATE public.tournament_categories
SET name = '18+ Boys',
    age_band = '18+',
    gender_division = 'Boys',
    min_age_years = 18,
    max_age_years = 99
WHERE slug = 'seniors-boys';

UPDATE public.tournament_categories
SET name = '18+ Girls',
    age_band = '18+',
    gender_division = 'Girls',
    min_age_years = 18,
    max_age_years = 99
WHERE slug = 'seniors-girls';

-- Keep future uses of the standard-category helper aligned with these labels.
CREATE OR REPLACE FUNCTION public.seed_kilele_standard_categories(requested_edition_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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
      ('u6', 'U6 — Under 6', 'Under 6', NULL::text, 0, 6),
      ('u7', 'U7 — Under 7', 'Under 7', NULL::text, 7, 7),
      ('u9', 'U9 — Under 9', 'Under 9', NULL::text, 8, 9),
      ('u11', 'U11 — Under 11', 'Under 11', NULL::text, 10, 11),
      ('u13-boys', 'U13 Boys', 'Under 13', 'Boys', 12, 13),
      ('u13-girls', 'U13 Girls', 'Under 13', 'Girls', 12, 13),
      ('u15-boys', 'U15 Boys', 'Under 15', 'Boys', 14, 15),
      ('u15-girls', 'U15 Girls', 'Under 15', 'Girls', 14, 15),
      ('u17-boys', 'U17 Boys', 'Under 17', 'Boys', 16, 17),
      ('u17-girls', 'U17 Girls', 'Under 17', 'Girls', 16, 17),
      ('seniors-boys', '18+ Boys', '18+', 'Boys', 18, 99),
      ('seniors-girls', '18+ Girls', '18+', 'Girls', 18, 99)
    ) AS categories(slug, name, age_band, gender_division, min_age, max_age)
  LOOP
    INSERT INTO public.tournament_categories (
      edition_id, slug, name, age_band, gender_division, competition_format,
      min_age_years, max_age_years, group_count, competition_status, is_published
    )
    VALUES (
      requested_edition_id, item.slug, item.name, item.age_band, item.gender_division,
      'round_robin', item.min_age, item.max_age, 1, 'draft', false
    )
    ON CONFLICT (edition_id, slug) DO UPDATE SET
      name = excluded.name,
      age_band = excluded.age_band,
      gender_division = excluded.gender_division,
      min_age_years = excluded.min_age_years,
      max_age_years = excluded.max_age_years;

    IF FOUND THEN
      inserted_count := inserted_count + 1;
    END IF;
  END LOOP;

  RETURN inserted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.seed_kilele_standard_categories(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.seed_kilele_standard_categories(uuid) TO authenticated;
