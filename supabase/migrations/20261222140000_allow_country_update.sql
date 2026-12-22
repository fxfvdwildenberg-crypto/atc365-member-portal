-- Allow members to update their own country during onboarding.
-- The existing profile policy already restricts row updates to auth.uid() = id.
GRANT UPDATE (country) ON public.profiles TO authenticated;

NOTIFY pgrst, 'reload schema';
