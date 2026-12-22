-- Store full faculty / industry form details on role_requests and
-- automatically remove the 'student' role when a user submits an elevation
-- request (or when it is approved).

ALTER TABLE public.role_requests
  ADD COLUMN IF NOT EXISTS applicant_name TEXT,
  ADD COLUMN IF NOT EXISTS applicant_email TEXT,
  ADD COLUMN IF NOT EXISTS designation TEXT,
  ADD COLUMN IF NOT EXISTS request_details JSONB NOT NULL DEFAULT '{}'::jsonb;

-- Backfill existing requests with profile name & auth email when missing.
UPDATE public.role_requests rr
SET
  applicant_name = COALESCE(rr.applicant_name, p.display_name),
  applicant_email = COALESCE(rr.applicant_email, au.email)
FROM auth.users au
LEFT JOIN public.profiles p ON p.user_id = au.id
WHERE rr.user_id = au.id
  AND (rr.applicant_name IS NULL OR rr.applicant_email IS NULL);

-- Automatically strip 'student' whenever a pending role request is opened.
CREATE OR REPLACE FUNCTION public.remove_student_role_on_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'pending' THEN
    DELETE FROM public.user_roles
    WHERE user_id = NEW.user_id
      AND role = 'student'::public.app_role;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_remove_student_role_on_request ON public.role_requests;
CREATE TRIGGER trg_remove_student_role_on_request
  AFTER INSERT ON public.role_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.remove_student_role_on_request();

-- Update signup trigger to store every form field and omit 'student' role when
-- registering as faculty or industry_expert.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _intent       TEXT;
  _display_name TEXT;
  _institution  TEXT;
  _designation  TEXT;
  _notes        TEXT;
  _label        TEXT;
  _just         TEXT;
  _details      JSONB;
  _req_created  BOOLEAN := false;
BEGIN
  _display_name := COALESCE(
    nullif(btrim(COALESCE(NEW.raw_user_meta_data ->> 'display_name', '')), ''),
    nullif(btrim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), ''),
    nullif(btrim(COALESCE(NEW.raw_user_meta_data ->> 'name', '')), ''),
    split_part(NEW.email, '@', 1)
  );
  _institution := nullif(left(btrim(COALESCE(NEW.raw_user_meta_data ->> 'signup_institution', '')), 160), '');
  _designation := nullif(left(btrim(COALESCE(NEW.raw_user_meta_data ->> 'signup_designation', '')), 160), '');
  _notes := nullif(left(btrim(COALESCE(NEW.raw_user_meta_data ->> 'signup_notes', '')), 1200), '');

  INSERT INTO public.profiles (user_id, display_name, institution)
  VALUES (NEW.id, _display_name, _institution)
  ON CONFLICT (user_id) DO NOTHING;

  _intent := lower(btrim(COALESCE(NEW.raw_user_meta_data ->> 'signup_intent', '')));

  IF _intent IN ('faculty', 'industry_expert') THEN
    _label := CASE _intent
      WHEN 'faculty' THEN 'Professor / faculty'
      ELSE 'Industry professional'
    END;

    _details := jsonb_strip_nulls(
      jsonb_build_object(
        'source', 'signup_form',
        'requestedRole', _intent,
        'fullName', _display_name,
        'email', NEW.email,
        'institution', _institution,
        'designation', _designation,
        'notes', _notes
      )
    );

    _just := COALESCE(
      _notes,
      format(
        'Submitted %s registration%s.',
        _label,
        COALESCE(' from ' || _institution, '')
      )
    );
    IF char_length(_just) < 20 THEN
      _just := format('%s — %s registration request.', _just, _label);
    END IF;
    _just := left(_just, 2000);

    BEGIN
      INSERT INTO public.role_requests (
        user_id,
        requested_role,
        justification,
        institution,
        applicant_name,
        applicant_email,
        designation,
        request_details
      )
      VALUES (
        NEW.id,
        _intent::public.app_role,
        _just,
        _institution,
        _display_name,
        NEW.email,
        _designation,
        _details
      )
      ON CONFLICT DO NOTHING;
      _req_created := true;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'handle_new_user: could not record signup intent % for user %: %',
        _intent, NEW.id, SQLERRM;
    END;
  END IF;

  IF NOT _req_created THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'student'::public.app_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- Ensure admin approval strips any leftover 'student' role and inserts the approved role.
CREATE OR REPLACE FUNCTION public.review_role_request(
  _request_id UUID,
  _approve    BOOLEAN,
  _note       TEXT DEFAULT NULL
)
RETURNS public.role_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _req public.role_requests;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only administrators can review role requests'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO _req FROM public.role_requests WHERE id = _request_id FOR UPDATE;

  IF _req IS NULL THEN
    RAISE EXCEPTION 'Role request % not found', _request_id USING ERRCODE = 'P0002';
  END IF;

  IF _req.status <> 'pending' THEN
    RAISE EXCEPTION 'Role request % has already been reviewed', _request_id
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.role_requests
     SET status      = CASE WHEN _approve THEN 'approved' ELSE 'rejected' END,
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         review_note = _note,
         updated_at  = now()
   WHERE id = _request_id
  RETURNING * INTO _req;

  IF _approve THEN
    DELETE FROM public.user_roles
    WHERE user_id = _req.user_id
      AND role = 'student'::public.app_role;

    INSERT INTO public.user_roles (user_id, role)
    VALUES (_req.user_id, _req.requested_role)
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;

  RETURN _req;
END;
$$;

-- Clean up any existing 'student' roles for users who have pending or approved requests.
DELETE FROM public.user_roles ur
WHERE ur.role = 'student'::public.app_role
  AND EXISTS (
    SELECT 1
    FROM public.role_requests rr
    WHERE rr.user_id = ur.user_id
      AND rr.status IN ('pending', 'approved')
  );

-- Refresh helper view to include all form detail columns (still service_role/owner only).
DROP VIEW IF EXISTS public.role_requests_with_users;
CREATE VIEW public.role_requests_with_users
WITH (security_invoker = true) AS
SELECT
  rr.id,
  rr.user_id,
  COALESCE(rr.applicant_name, p.display_name) AS display_name,
  COALESCE(rr.applicant_email, au.email) AS email,
  rr.requested_role,
  rr.justification,
  rr.institution,
  rr.designation,
  rr.request_details,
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

REVOKE ALL ON public.role_requests_with_users FROM PUBLIC, anon, authenticated;
