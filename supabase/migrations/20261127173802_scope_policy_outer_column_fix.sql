-- Qualify target-row references in correlated policies so edition reads scope the intended academy/team.
DROP POLICY IF EXISTS academies_select_scoped ON public.academies;
CREATE POLICY academies_select_scoped ON public.academies
  FOR SELECT TO authenticated USING (
    public.can_manage_academy(academies.id)
    OR EXISTS (
      SELECT 1 FROM public.team_category_entries entry
      WHERE public.can_access_academy_in_edition(academies.id, entry.edition_id)
    )
  );

DROP POLICY IF EXISTS teams_select_scoped ON public.teams;
CREATE POLICY teams_select_scoped ON public.teams
  FOR SELECT TO authenticated USING (
    public.can_manage_academy(teams.academy_id) OR public.can_access_team(teams.id)
    OR EXISTS (
      SELECT 1 FROM public.team_category_entries entry
      WHERE entry.team_id = teams.id
        AND public.can_access_team_in_edition(teams.id, entry.edition_id)
    )
  );
