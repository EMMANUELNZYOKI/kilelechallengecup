-- Academy portal document intake and schema compatibility.
-- Birth certificates remain private; only authorized academy users and administrators can access them.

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
DROP POLICY IF EXISTS notifications_select_own_or_admin ON public.notifications;
CREATE POLICY notifications_select_own_or_admin ON public.notifications
  FOR SELECT TO authenticated
  USING (recipient_user_id = (SELECT auth.uid()) OR public.is_system_admin());
DROP POLICY IF EXISTS notifications_mark_own_read ON public.notifications;
CREATE POLICY notifications_mark_own_read ON public.notifications
  FOR UPDATE TO authenticated
  USING (recipient_user_id = (SELECT auth.uid()))
  WITH CHECK (recipient_user_id = (SELECT auth.uid()));

-- A document row is created only after the private object has been uploaded.
GRANT INSERT ON public.player_documents TO authenticated;
DROP POLICY IF EXISTS player_documents_insert_scoped ON public.player_documents;
CREATE POLICY player_documents_insert_scoped ON public.player_documents
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1
    FROM public.players player
    JOIN public.teams team ON team.id = player.team_id
    WHERE player.id = player_documents.player_id
      AND public.can_manage_academy(team.academy_id)
  ));

-- Storage paths are academy_id/player_id/filename. No public access is granted.
DROP POLICY IF EXISTS player_documents_storage_insert ON storage.objects;
CREATE POLICY player_documents_storage_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'player-verification-documents'
    AND public.can_manage_academy(NULLIF(split_part(name, '/', 1), '')::uuid)
  );
DROP POLICY IF EXISTS player_documents_storage_select ON storage.objects;
CREATE POLICY player_documents_storage_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'player-verification-documents'
    AND EXISTS (
      SELECT 1
      FROM public.player_documents document
      JOIN public.players player ON player.id = document.player_id
      JOIN public.teams team ON team.id = player.team_id
      WHERE document.storage_path = storage.objects.name
        AND public.can_manage_academy(team.academy_id)
    )
  );

-- Keep clients that used the old camel-case view name from failing schema-cache reads.
DO $$
BEGIN
  IF to_regclass('public.public_tournament_standings') IS NOT NULL
     AND to_regclass('public."publicTournamentStandings"') IS NULL THEN
    EXECUTE 'CREATE VIEW public."publicTournamentStandings" AS SELECT * FROM public.public_tournament_standings';
    EXECUTE 'GRANT SELECT ON public."publicTournamentStandings" TO anon, authenticated';
  END IF;
END $$;
