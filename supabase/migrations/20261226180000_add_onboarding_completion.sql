ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS onboarding_completed boolean NOT NULL DEFAULT false;

-- Preserve access for members who had already completed the old onboarding flow.
UPDATE public.profiles
SET onboarding_completed = true
WHERE COALESCE(roblox_username, '') <> ''
  AND COALESCE(country, '') <> '';

NOTIFY pgrst, 'reload schema';
