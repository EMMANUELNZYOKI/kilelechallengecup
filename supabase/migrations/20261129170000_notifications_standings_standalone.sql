-- Standalone compatibility objects for deployments where the full tournament migration chain
-- has not yet been applied. The real standings view can replace this empty compatibility view.
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'system',
  title text NOT NULL,
  body text NOT NULL,
  resource_table text,
  resource_id uuid,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_recipient_created_idx
  ON public.notifications (recipient_user_id, created_at DESC);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE (read_at) ON public.notifications TO authenticated;
DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own ON public.notifications FOR SELECT TO authenticated
  USING (recipient_user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS notifications_mark_own_read ON public.notifications;
CREATE POLICY notifications_mark_own_read ON public.notifications FOR UPDATE TO authenticated
  USING (recipient_user_id = (SELECT auth.uid()))
  WITH CHECK (recipient_user_id = (SELECT auth.uid()));

DO $$
BEGIN
  IF to_regclass('public.public_tournament_standings') IS NULL THEN
    EXECUTE $view$
      CREATE VIEW public.public_tournament_standings AS
      SELECT
        NULL::uuid AS edition_id,
        NULL::text AS edition_name,
        NULL::text AS season_label,
        NULL::uuid AS category_id,
        NULL::text AS category_name,
        NULL::text AS age_band,
        NULL::uuid AS academy_id,
        NULL::text AS academy_name,
        0::integer AS played,
        0::integer AS wins,
        0::integer AS draws,
        0::integer AS losses,
        0::integer AS goals_for,
        0::integer AS goals_against,
        0::integer AS goal_difference,
        0::integer AS points
      WHERE false
    $view$;
  END IF;
  IF to_regclass('public."publicTournamentStandings"') IS NULL
     AND to_regclass('public.public_tournament_standings') IS NOT NULL THEN
    EXECUTE 'CREATE VIEW public."publicTournamentStandings" AS SELECT * FROM public.public_tournament_standings';
  END IF;
END $$;
GRANT SELECT ON public.public_tournament_standings TO anon, authenticated;
GRANT SELECT ON public."publicTournamentStandings" TO anon, authenticated;
