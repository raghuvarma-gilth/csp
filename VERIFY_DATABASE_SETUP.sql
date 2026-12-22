-- ============================================================================
-- Verification Script: Run After Setup
-- ============================================================================
-- 
-- This script verifies all fixes were applied correctly.
-- Run this in Supabase SQL Editor after completing the setup.
-- ============================================================================

-- 1. CHECK: Industry expert constraint is fixed
SELECT 
  constraint_name, 
  check_clause
FROM information_schema.check_constraints
WHERE constraint_name = 'role_requests_elevatable_role';

-- Expected: Should include 'industry_expert'::public.app_role

-- 2. CHECK: All admins in the system
SELECT 
  au.email,
  p.display_name,
  ur.created_at as admin_since
FROM public.user_roles ur
LEFT JOIN auth.users au ON ur.user_id = au.id
LEFT JOIN public.profiles p ON ur.user_id = p.user_id
WHERE ur.role = 'admin'::public.app_role;

-- Expected: At least one admin user (you)

-- 3. CHECK: All pending role requests
SELECT 
  rr.requested_role,
  au.email,
  p.display_name,
  rr.justification,
  rr.status,
  rr.created_at
FROM public.role_requests rr
LEFT JOIN auth.users au ON rr.user_id = au.id
LEFT JOIN public.profiles p ON rr.user_id = p.user_id
WHERE rr.status = 'pending'
ORDER BY rr.created_at DESC;

-- Expected: Shows all pending requests (if any exist)

-- 4. CHECK: RLS policies are correct
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  cmd
FROM pg_policies
WHERE tablename IN ('role_requests', 'user_roles')
ORDER BY tablename, policyname;

-- Expected: Should show correct policies for both tables

-- 5. CHECK: Helper functions exist
SELECT 
  routine_name,
  routine_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name IN (
    'create_admin_user',
    'has_pending_request',
    'get_user_roles',
    'list_admins',
    'review_role_request',
    'current_role_for',
    'is_admin',
    'is_faculty'
  )
ORDER BY routine_name;

-- Expected: All functions should exist

-- 6. SUMMARY: Role distribution
SELECT 
  role,
  COUNT(*) as user_count
FROM public.user_roles
GROUP BY role
ORDER BY 
  CASE role
    WHEN 'admin' THEN 1
    WHEN 'faculty' THEN 2
    WHEN 'research_expert' THEN 3
    WHEN 'industry_expert' THEN 4
    WHEN 'student' THEN 5
  END;

-- Expected: Shows breakdown of all roles

-- 7. SUMMARY: Request status breakdown
SELECT 
  status,
  COUNT(*) as request_count
FROM public.role_requests
GROUP BY status
ORDER BY 
  CASE status
    WHEN 'pending' THEN 1
    WHEN 'approved' THEN 2
    WHEN 'rejected' THEN 3
  END;

-- Expected: Shows how many requests in each status

-- ============================================================================
-- If all checks pass, you're ready to go! ✅
-- ============================================================================
