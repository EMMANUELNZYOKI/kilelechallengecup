-- Repair approved academy applications that predate the lifecycle provisioning RPC.
-- Creates only the missing academy, owner membership, and academy_admin role records.
DO $$
DECLARE
  application_row public.academy_applications%ROWTYPE;
  new_academy_id uuid;
  academy_slug text;
BEGIN
  FOR application_row IN
    SELECT application.*
    FROM public.academy_applications application
    LEFT JOIN public.academies academy ON academy.source_application_id = application.id
    WHERE application.status = 'approved'::public.academy_application_status
      AND academy.id IS NULL
    ORDER BY application.created_at
    LIMIT 100
  LOOP
    academy_slug := trim(both '-' from regexp_replace(lower(application_row.organization_name), '[^a-z0-9]+', '-', 'g'));
    IF academy_slug = '' THEN academy_slug := 'academy'; END IF;
    academy_slug := left(academy_slug, 80) || '-' || lower(substr(replace(application_row.id::text, '-', ''), 1, 8));

    SELECT academy.id INTO new_academy_id
    FROM public.academies academy
    WHERE academy.source_application_id = application_row.id
    LIMIT 1;

    IF new_academy_id IS NULL THEN
      SELECT academy.id INTO new_academy_id
      FROM public.academies academy
      WHERE academy.slug = academy_slug
        AND academy.source_application_id IS NULL
      LIMIT 1;
      IF new_academy_id IS NOT NULL THEN
        UPDATE public.academies
        SET source_application_id = application_row.id,
            approval_status = 'approved',
            is_active = true
        WHERE id = new_academy_id;
      END IF;
    END IF;

    IF new_academy_id IS NULL THEN
      INSERT INTO public.academies (
        source_application_id, slug, name, county, town, organization_type,
        approval_status, is_active, public_status
      )
      VALUES (
        application_row.id, academy_slug, application_row.organization_name,
        application_row.county, application_row.town, application_row.organization_type,
        'approved', true, 'pending'
      )
      RETURNING id INTO new_academy_id;
    END IF;

    IF new_academy_id IS NULL THEN
      SELECT academy.id INTO new_academy_id
      FROM public.academies academy
      WHERE academy.source_application_id = application_row.id
      LIMIT 1;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.academy_memberships membership
      WHERE membership.academy_id = new_academy_id
        AND membership.user_id = application_row.applicant_user_id
      LIMIT 1
    ) THEN
      INSERT INTO public.academy_memberships (academy_id, user_id, role, status, invited_by)
      VALUES (new_academy_id, application_row.applicant_user_id, 'owner', 'active', NULL);
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.user_role_assignments assignment
      WHERE assignment.user_id = application_row.applicant_user_id
        AND assignment.role = 'academy_admin'::public.app_role
        AND assignment.academy_id = new_academy_id
      LIMIT 1
    ) THEN
      INSERT INTO public.user_role_assignments (user_id, role, academy_id, assigned_by)
      VALUES (application_row.applicant_user_id, 'academy_admin', new_academy_id, NULL);
    END IF;
  END LOOP;
END
$$;
