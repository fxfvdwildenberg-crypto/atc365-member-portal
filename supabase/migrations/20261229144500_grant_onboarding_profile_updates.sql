-- Allow members to save their own onboarding country and completion status.
-- The existing update-own-profile RLS policy still restricts updates to auth.uid() = id.
GRANT UPDATE (country, onboarding_completed) ON TABLE public.profiles TO authenticated;
