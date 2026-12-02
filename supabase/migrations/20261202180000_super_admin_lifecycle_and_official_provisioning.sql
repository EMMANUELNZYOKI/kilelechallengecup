-- Super Admin academy lifecycle, official provisioning, and academy squad creation.
-- Additive and idempotent: no user, academy, team, player, fixture, score, or payment records are seeded.

ALTER TABLE public.academies ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.academies ADD COLUMN IF NOT EXISTS source_application_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS academies_source_application_id_key ON public.academies (source_application_id) WHERE source_application_id IS NOT NULL;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.academies'::regclass AND conname = 'academies_source_application_id_fkey') THEN
    ALTER TABLE public.academies ADD CONSTRAINT academies_source_application_id_fkey FOREIGN KEY (source_application_id) REFERENCES public.academy_applications(id) ON DELETE SET NULL;
  END IF;
END $$;

UPDATE public.academies academy
SET source_application_id = candidate.application_id
FROM (
  SELECT DISTINCT ON (membership.academy_id) membership.academy_id, application.id AS application_id
  FROM public.academy_memberships membership
  JOIN public.academy_applications application ON application.applicant_user_id = membership.user_id AND application.status = 'approved'::public.academy_application_status
  WHERE membership.role = 'owner'::public.academy_membership_role
  ORDER BY membership.academy_id, application.created_at DESC
) candidate
WHERE academy.id = candidate.academy_id AND academy.source_application_id IS NULL;

CREATE OR REPLACE FUNCTION public.can_manage_academy(requested_academy_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT requested_academy_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.academies academy
    WHERE academy.id = requested_academy_id AND academy.approval_status = 'approved' AND academy.is_active
      AND (public.is_system_admin()
        OR EXISTS (SELECT 1 FROM public.user_role_assignments assignment WHERE assignment.user_id = (SELECT auth.uid()) AND assignment.role = 'academy_admin'::public.app_role AND assignment.academy_id = requested_academy_id)
        OR EXISTS (SELECT 1 FROM public.academy_memberships membership WHERE membership.user_id = (SELECT auth.uid()) AND membership.academy_id = requested_academy_id AND membership.status = 'active'::public.membership_status AND membership.role IN ('owner'::public.academy_membership_role, 'academy_admin'::public.academy_membership_role)))
  );
$$;
GRANT EXECUTE ON FUNCTION public.can_manage_academy(uuid) TO authenticated;

DROP POLICY IF EXISTS academies_public_read ON public.academies;
CREATE POLICY academies_public_read ON public.academies FOR SELECT TO anon, authenticated USING (is_active AND public_status = 'approved' AND published_at IS NOT NULL AND published_at <= now());

CREATE OR REPLACE FUNCTION public.review_academy_application(requested_application_id uuid, requested_status public.academy_application_status, requested_message text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE application_row public.academy_applications%ROWTYPE; new_academy_id uuid; academy_slug text; clean_message text := NULLIF(left(btrim(coalesce(requested_message, '')), 2000), '');
BEGIN
  IF NOT public.is_system_admin() THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_status NOT IN ('under_review'::public.academy_application_status, 'approved'::public.academy_application_status, 'rejected'::public.academy_application_status, 'more_information_required'::public.academy_application_status) THEN RAISE EXCEPTION 'invalid_application_status' USING ERRCODE = '22023'; END IF;
  IF requested_status IN ('rejected'::public.academy_application_status, 'more_information_required'::public.academy_application_status) AND clean_message IS NULL THEN RAISE EXCEPTION 'review_reason_required' USING ERRCODE = '22023'; END IF;
  SELECT * INTO application_row FROM public.academy_applications WHERE id = requested_application_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'application_not_found' USING ERRCODE = 'P0002'; END IF;
  IF application_row.status = 'approved'::public.academy_application_status THEN RAISE EXCEPTION 'application_already_approved' USING ERRCODE = '23505'; END IF;
  IF requested_status = 'approved'::public.academy_application_status THEN
    academy_slug := trim(both '-' from regexp_replace(lower(application_row.organization_name), '[^a-z0-9]+', '-', 'g')); IF academy_slug = '' THEN academy_slug := 'academy'; END IF;
    academy_slug := left(academy_slug, 80) || '-' || lower(substr(replace(application_row.id::text, '-', ''), 1, 8));
    INSERT INTO public.academies (source_application_id, slug, name, county, town, organization_type, approval_status, is_active, public_status) VALUES (application_row.id, academy_slug, application_row.organization_name, application_row.county, application_row.town, application_row.organization_type, 'approved', true, 'pending') RETURNING id INTO new_academy_id;
    INSERT INTO public.academy_memberships (academy_id, user_id, role, status, invited_by) VALUES (new_academy_id, application_row.applicant_user_id, 'owner', 'active', (SELECT auth.uid()));
    INSERT INTO public.user_role_assignments (user_id, role, academy_id, assigned_by) VALUES (application_row.applicant_user_id, 'academy_admin', new_academy_id, (SELECT auth.uid()));
  END IF;
  UPDATE public.academy_applications SET status = requested_status, review_notes = clean_message, reviewed_by = (SELECT auth.uid()), reviewed_at = now(), updated_at = now() WHERE id = requested_application_id;
  INSERT INTO public.notifications (recipient_user_id, kind, title, body, resource_table, resource_id) VALUES (application_row.applicant_user_id, 'academy_application_reviewed', CASE requested_status WHEN 'approved' THEN 'Academy application approved' WHEN 'rejected' THEN 'Academy application rejected' WHEN 'more_information_required' THEN 'More information requested' ELSE 'Academy application under review' END, coalesce(clean_message, 'Your academy application status has been updated.'), 'academy_applications', requested_application_id);
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata) VALUES ((SELECT auth.uid()), 'academy_application_reviewed', 'academy_applications', requested_application_id, jsonb_build_object('status', requested_status::text, 'academy_id', new_academy_id, 'reason', clean_message));
  RETURN jsonb_build_object('application_id', requested_application_id, 'status', requested_status, 'academy_id', new_academy_id);
