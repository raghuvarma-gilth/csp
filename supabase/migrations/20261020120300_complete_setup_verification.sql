-- ============================================================================
-- Complete Database Setup Verification & Helper Queries
-- ============================================================================
-- 
-- This migration provides helper views and functions to verify the role
-- request system is working correctly.
-- ============================================================================

-- Helper view to see all role requests with user information (DB-admin / service_role only)
CREATE OR REPLACE VIEW public.role_requests_with_users
WITH (security_invoker = true) AS
SELECT 
  rr.id,
  rr.user_id,
  p.display_name,
  au.email,
  rr.requested_role,
  rr.justification,
  rr.institution,
  rr.status,
  rr.reviewed_by,
  reviewer_profile.display_name AS reviewer_name,
  rr.reviewed_at,
  rr.review_note,
  rr.created_at,
  rr.updated_at
FROM public.role_requests rr
LEFT JOIN auth.users au ON rr.user_id = au.id
LEFT JOIN public.profiles p ON rr.user_id = p.user_id
LEFT JOIN public.profiles reviewer_profile ON rr.reviewed_by = reviewer_profile.user_id
ORDER BY rr.created_at DESC;

-- Helper function to check if user has any pending requests
CREATE OR REPLACE FUNCTION public.has_pending_request(_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> _user_id AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Not permitted' USING ERRCODE = '42501';
  END IF;

  RETURN EXISTS (
    SELECT 1 
    FROM public.role_requests
    WHERE user_id = _user_id 
      AND status = 'pending'
  );
END;
$$;

-- Helper function to get user's current roles as an array
CREATE OR REPLACE FUNCTION public.get_user_roles(_user_id UUID)
RETURNS TEXT[]
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> _user_id AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Not permitted' USING ERRCODE = '42501';
  END IF;

  RETURN (
    SELECT ARRAY_AGG(role::TEXT ORDER BY 
      CASE role
        WHEN 'admin' THEN 1
        WHEN 'faculty' THEN 2
        WHEN 'research_expert' THEN 3
        WHEN 'industry_expert' THEN 4
        WHEN 'student' THEN 5
      END
    )
    FROM public.user_roles
    WHERE user_id = _user_id
  );
END;
$$;

-- Helper function to list all admins (admin-only)
CREATE OR REPLACE FUNCTION public.list_admins()
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  display_name TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only administrators can list admin accounts' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT 
    ur.user_id,
    au.email,
    p.display_name,
    ur.created_at
  FROM public.user_roles ur
  LEFT JOIN auth.users au ON ur.user_id = au.id
  LEFT JOIN public.profiles p ON ur.user_id = p.user_id
  WHERE ur.role = 'admin'::public.app_role
  ORDER BY ur.created_at ASC;
END;
$$;

-- Revoke default PUBLIC execution and restrict to authenticated / admin callers
REVOKE ALL ON FUNCTION public.has_pending_request(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_user_roles(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_admins() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_pending_request(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_roles(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_admins() TO authenticated;

-- Restrict direct PostgREST access to the view (CREATE POLICY is invalid on views in PostgreSQL)
REVOKE ALL ON public.role_requests_with_users FROM PUBLIC;
REVOKE ALL ON public.role_requests_with_users FROM anon;
REVOKE ALL ON public.role_requests_with_users FROM authenticated;

-- Add helpful comments
COMMENT ON VIEW public.role_requests_with_users IS 
  'Admin view showing all role requests with user details (database-owner / service_role only)';

COMMENT ON FUNCTION public.list_admins() IS 
  'List all users with admin role (admin-only)';

COMMENT ON FUNCTION public.has_pending_request(UUID) IS 
  'Check if a user has a pending role request';

COMMENT ON FUNCTION public.get_user_roles(UUID) IS 
  'Get all roles for a user as an array';
