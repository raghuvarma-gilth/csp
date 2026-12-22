-- Idempotent privilege enforcement for admin helper and verification views/functions.

REVOKE ALL ON FUNCTION public.create_admin_user(TEXT) FROM PUBLIC, anon, authenticated;

ALTER VIEW public.role_requests_with_users SET (security_invoker = true);
REVOKE ALL ON public.role_requests_with_users FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.has_pending_request(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_user_roles(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.list_admins() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.has_pending_request(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_roles(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_admins() TO authenticated;