END $$;
GRANT EXECUTE ON FUNCTION public.review_academy_application(uuid, public.academy_application_status, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.manage_academy_application(requested_application_id uuid, requested_action text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE application_row public.academy_applications%ROWTYPE; target_academy_id uuid; dependent_count integer;
BEGIN
  IF NOT public.is_system_admin() THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_action NOT IN ('activate', 'deactivate', 'delete') THEN RAISE EXCEPTION 'invalid_academy_action' USING ERRCODE = '22023'; END IF;
  SELECT * INTO application_row FROM public.academy_applications WHERE id = requested_application_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'application_not_found' USING ERRCODE = 'P0002'; END IF;
  SELECT id INTO target_academy_id FROM public.academies WHERE source_application_id = requested_application_id LIMIT 1;
  IF target_academy_id IS NULL THEN SELECT academy_id INTO target_academy_id FROM public.academy_memberships WHERE user_id = application_row.applicant_user_id AND role = 'owner'::public.academy_membership_role ORDER BY created_at DESC LIMIT 1; END IF;
  IF requested_action IN ('activate', 'deactivate') AND target_academy_id IS NULL THEN RAISE EXCEPTION 'academy_record_not_found' USING ERRCODE = 'P0002'; END IF;
  IF requested_action = 'activate' THEN
    UPDATE public.academies SET is_active = true, approval_status = 'approved' WHERE id = target_academy_id;
    UPDATE public.academy_memberships SET status = 'active'::public.membership_status, updated_at = now() WHERE academy_id = target_academy_id AND role IN ('owner'::public.academy_membership_role, 'academy_admin'::public.academy_membership_role);
    INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata) VALUES ((SELECT auth.uid()), 'academy_activated', 'academies', target_academy_id, jsonb_build_object('application_id', requested_application_id));
    RETURN jsonb_build_object('application_id', requested_application_id, 'academy_id', target_academy_id, 'action', requested_action);
  END IF;
  IF requested_action = 'deactivate' THEN
    UPDATE public.academies SET is_active = false WHERE id = target_academy_id;
    UPDATE public.academy_memberships SET status = 'suspended'::public.membership_status, updated_at = now() WHERE academy_id = target_academy_id AND role IN ('owner'::public.academy_membership_role, 'academy_admin'::public.academy_membership_role);
    INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata) VALUES ((SELECT auth.uid()), 'academy_deactivated', 'academies', target_academy_id, jsonb_build_object('application_id', requested_application_id));
    RETURN jsonb_build_object('application_id', requested_application_id, 'academy_id', target_academy_id, 'action', requested_action);
  END IF;
  IF target_academy_id IS NOT NULL THEN
    SELECT count(*) INTO dependent_count FROM public.teams WHERE teams.academy_id = target_academy_id;
    IF dependent_count > 0 OR EXISTS (SELECT 1 FROM public.fixtures WHERE home_academy_id = target_academy_id OR away_academy_id = target_academy_id) THEN RAISE EXCEPTION 'academy_has_operational_records_deactivate_instead' USING ERRCODE = '55000'; END IF;
    DELETE FROM public.user_role_assignments WHERE academy_id = target_academy_id;
    DELETE FROM public.academy_memberships WHERE academy_id = target_academy_id;
    DELETE FROM public.academies WHERE id = target_academy_id;
  END IF;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata) VALUES ((SELECT auth.uid()), 'academy_application_deleted', 'academy_applications', requested_application_id, jsonb_build_object('academy_id', target_academy_id));
  DELETE FROM public.academy_applications WHERE id = requested_application_id;
  RETURN jsonb_build_object('application_id', requested_application_id, 'academy_id', target_academy_id, 'action', requested_action);
