-- Fail closed when policy callers omit the resource scope.
-- Match officials remain blocked until match-level assignment records are added.
CREATE OR REPLACE FUNCTION public.has_tournament_role(
  requested_role public.app_role,
  requested_edition_id uuid DEFAULT NULL,
  requested_academy_id uuid DEFAULT NULL,
  requested_team_id uuid DEFAULT NULL
) RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1
      FROM public.user_role_assignments assignment
      WHERE assignment.user_id = auth.uid()
        AND assignment.role = 'super_admin'
    )
    OR CASE requested_role
      WHEN 'super_admin' THEN false
      WHEN 'tournament_admin' THEN
        requested_edition_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.user_role_assignments assignment
          WHERE assignment.user_id = auth.uid()
            AND assignment.role = 'tournament_admin'
            AND assignment.edition_id = requested_edition_id
        )
      WHEN 'academy_admin' THEN
        requested_academy_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.user_role_assignments assignment
          WHERE assignment.user_id = auth.uid()
            AND assignment.role = 'academy_admin'
            AND assignment.academy_id = requested_academy_id
        )
      WHEN 'coach_manager' THEN
        requested_team_id IS NOT NULL AND EXISTS (
          SELECT 1 FROM public.user_role_assignments assignment
          WHERE assignment.user_id = auth.uid()
            AND assignment.role = 'coach_manager'
            AND assignment.team_id = requested_team_id
        )
      WHEN 'match_official' THEN false
    END
  );
$$;

REVOKE ALL ON FUNCTION public.has_tournament_role(public.app_role, uuid, uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_tournament_role(public.app_role, uuid, uuid, uuid) TO authenticated;
