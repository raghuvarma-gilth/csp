-- ============================================================================
-- Fix Role Requests to Support Industry Expert Role
-- ============================================================================
-- 
-- ISSUE: The role_requests table has a constraint that only allows 'faculty' 
-- and 'research_expert' roles to be requested, but NOT 'industry_expert'.
-- This prevents industry professionals from submitting role requests.
--
-- Line 196-197 in 20260916090000_eduverse_security_foundation.sql:
--   CONSTRAINT role_requests_elevatable_role
--     CHECK (requested_role IN ('faculty'::public.app_role, 'research_expert'::public.app_role))
--
-- This migration updates the constraint to include 'industry_expert'.
-- ============================================================================

-- Drop the existing constraint
ALTER TABLE public.role_requests 
  DROP CONSTRAINT IF EXISTS role_requests_elevatable_role;

-- Add updated constraint that includes industry_expert
ALTER TABLE public.role_requests
  ADD CONSTRAINT role_requests_elevatable_role
    CHECK (requested_role IN (
      'faculty'::public.app_role, 
      'research_expert'::public.app_role,
      'industry_expert'::public.app_role
    ));

-- Verify the constraint was added
COMMENT ON CONSTRAINT role_requests_elevatable_role ON public.role_requests IS 
  'Only faculty, research_expert, and industry_expert can be requested. Admin is granted out-of-band.';

-- Grant permissions for industry experts to use content management functions
-- (They should be able to read their workspace but not review others' work)
GRANT USAGE ON SCHEMA public TO authenticated;
