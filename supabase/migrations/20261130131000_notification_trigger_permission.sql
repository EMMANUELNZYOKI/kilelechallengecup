-- The application notification helper is invoked by a database trigger, not by clients.
REVOKE EXECUTE ON FUNCTION public.notify_super_admins_of_application() FROM PUBLIC, anon, authenticated;
