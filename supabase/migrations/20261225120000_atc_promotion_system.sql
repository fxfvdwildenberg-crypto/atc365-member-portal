-- ATC365 promotion requests with staff-only review and retained deletion history.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS atc_rank text DEFAULT 'S1'
  CHECK (atc_rank IN ('S1','S2','S3','C1','C2'));

-- S1 is earned by passing the ATC exam, not automatically assigned to every account.
UPDATE public.profiles p
SET atc_rank = NULL
WHERE p.atc_rank = 'S1'
  AND NOT EXISTS (
    SELECT 1 FROM public.exam_attempts ea
    WHERE ea.user_id = p.id AND ea.exam_type = 'atc'
      AND ea.passed = true AND ea.submitted_at IS NOT NULL
  );
ALTER TABLE public.profiles ALTER COLUMN atc_rank DROP DEFAULT;
ALTER TABLE public.profiles ALTER COLUMN atc_rank DROP NOT NULL;

CREATE TABLE IF NOT EXISTS public.promotion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_rank text NOT NULL CHECK (target_rank IN ('S2','S3','C1','C2')),
  youtube_url text NOT NULL CHECK (
    youtube_url ~* '^https?://(www\.)?(youtube\.com/(watch\?v=|embed/|live/|shorts/)|youtu\.be/)[A-Za-z0-9_-]{11}([&?][^[:space:]]*)?$'
  ),
  status text NOT NULL DEFAULT 'in_review'
    CHECK (status IN ('in_review','accepted','denied')),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  reviewer_id uuid REFERENCES public.profiles(id),
  review_reason text,
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS promotion_requests_applicant_submitted_idx
  ON public.promotion_requests (applicant_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS promotion_requests_status_submitted_idx
  ON public.promotion_requests (status, submitted_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS promotion_requests_one_open_per_member_idx
  ON public.promotion_requests (applicant_id)
  WHERE status = 'in_review' AND deleted_at IS NULL;

ALTER TABLE public.promotion_requests ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.promotion_requests TO authenticated;
REVOKE INSERT ON public.promotion_requests FROM authenticated;
GRANT INSERT (applicant_id, target_rank, youtube_url) ON public.promotion_requests TO authenticated;
REVOKE UPDATE ON public.promotion_requests FROM authenticated;
GRANT UPDATE (deleted_at) ON public.promotion_requests TO authenticated;

DROP POLICY IF EXISTS "members can read own active promotion requests" ON public.promotion_requests;
DROP POLICY IF EXISTS "members can read own promotion requests" ON public.promotion_requests;
CREATE POLICY "members can read own promotion requests"
  ON public.promotion_requests FOR SELECT TO authenticated
  USING (applicant_id = auth.uid());

DROP POLICY IF EXISTS "staff can read all promotion requests" ON public.promotion_requests;
CREATE POLICY "staff can read all promotion requests"
  ON public.promotion_requests FOR SELECT TO authenticated
  USING (public.has_staff_access());

DROP POLICY IF EXISTS "members can submit promotion requests" ON public.promotion_requests;
CREATE POLICY "members can submit promotion requests"
  ON public.promotion_requests FOR INSERT TO authenticated
  WITH CHECK (
    applicant_id = auth.uid()
    AND target_rank = CASE (SELECT p.atc_rank FROM public.profiles p WHERE p.id = auth.uid())
      WHEN 'S1' THEN 'S2' WHEN 'S2' THEN 'S3' WHEN 'S3' THEN 'C1' WHEN 'C1' THEN 'C2' ELSE NULL END
    AND status = 'in_review'
    AND reviewer_id IS NULL
    AND reviewed_at IS NULL
    AND review_reason IS NULL
    AND deleted_at IS NULL
  );

DROP POLICY IF EXISTS "members can withdraw pending promotion requests" ON public.promotion_requests;
CREATE POLICY "members can withdraw pending promotion requests"
  ON public.promotion_requests FOR UPDATE TO authenticated
  USING (applicant_id = auth.uid() AND status = 'in_review' AND deleted_at IS NULL)
  WITH CHECK (
    applicant_id = auth.uid()
    AND status = 'in_review'
    AND reviewer_id IS NULL
    AND reviewed_at IS NULL
    AND review_reason IS NULL
    AND deleted_at IS NOT NULL
  );

CREATE OR REPLACE FUNCTION public.review_promotion_request(
  request_id uuid,
  decision text,
  reason text
)
RETURNS public.promotion_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  request_row public.promotion_requests;
  target_order integer;
  current_order integer;
BEGIN
  IF NOT public.has_staff_access() THEN
    RAISE EXCEPTION 'Staff access required.';
  END IF;
  IF decision NOT IN ('accepted','denied') THEN
    RAISE EXCEPTION 'Decision must be accepted or denied.';
  END IF;
  IF length(trim(coalesce(reason, ''))) < 5 THEN
    RAISE EXCEPTION 'Please provide a review reason (at least 5 characters).';
  END IF;

  SELECT * INTO request_row
  FROM public.promotion_requests
  WHERE id = request_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Promotion request not found.'; END IF;
  IF request_row.status <> 'in_review' OR request_row.deleted_at IS NOT NULL THEN
    RAISE EXCEPTION 'This request is no longer available for review.';
  END IF;

  IF decision = 'accepted' THEN
    SELECT CASE request_row.target_rank
      WHEN 'S2' THEN 2 WHEN 'S3' THEN 3 WHEN 'C1' THEN 4 WHEN 'C2' THEN 5 END
      INTO target_order;
    SELECT CASE atc_rank
      WHEN 'S1' THEN 1 WHEN 'S2' THEN 2 WHEN 'S3' THEN 3 WHEN 'C1' THEN 4 WHEN 'C2' THEN 5 END
      INTO current_order
    FROM public.profiles WHERE id = request_row.applicant_id FOR UPDATE;

    IF current_order IS NULL OR target_order IS DISTINCT FROM current_order + 1 THEN
      RAISE EXCEPTION 'The applicant must hold the previous rank before this promotion can be accepted.';
    END IF;

    UPDATE public.profiles
    SET atc_rank = request_row.target_rank
    WHERE id = request_row.applicant_id;
  END IF;

  UPDATE public.promotion_requests
  SET status = decision,
      review_reason = trim(reason),
      reviewer_id = auth.uid(),
      reviewed_at = now()
  WHERE id = request_id
  RETURNING * INTO request_row;

  RETURN request_row;
END;
$$;

REVOKE ALL ON FUNCTION public.review_promotion_request(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.review_promotion_request(uuid,text,text) TO authenticated;
NOTIFY pgrst, 'reload schema';

-- Include the awarded rank in the safe public member projection.
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  p.atc_id, p.discord_username, p.display_name, p.avatar_url, p.bio, p.social_links,
  EXISTS (SELECT 1 FROM public.exam_attempts ea WHERE ea.user_id = p.id AND ea.passed = true) AS atpl_passed,
  p.verified,
  COALESCE(sa.role, '') AS staff_role,
  p.atc_rank
FROM public.profiles p
LEFT JOIN public.staff_access sa ON sa.user_id = p.id;

GRANT SELECT ON public.public_profiles TO anon, authenticated;
