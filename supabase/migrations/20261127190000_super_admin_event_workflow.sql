-- Event-backed Super Admin workflow additions.
-- Additive only: keeps public publishing separate from operational approval.

ALTER TABLE public.academies
  ADD COLUMN IF NOT EXISTS approval_status text NOT NULL DEFAULT 'pending'
    CHECK (approval_status IN ('pending', 'approved', 'rejected'));

CREATE INDEX IF NOT EXISTS academies_approval_status_idx
  ON public.academies (approval_status, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS academy_applications_active_duplicate_idx
  ON public.academy_applications (applicant_user_id, lower(btrim(organization_name)))
  WHERE status IN ('pending', 'under_review', 'more_information_required', 'approved');

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'academy_applications'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.academy_applications;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL,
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
CREATE POLICY notifications_select_own_or_admin ON public.notifications
  FOR SELECT TO authenticated
  USING (recipient_user_id = (SELECT auth.uid()) OR public.is_system_admin());
CREATE POLICY notifications_mark_own_read ON public.notifications
  FOR UPDATE TO authenticated
  USING (recipient_user_id = (SELECT auth.uid()))
  WITH CHECK (recipient_user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.notify_super_admins_of_application()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.notifications (recipient_user_id, kind, title, body, resource_table, resource_id)
  SELECT assignment.user_id, 'academy_application_submitted', 'New academy application',
         NEW.organization_name || ' submitted an academy application for review.',
         'academy_applications', NEW.id
  FROM public.user_role_assignments assignment
  WHERE assignment.role = 'super_admin'::public.app_role;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS academy_application_submitted_notification ON public.academy_applications;
CREATE TRIGGER academy_application_submitted_notification
  AFTER INSERT ON public.academy_applications
  FOR EACH ROW EXECUTE FUNCTION public.notify_super_admins_of_application();

CREATE OR REPLACE FUNCTION public.can_manage_academy(requested_academy_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT requested_academy_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.academies academy
    WHERE academy.id = requested_academy_id
      AND academy.approval_status = 'approved'
      AND (
        public.is_system_admin()
        OR EXISTS (
          SELECT 1 FROM public.user_role_assignments assignment
          WHERE assignment.user_id = (SELECT auth.uid())
            AND assignment.role = 'academy_admin'::public.app_role
            AND assignment.academy_id = requested_academy_id
        )
        OR EXISTS (
          SELECT 1 FROM public.academy_memberships membership
          WHERE membership.user_id = (SELECT auth.uid())
            AND membership.academy_id = requested_academy_id
            AND membership.status = 'active'::public.membership_status
            AND membership.role IN ('owner'::public.academy_membership_role, 'academy_admin'::public.academy_membership_role)
        )
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.review_academy_application(
  requested_application_id uuid,
  requested_status public.academy_application_status,
  requested_message text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  application_row public.academy_applications%ROWTYPE;
  academy_id uuid;
  academy_slug text;
  clean_message text := NULLIF(left(btrim(coalesce(requested_message, '')), 2000), '');
BEGIN
  IF NOT public.is_system_admin() THEN RAISE EXCEPTION 'not_authorized' USING ERRCODE = '42501'; END IF;
  IF requested_status NOT IN ('under_review'::public.academy_application_status, 'approved'::public.academy_application_status,
                              'rejected'::public.academy_application_status, 'more_information_required'::public.academy_application_status)
    THEN RAISE EXCEPTION 'invalid_application_status' USING ERRCODE = '22023'; END IF;
  IF requested_status IN ('rejected'::public.academy_application_status, 'more_information_required'::public.academy_application_status)
     AND clean_message IS NULL THEN RAISE EXCEPTION 'review_reason_required' USING ERRCODE = '22023'; END IF;
  SELECT * INTO application_row FROM public.academy_applications WHERE id = requested_application_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'application_not_found' USING ERRCODE = 'P0002'; END IF;
  IF application_row.status = 'approved'::public.academy_application_status THEN
    RAISE EXCEPTION 'application_already_approved' USING ERRCODE = '23505';
  END IF;

  IF requested_status = 'approved'::public.academy_application_status THEN
    academy_slug := trim(both '-' from regexp_replace(lower(application_row.organization_name), '[^a-z0-9]+', '-', 'g'));
    IF academy_slug = '' THEN academy_slug := 'academy'; END IF;
    academy_slug := left(academy_slug, 80) || '-' || lower(substr(replace(application_row.id::text, '-', ''), 1, 8));
    INSERT INTO public.academies (slug, name, county, town, organization_type, approval_status, public_status)
    VALUES (academy_slug, application_row.organization_name, application_row.county, application_row.town,
            application_row.organization_type, 'approved', 'pending')
    RETURNING id INTO academy_id;
    INSERT INTO public.academy_memberships (academy_id, user_id, role, status, invited_by)
    VALUES (academy_id, application_row.applicant_user_id, 'owner', 'active', (SELECT auth.uid()));
    INSERT INTO public.user_role_assignments (user_id, role, academy_id, assigned_by)
    VALUES (application_row.applicant_user_id, 'academy_admin', academy_id, (SELECT auth.uid()));
  END IF;

  UPDATE public.academy_applications
  SET status = requested_status, review_notes = clean_message, reviewed_by = (SELECT auth.uid()), reviewed_at = now(), updated_at = now()
  WHERE id = requested_application_id;

  INSERT INTO public.notifications (recipient_user_id, kind, title, body, resource_table, resource_id)
  VALUES (application_row.applicant_user_id, 'academy_application_reviewed',
          CASE requested_status WHEN 'approved' THEN 'Academy application approved'
               WHEN 'rejected' THEN 'Academy application rejected'
               WHEN 'more_information_required' THEN 'More information requested'
               ELSE 'Academy application under review' END,
          coalesce(clean_message, 'Your academy application status has been updated.'), 'academy_applications', requested_application_id);
  INSERT INTO public.audit_events (actor_user_id, action, resource_table, resource_id, metadata)
  VALUES ((SELECT auth.uid()), 'academy_application_reviewed', 'academy_applications', requested_application_id,
          jsonb_build_object('status', requested_status::text, 'academy_id', academy_id, 'reason', clean_message));
  RETURN jsonb_build_object('application_id', requested_application_id, 'status', requested_status, 'academy_id', academy_id);
END;
$$;

GRANT SELECT ON public.notifications TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_academy(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_academy_application(uuid, public.academy_application_status, text) TO authenticated;
