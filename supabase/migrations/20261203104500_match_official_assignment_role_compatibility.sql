-- Compatibility repair: the portal reads assignment_role from match_official_assignments,
-- but some production databases were created before that column was added.
ALTER TABLE public.match_official_assignments
  ADD COLUMN IF NOT EXISTS assignment_role text NOT NULL DEFAULT 'centre_referee';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.match_official_assignments'::regclass
      AND conname = 'match_official_assignments_role_check'
  ) THEN
    ALTER TABLE public.match_official_assignments
      ADD CONSTRAINT match_official_assignments_role_check
      CHECK (assignment_role IN (
        'centre_referee',
        'assistant_referee',
        'fourth_official',
        'match_commissioner'
      ));
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS match_official_assignments_fixture_role_key
  ON public.match_official_assignments (fixture_id, assignment_role);

CREATE INDEX IF NOT EXISTS match_official_assignments_official_idx
  ON public.match_official_assignments (official_user_id, fixture_id);
