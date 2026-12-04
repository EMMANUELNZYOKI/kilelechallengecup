-- Expose Match Official lifecycle status to the visible Super Admin roster
-- and provide a narrow status-change RPC for activate/deactivate actions.

DROP FUNCTION IF EXISTS public.list_match_officials();

CREATE FUNCTION public.list_match_officials()
RETURNS TABLE (
  official_user_id uuid,
  email text,
  display_name text,
  assignment_count bigint,
  last_assigned_at timestamptz,
  is_active boolean,
  full_name text,
  phone text,
  official_role text,
  license_number text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT u.id,
         u.email,
         profile.display_name,
         count(assignment.id)::bigint,
         max(assignment.created_at),
         official.is_active,
         official.full_name,
         official.phone,
         official.official_role,
         official.license_number
  FROM auth.users u
  JOIN public.user_role_assignments role_assignment
    ON role_assignment.user_id = u.id
   AND role_assignment.role = 'match_official'::public.app_role
  JOIN public.match_official_profiles official
    ON official.user_id = u.id
  LEFT JOIN public.user_profiles profile ON profile.user_id = u.id
  LEFT JOIN public.match_official_assignments assignment ON assignment.official_user_id = u.id
  WHERE public.is_system_admin()
  GROUP BY u.id, u.email, profile.display_name, official.is_active,
           official.full_name, official.phone, official.official_role,
           official.license_number
  ORDER BY max(assignment.created_at) DESC NULLS LAST, u.email;
$$;

REVOKE ALL ON FUNCTION public.list_match_officials() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_match_officials() TO authenticated;

CREATE OR REPLACE FUNCTION public.set_match_official_status(
  requested_user_id uuid,
  requested_is_active boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  prior_profile public.match_official_profiles%ROWTYPE;
  removed_assignments integer := 0;
BEGIN
  IF NOT public.is_system_admin() THEN
    RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501';
  END IF;
  IF requested_user_id IS NULL OR requested_is_active IS NULL THEN
    RAISE EXCEPTION 'official_status_required' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO prior_profile
  FROM public.match_official_profiles
  WHERE user_id = requested_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'official_not_found' USING ERRCODE = 'P0002';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(requested_user_id::text, 0));

  IF prior_profile.is_active AND NOT requested_is_active THEN
    DELETE FROM public.match_official_assignments
    WHERE official_user_id = requested_user_id;
    GET DIAGNOSTICS removed_assignments = ROW_COUNT;
  END IF;

  UPDATE public.match_official_profiles
  SET is_active = requested_is_active,
      updated_at = now()
  WHERE user_id = requested_user_id;

  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES (
    (SELECT auth.uid()),
    CASE WHEN requested_is_active THEN 'match_official_activated' ELSE 'match_official_deactivated' END,
    'match_official_profiles',
    requested_user_id,
    jsonb_build_object('is_active', requested_is_active, 'removed_assignments', removed_assignments)
  );

  RETURN jsonb_build_object('user_id', requested_user_id, 'is_active', requested_is_active, 'removed_assignments', removed_assignments);
END;
$$;

REVOKE ALL ON FUNCTION public.set_match_official_status(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_match_official_status(uuid, boolean) TO authenticated;
