-- ATC365 staff access, verified members, and document library uploads.
CREATE TABLE IF NOT EXISTS public.staff_access (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'staff')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.staff_access ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff_access TO authenticated;

CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.staff_access WHERE user_id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.has_staff_access()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.staff_access WHERE user_id = auth.uid())
$$;

CREATE OR REPLACE FUNCTION public.is_atc365_owner()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.staff_access WHERE user_id = auth.uid() AND role = 'owner')
$$;

REVOKE ALL ON FUNCTION public.current_staff_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_staff_access() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_atc365_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_staff_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_staff_access() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_atc365_owner() TO authenticated;

DROP POLICY IF EXISTS "staff can read staff access" ON public.staff_access;
CREATE POLICY "staff can read staff access" ON public.staff_access
  FOR SELECT TO authenticated USING (public.has_staff_access());

DROP POLICY IF EXISTS "owner manages staff access" ON public.staff_access;
CREATE POLICY "owner manages staff access" ON public.staff_access
  FOR ALL TO authenticated USING (public.is_atc365_owner())
  WITH CHECK (public.is_atc365_owner());

-- Bootstrap the named owner from the trusted Discord OAuth profile metadata.
INSERT INTO public.staff_access (user_id, role)
SELECT p.id, 'owner'
FROM public.profiles p
WHERE lower(regexp_replace(p.discord_username, '#[0-9]+$', '')) = 'astromat1c'
ON CONFLICT (user_id) DO UPDATE SET role = 'owner';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS verified boolean NOT NULL DEFAULT false;
GRANT UPDATE (verified) ON public.profiles TO authenticated;
DROP POLICY IF EXISTS "staff can view member directory" ON public.profiles;
CREATE POLICY "staff can view member directory" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_staff_access());

DROP POLICY IF EXISTS "staff can verify profiles" ON public.profiles;
CREATE POLICY "staff can verify profiles" ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.has_staff_access())
  WITH CHECK (public.has_staff_access());

CREATE TABLE IF NOT EXISTS public.library_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  content_type text,
  uploaded_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.library_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated members can read library documents" ON public.library_documents;
CREATE POLICY "authenticated members can read library documents" ON public.library_documents
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "staff can add library documents" ON public.library_documents;
CREATE POLICY "staff can add library documents" ON public.library_documents
  FOR INSERT TO authenticated WITH CHECK (public.has_staff_access() AND uploaded_by = auth.uid());

DROP POLICY IF EXISTS "staff can delete library documents" ON public.library_documents;
CREATE POLICY "staff can delete library documents" ON public.library_documents
  FOR DELETE TO authenticated USING (public.has_staff_access());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('atc365-library', 'atc365-library', false, 52428800,
  ARRAY['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-powerpoint','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','text/plain','image/png','image/jpeg'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = 52428800;

DROP POLICY IF EXISTS "members can download library files" ON storage.objects;
CREATE POLICY "members can download library files" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'atc365-library');

DROP POLICY IF EXISTS "staff can upload library files" ON storage.objects;
CREATE POLICY "staff can upload library files" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'atc365-library' AND public.has_staff_access());

DROP POLICY IF EXISTS "staff can delete library files" ON storage.objects;
CREATE POLICY "staff can delete library files" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'atc365-library' AND public.has_staff_access());

CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  p.atc_id, p.discord_username, p.display_name, p.avatar_url, p.bio, p.social_links,
  EXISTS (SELECT 1 FROM public.exam_attempts ea WHERE ea.user_id = p.id AND ea.passed = true) AS atpl_passed,
  p.verified,
  COALESCE(sa.role, '') AS staff_role
FROM public.profiles p
LEFT JOIN public.staff_access sa ON sa.user_id = p.id;

GRANT SELECT ON public.public_profiles TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
