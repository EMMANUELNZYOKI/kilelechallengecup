-- Add the 18+ divisions to published KCP editions when they are not already present.
-- The rows are published because these are part of the official category set.

INSERT INTO public.tournament_categories (
  edition_id,
  slug,
  name,
  age_band,
  gender_division,
  competition_format,
  min_age_years,
  max_age_years,
  group_count,
  competition_status,
  is_published,
  published_at
)
SELECT
  edition.id,
  category.slug,
  category.name,
  category.age_band,
  category.gender_division,
  'round_robin',
  18,
  99,
  1,
  'active',
  true,
  COALESCE(edition.published_at, now())
FROM public.tournament_editions edition
CROSS JOIN (
  VALUES
    ('seniors-boys', '18+ Boys', '18+', 'Boys'),
    ('seniors-girls', '18+ Girls', '18+', 'Girls')
) AS category(slug, name, age_band, gender_division)
WHERE edition.status = 'published'
ON CONFLICT (edition_id, slug) DO UPDATE SET
  name = excluded.name,
  age_band = excluded.age_band,
  gender_division = excluded.gender_division,
  min_age_years = excluded.min_age_years,
  max_age_years = excluded.max_age_years,
  competition_format = excluded.competition_format;
