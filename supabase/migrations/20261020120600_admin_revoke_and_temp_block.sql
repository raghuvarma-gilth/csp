-- Support post-approval role revocation (reject after approval) and
-- time-limited user blocking from the Admin portal.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS blocked_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS blocked_reason TEXT,
  ADD COLUMN IF NOT EXISTS blocked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS blocked_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.revoke_role_request(
  _request_id UUID,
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
    RAISE EXCEPTION 'Only administrators can revoke approved role requests'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO _req FROM public.role_requests WHERE id = _request_id FOR UPDATE;

  IF _req IS NULL THEN
    RAISE EXCEPTION 'Role request % not found', _request_id USING ERRCODE = 'P0002';
  END IF;

  IF _req.user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot revoke your own role request'
      USING ERRCODE = '42501';
  END IF;

  IF _req.status <> 'approved' THEN
    RAISE EXCEPTION 'Only approved role requests can be rejected or revoked'
      USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.user_roles
  WHERE user_id = _req.user_id
    AND role = _req.requested_role;

  UPDATE public.role_requests
     SET status      = 'rejected',
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         review_note = _note,
         updated_at  = now()
   WHERE id = _request_id
  RETURNING * INTO _req;

  RETURN _req;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_role_request(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_role_request(UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.set_user_block(
  _target_user_id UUID,
  _minutes        INTEGER DEFAULT NULL,
  _reason         TEXT DEFAULT NULL
)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _until TIMESTAMPTZ;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only administrators can block or unblock accounts'
      USING ERRCODE = '42501';
  END IF;

  IF _target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot block your own account'
      USING ERRCODE = '42501';
  END IF;

  IF public.is_admin(_target_user_id) THEN
    RAISE EXCEPTION 'Administrator accounts cannot be blocked from this portal'
      USING ERRCODE = '42501';
  END IF;

  IF _minutes IS NULL OR _minutes <= 0 THEN
    _until := NULL;
    UPDATE public.profiles
       SET blocked_until  = NULL,
           blocked_reason = NULL,
           blocked_by     = NULL,
           blocked_at     = NULL,
           updated_at     = now()
     WHERE user_id = _target_user_id;
  ELSE
    _until := now() + make_interval(mins => LEAST(_minutes, 525600));
    UPDATE public.profiles
       SET blocked_until  = _until,
           blocked_reason = nullif(btrim(COALESCE(_reason, '')), ''),
           blocked_by     = auth.uid(),
           blocked_at     = now(),
           updated_at     = now()
     WHERE user_id = _target_user_id;
  END IF;

  RETURN _until;
END;
$$;

REVOKE ALL ON FUNCTION public.set_user_block(UUID, INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_user_block(UUID, INTEGER, TEXT) TO authenticated;
