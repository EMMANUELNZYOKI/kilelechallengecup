-- Match Official result workflow: officials submit assigned match data, administrators approve it.

ALTER TABLE public.match_results
  ADD COLUMN IF NOT EXISTS submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS review_notes text,
  ADD COLUMN IF NOT EXISTS match_statistics jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS result_status text NOT NULL DEFAULT 'approved';

ALTER TABLE public.match_results
  DROP CONSTRAINT IF EXISTS match_results_result_status_check;
ALTER TABLE public.match_results
  ADD CONSTRAINT match_results_result_status_check
  CHECK (result_status IN ('submitted', 'approved', 'rejected'));

-- Existing published results are treated as approved for backwards compatibility.
UPDATE public.match_results
SET result_status = 'approved', reviewed_at = COALESCE(reviewed_at, approved_at)
WHERE result_status IS NULL OR is_published = true;

CREATE INDEX IF NOT EXISTS match_results_status_idx
  ON public.match_results (result_status, submitted_at DESC);

CREATE OR REPLACE FUNCTION public.list_match_officials()
RETURNS TABLE (
  official_user_id uuid,
  email text,
  display_name text,
  assignment_count bigint,
  last_assigned_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.id, u.email, profile.display_name,
         count(assignment.id)::bigint,
         max(assignment.created_at)
  FROM auth.users u
  JOIN public.user_role_assignments role_assignment
    ON role_assignment.user_id = u.id
   AND role_assignment.role = 'match_official'::public.app_role
  LEFT JOIN public.user_profiles profile ON profile.user_id = u.id
  LEFT JOIN public.match_official_assignments assignment ON assignment.official_user_id = u.id
  WHERE public.is_system_admin()
  GROUP BY u.id, u.email, profile.display_name
  ORDER BY max(assignment.created_at) DESC NULLS LAST, u.email;
$$;

CREATE OR REPLACE FUNCTION public.submit_match_result(
  requested_fixture_id uuid,
  requested_home_score integer,
  requested_away_score integer,
  requested_statistics jsonb DEFAULT '{}'::jsonb
)
RETURNS public.match_results
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  result_row public.match_results;
BEGIN
  IF requested_home_score < 0 OR requested_away_score < 0 THEN
    RAISE EXCEPTION 'scores_must_be_non_negative' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.match_official_assignments assignment
    WHERE assignment.fixture_id = requested_fixture_id
      AND assignment.official_user_id = (SELECT auth.uid())
  ) THEN
    RAISE EXCEPTION 'not_assigned_to_fixture' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.match_results (
    fixture_id, home_score, away_score, is_published, approved_at,
    submitted_by, submitted_at, reviewed_by, reviewed_at, review_notes,
    match_statistics, result_status
  ) VALUES (
    requested_fixture_id, requested_home_score, requested_away_score, false, NULL,
    (SELECT auth.uid()), now(), NULL, NULL, NULL,
    COALESCE(requested_statistics, '{}'::jsonb), 'submitted'
  )
  ON CONFLICT (fixture_id) DO UPDATE SET
    home_score = EXCLUDED.home_score,
    away_score = EXCLUDED.away_score,
    is_published = false,
    approved_at = NULL,
    submitted_by = EXCLUDED.submitted_by,
    submitted_at = EXCLUDED.submitted_at,
    reviewed_by = NULL,
    reviewed_at = NULL,
    review_notes = NULL,
    match_statistics = EXCLUDED.match_statistics,
    result_status = 'submitted'
  RETURNING * INTO result_row;

  UPDATE public.fixtures SET match_status = 'completed' WHERE id = requested_fixture_id;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'match_result_submitted', 'match_results', requested_fixture_id,
          jsonb_build_object('home_score', requested_home_score, 'away_score', requested_away_score));
  RETURN result_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_match_result(
  requested_fixture_id uuid,
  requested_status text,
  requested_message text DEFAULT NULL
)
RETURNS public.match_results
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  result_row public.match_results;
BEGIN
  IF NOT public.is_system_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF requested_status NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'invalid_result_status' USING ERRCODE = '22023';
  END IF;
  UPDATE public.match_results
  SET result_status = requested_status,
      is_published = requested_status = 'approved',
      approved_at = CASE WHEN requested_status = 'approved' THEN now() ELSE NULL END,
      reviewed_by = (SELECT auth.uid()),
      reviewed_at = now(),
      review_notes = NULLIF(left(btrim(coalesce(requested_message, '')), 2000), '')
  WHERE fixture_id = requested_fixture_id
  RETURNING * INTO result_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'result_not_found' USING ERRCODE = 'P0002'; END IF;

  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'match_result_reviewed', 'match_results', requested_fixture_id,
          jsonb_build_object('status', requested_status));
  RETURN result_row;
END;
$$;

-- Super admins may read official directory data through the RPC, while officials
-- retain their existing self-only profile policy.
REVOKE ALL ON FUNCTION public.list_match_officials() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_match_result(uuid, integer, integer, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_match_result(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_match_officials() TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_match_result(uuid, integer, integer, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_match_result(uuid, text, text) TO authenticated;

-- Officials can submit only through the RPC; result table writes remain blocked.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.match_results FROM anon, authenticated;
