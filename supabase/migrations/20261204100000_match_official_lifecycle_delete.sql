-- Match Official lifecycle deletion: remove portal access and operational assignments
-- while retaining submitted reports and audit history.

CREATE OR REPLACE FUNCTION public.delete_match_official_profile(requested_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  target_profile public.match_official_profiles%ROWTYPE;
  removed_assignments integer;
BEGIN
  IF NOT public.is_system_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF requested_user_id IS NULL THEN
    RAISE EXCEPTION 'official_user_required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO target_profile
  FROM public.match_official_profiles
  WHERE user_id = requested_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'official_not_found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(requested_user_id::text, 0));

  DELETE FROM public.match_official_assignments
  WHERE official_user_id = requested_user_id;
  GET DIAGNOSTICS removed_assignments = ROW_COUNT;

  DELETE FROM public.user_role_assignments
  WHERE user_id = requested_user_id
    AND role = 'match_official'::public.app_role;

  DELETE FROM public.match_official_profiles
  WHERE user_id = requested_user_id;

  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES (
    (SELECT auth.uid()),
    'match_official_deleted',
    'match_official_profiles',
    requested_user_id,
    jsonb_build_object(
      'email', target_profile.email,
      'full_name', target_profile.full_name,
      'removed_assignments', removed_assignments
    )
  );

  RETURN jsonb_build_object(
    'user_id', requested_user_id,
    'removed_assignments', removed_assignments
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_match_official_profile(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_match_official_profile(uuid) TO authenticated;
