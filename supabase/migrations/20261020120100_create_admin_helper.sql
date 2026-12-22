-- ============================================================================
-- Admin Creation Helper Function
-- ============================================================================
-- 
-- This function helps create an admin user from their email address.
-- It's meant to be run manually by someone with database access to create
-- the first admin user.
--
-- Usage:
--   SELECT public.create_admin_user('admin@example.com');
-- ============================================================================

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
  -- Refuse calls from any authenticated browser session that is not already an admin.
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only database administrators can grant admin roles'
      USING ERRCODE = '42501';
  END IF;

  -- Find user by email
  SELECT id INTO _user_id
  FROM auth.users
  WHERE email = _email;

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

-- Add helpful comment
COMMENT ON FUNCTION public.create_admin_user(TEXT) IS 
  'Create an admin user by email. Must be called by someone with database access. Usage: SELECT public.create_admin_user(''user@example.com'');';

-- Never expose admin creation via PostgREST to anon or authenticated users.
REVOKE ALL ON FUNCTION public.create_admin_user(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_admin_user(TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.create_admin_user(TEXT) FROM authenticated;

-- Example of how to use this function:
-- SELECT public.create_admin_user('your-email@example.com');
