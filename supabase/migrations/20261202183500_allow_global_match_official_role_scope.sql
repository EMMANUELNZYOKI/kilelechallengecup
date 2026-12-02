-- Allow active Match Officials to be provisioned globally.
-- Global reporting is authorized by match_official_profiles; edition-scoped
-- assignments remain available for appointment workflows.

ALTER TABLE public.user_role_assignments
  DROP CONSTRAINT IF EXISTS user_role_assignments_scope_check;

ALTER TABLE public.user_role_assignments
  ADD CONSTRAINT user_role_assignments_scope_check CHECK (
    (role = 'super_admin' AND edition_id IS NULL AND academy_id IS NULL AND team_id IS NULL)
    OR (role = 'tournament_admin' AND edition_id IS NOT NULL AND academy_id IS NULL AND team_id IS NULL)
    OR (role = 'academy_admin' AND edition_id IS NULL AND academy_id IS NOT NULL AND team_id IS NULL)
    OR (role = 'coach_manager' AND edition_id IS NULL AND academy_id IS NULL AND team_id IS NOT NULL)
    OR (role = 'match_official' AND academy_id IS NULL AND team_id IS NULL)
  );
