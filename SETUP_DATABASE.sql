-- ============================================================================
-- Quick Setup Script: Run this in Supabase SQL Editor
-- ============================================================================
-- 
-- This script will:
-- 1. Fix the industry_expert constraint issue
-- 2. Verify all policies are correct
-- 3. Create a helper function to make admin users
-- 4. Show you how to create your first admin
--
-- INSTRUCTIONS:
-- 1. Go to: https://supabase.com/dashboard/project/hhzbofpaomaxwsdwnwjr/editor
-- 2. Copy this entire file and paste into SQL Editor
-- 3. Click "Run" or press Ctrl+Enter
-- 4. Replace 'your-email@example.com' with your actual email
-- 5. Run the admin creation query at the bottom
-- ============================================================================

-- Step 1: Fix the constraint to allow industry_expert requests
ALTER TABLE public.role_requests 
  DROP CONSTRAINT IF EXISTS role_requests_elevatable_role;

ALTER TABLE public.role_requests
  ADD CONSTRAINT role_requests_elevatable_role
    CHECK (requested_role IN (
      'faculty'::public.app_role, 
      'research_expert'::public.app_role,
      'industry_expert'::public.app_role
    ));

-- Step 2: Verify RLS policies are correct
ALTER TABLE public.role_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read their own role requests" ON public.role_requests;
CREATE POLICY "Users read their own role requests"
ON public.role_requests FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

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

DROP POLICY IF EXISTS "Admins review role requests" ON public.role_requests;
CREATE POLICY "Admins review role requests"
ON public.role_requests FOR UPDATE
TO authenticated
USING (public.is_admin(auth.uid()))
WITH CHECK (public.is_admin(auth.uid()));

-- Step 3: Create admin helper function
CREATE OR REPLACE FUNCTION public.create_admin_user(_email TEXT)
RETURNS TABLE (
  user_id UUID,
  email TEXT,
  role TEXT,
  success BOOLEAN,
  message TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id UUID;
  _existing_admin BOOLEAN;
BEGIN
  -- Find user by email
  SELECT id INTO _user_id
  FROM auth.users
  WHERE auth.users.email = _email;

  -- Check if user exists
  IF _user_id IS NULL THEN
    RETURN QUERY SELECT 
      NULL::UUID, 
      _email, 
      'admin'::TEXT, 
      FALSE, 
      'User with email ' || _email || ' not found. They need to sign up first.'::TEXT;
    RETURN;
  END IF;

  -- Check if already admin
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_roles.user_id = _user_id 
      AND user_roles.role = 'admin'::public.app_role
  ) INTO _existing_admin;

  IF _existing_admin THEN
    RETURN QUERY SELECT 
      _user_id, 
      _email, 
      'admin'::TEXT, 
      TRUE, 
      'User is already an administrator.'::TEXT;
    RETURN;
  END IF;

  -- Grant admin role
  INSERT INTO public.user_roles (user_id, role)
  VALUES (_user_id, 'admin'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  -- Return success
  RETURN QUERY SELECT 
    _user_id, 
    _email, 
    'admin'::TEXT, 
    TRUE, 
    'Admin role granted successfully.'::TEXT;
END;
$$;

-- Step 4: Verification queries (run these to check status)

-- Check all pending role requests
SELECT 
  rr.id,
  rr.requested_role,
  au.email,
  p.display_name,
  rr.justification,
  rr.created_at
FROM public.role_requests rr
LEFT JOIN auth.users au ON rr.user_id = au.id
LEFT JOIN public.profiles p ON rr.user_id = p.user_id
WHERE rr.status = 'pending'
ORDER BY rr.created_at DESC;

-- Check all current admins
SELECT 
  au.email,
  p.display_name,
  ur.created_at as admin_since
FROM public.user_roles ur
LEFT JOIN auth.users au ON ur.user_id = au.id
LEFT JOIN public.profiles p ON ur.user_id = p.user_id
WHERE ur.role = 'admin'::public.app_role;

-- ============================================================================
-- FINAL STEP: Create your first admin user
-- ============================================================================
-- Uncomment the line below and replace with your actual email:
-- SELECT * FROM public.create_admin_user('your-email@example.com');
-- ============================================================================
