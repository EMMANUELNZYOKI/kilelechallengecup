-- Close two live permission gaps found during the Supabase security review.

GRANT SELECT ON public.audit_events TO authenticated;
DROP POLICY IF EXISTS audit_events_admin_read ON public.audit_events;
CREATE POLICY audit_events_admin_read ON public.audit_events
  FOR SELECT TO authenticated
  USING (public.is_system_admin());

REVOKE ALL ON FUNCTION public.notify_super_admins_of_application() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.notify_super_admins_of_application() FROM authenticated;
