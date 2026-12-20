-- Public ATC365 member profiles with editable presentation fields.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text,
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS bio text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS social_links jsonb NOT NULL DEFAULT '{}'::jsonb;

UPDATE public.profiles p
SET avatar_url = COALESCE(p.avatar_url, i.identity_data->>'avatar_url'),
    display_name = COALESCE(NULLIF(p.display_name, ''), NULLIF(i.identity_data->>'global_name', ''), NULLIF(i.identity_data->>'username', ''))
FROM auth.identities i
WHERE i.user_id = p.id AND i.provider = 'discord';

-- A safe public projection: never expose email, Discord IDs, or internal auth IDs.
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT
  p.atc_id,
  p.discord_username,
  p.display_name,
  p.avatar_url,
  p.bio,
  p.social_links,
  EXISTS (
    SELECT 1 FROM public.exam_attempts ea
    WHERE ea.user_id = p.id AND ea.passed = true
  ) AS atpl_passed
FROM public.profiles p;

GRANT SELECT ON public.public_profiles TO anon, authenticated;
GRANT UPDATE (display_name, bio, social_links) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "update own profile" ON public.profiles;
CREATE POLICY "update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = id)
  WITH CHECK ((SELECT auth.uid()) = id);

NOTIFY pgrst, 'reload schema';
