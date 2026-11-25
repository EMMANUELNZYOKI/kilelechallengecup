-- Tighten public visibility invariants after the initial public-content foundation.

ALTER TABLE public.announcements
  DROP CONSTRAINT IF EXISTS announcements_edition_id_fkey;
ALTER TABLE public.announcements
  ADD CONSTRAINT announcements_edition_id_fkey
  FOREIGN KEY (edition_id) REFERENCES public.tournament_editions(id) ON DELETE RESTRICT;

DROP POLICY IF EXISTS match_results_public_read ON public.match_results;
CREATE POLICY match_results_public_read ON public.match_results
  FOR SELECT TO anon, authenticated
  USING (
    is_published = true
    AND approved_at IS NOT NULL
    AND approved_at <= now()
    AND EXISTS (
      SELECT 1 FROM public.fixtures fixture
      WHERE fixture.id = match_results.fixture_id
        AND fixture.match_status = 'completed'
    )
  );

-- Preserve Supabase's optional postgres-owned DDL trigger, but hide its helper from API roles.
DO $guard$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    EXECUTE 'REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated';
  END IF;
END
$guard$;