END $$;
REVOKE ALL ON FUNCTION public.manage_academy_application(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.manage_academy_application(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.register_match_official(requested_user_id uuid, requested_email text, requested_full_name text, requested_phone text, requested_official_role text, requested_license_number text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE normalized_email text := lower(btrim(coalesce(requested_email, ''))); normalized_name text := btrim(coalesce(requested_full_name, '')); normalized_phone text := nullif(btrim(coalesce(requested_phone, '')), ''); normalized_license text := nullif(btrim(coalesce(requested_license_number, '')), '');
BEGIN
  IF NOT public.is_system_admin() THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_user_id IS NULL OR normalized_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(normalized_email) > 254 THEN RAISE EXCEPTION 'invalid_official_email' USING ERRCODE = '22023'; END IF;
  IF length(normalized_name) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'invalid_official_name' USING ERRCODE = '22023'; END IF;
  IF normalized_phone IS NOT NULL AND length(normalized_phone) NOT BETWEEN 7 AND 40 THEN RAISE EXCEPTION 'invalid_official_phone' USING ERRCODE = '22023'; END IF;
  IF requested_official_role IS NULL OR requested_official_role NOT IN ('centre_referee', 'assistant_referee_1', 'assistant_referee_2', 'fourth_official', 'match_commissioner') THEN RAISE EXCEPTION 'invalid_official_role' USING ERRCODE = '22023'; END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users auth_user WHERE auth_user.id = requested_user_id AND lower(auth_user.email) = normalized_email) THEN RAISE EXCEPTION 'invited_user_not_found' USING ERRCODE = 'P0002'; END IF;
  INSERT INTO public.match_official_profiles (user_id, email, full_name, phone, official_role, license_number, is_active, created_by) VALUES (requested_user_id, normalized_email, normalized_name, normalized_phone, requested_official_role, normalized_license, true, (SELECT auth.uid()));
  INSERT INTO public.user_role_assignments (user_id, role, assigned_by) VALUES (requested_user_id, 'match_official'::public.app_role, (SELECT auth.uid())) ON CONFLICT DO NOTHING;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata) VALUES ((SELECT auth.uid()), 'match_official_registered', 'match_official_profiles', requested_user_id, jsonb_build_object('official_role', requested_official_role));
  RETURN requested_user_id;
END $$;
REVOKE ALL ON FUNCTION public.register_match_official(uuid, text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_match_official(uuid, text, text, text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.create_academy_team(requested_academy_id uuid, requested_name text, requested_manager_name text DEFAULT NULL, requested_manager_email text DEFAULT NULL, requested_manager_phone text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE team_id uuid; clean_name text := btrim(coalesce(requested_name, ''));
BEGIN
  IF NOT public.can_manage_academy(requested_academy_id) THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF length(clean_name) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'invalid_team_name' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.teams (academy_id, name, manager_name, manager_email, manager_phone) VALUES (requested_academy_id, clean_name, NULLIF(btrim(coalesce(requested_manager_name, '')), ''), NULLIF(lower(btrim(coalesce(requested_manager_email, ''))), ''), NULLIF(btrim(coalesce(requested_manager_phone, '')), '')) RETURNING id INTO team_id;
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata) VALUES ((SELECT auth.uid()), 'academy_team_created', 'teams', team_id, jsonb_build_object('academy_id', requested_academy_id));
  RETURN team_id;
EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'team_name_already_exists' USING ERRCODE = '23505';
END $$;
REVOKE ALL ON FUNCTION public.create_academy_team(uuid, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_academy_team(uuid, text, text, text, text) TO authenticated;
