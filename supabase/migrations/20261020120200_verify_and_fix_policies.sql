-- ============================================================================
-- Verify and Fix RLS Policies for Role Requests
-- ============================================================================
-- 
-- This migration ensures all RLS policies are properly set up for the
-- role request workflow to function correctly.
-- ============================================================================

-- Ensure RLS is enabled
ALTER TABLE public.role_requests ENABLE ROW LEVEL SECURITY;

-- 1. SELECT Policy: Users can read their own requests + admins can read all
DROP POLICY IF EXISTS "Users read their own role requests" ON public.role_requests;
CREATE POLICY "Users read their own role requests"
ON public.role_requests FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id 
  OR public.is_admin(auth.uid())
);

-- 2. INSERT Policy: Users can create their own pending requests
DROP POLICY IF EXISTS "Users create their own role request" ON public.role_requests;
CREATE POLICY "Users create their own role request"
ON public.role_requests FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND status = 'pending'
  AND reviewed_by IS NULL
  AND reviewed_at IS NULL
);

-- 3. UPDATE Policy: Only admins can update (approve/reject) requests
DROP POLICY IF EXISTS "Admins review role requests" ON public.role_requests;
CREATE POLICY "Admins review role requests"
ON public.role_requests FOR UPDATE
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- 4. Verify user_roles policies prevent self-elevation
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Only admins can SELECT from user_roles (needed for role checking)
DROP POLICY IF EXISTS "Admins read roles" ON public.user_roles;
CREATE POLICY "Admins read roles"
ON public.user_roles FOR SELECT
TO authenticated
USING (public.is_admin(auth.uid()));

-- Only admins can manage roles (INSERT/UPDATE/DELETE)
DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
CREATE POLICY "Admins manage roles"
ON public.user_roles FOR ALL
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- Add comment explaining the security model
COMMENT ON TABLE public.role_requests IS 
  'Role elevation requests. Users submit, admins approve. This is the ONLY path to non-student roles.';

COMMENT ON TABLE public.user_roles IS 
  'User role assignments. Only writable by admins or the review_role_request() function. No user can grant themselves a role.';
