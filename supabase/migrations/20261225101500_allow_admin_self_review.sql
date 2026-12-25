-- Allow administrators to approve and publish their own opportunities,
-- announcements, and research items while continuing to block self-review for
-- non-admin authors.

ALTER TABLE public.opportunities
  DROP CONSTRAINT IF EXISTS opportunities_no_self_review;

ALTER TABLE public.announcements
  DROP CONSTRAINT IF EXISTS announcements_no_self_review;

ALTER TABLE public.research_content
  DROP CONSTRAINT IF EXISTS research_no_self_review;

CREATE OR REPLACE FUNCTION public.enforce_no_non_admin_self_review()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.reviewed_by IS NOT NULL
     AND NEW.reviewed_by = NEW.created_by
     AND NOT public.is_admin(NEW.reviewed_by) THEN
    RAISE EXCEPTION 'Only administrators can approve or publish their own work'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS opportunities_enforce_self_review ON public.opportunities;
CREATE TRIGGER opportunities_enforce_self_review
BEFORE INSERT OR UPDATE ON public.opportunities
FOR EACH ROW EXECUTE FUNCTION public.enforce_no_non_admin_self_review();

DROP TRIGGER IF EXISTS announcements_enforce_self_review ON public.announcements;
CREATE TRIGGER announcements_enforce_self_review
BEFORE INSERT OR UPDATE ON public.announcements
FOR EACH ROW EXECUTE FUNCTION public.enforce_no_non_admin_self_review();

DROP TRIGGER IF EXISTS research_enforce_self_review ON public.research_content;
CREATE TRIGGER research_enforce_self_review
BEFORE INSERT OR UPDATE ON public.research_content
FOR EACH ROW EXECUTE FUNCTION public.enforce_no_non_admin_self_review();
