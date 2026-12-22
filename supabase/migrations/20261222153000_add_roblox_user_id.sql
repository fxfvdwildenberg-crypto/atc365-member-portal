-- Persist the Roblox account's stable numeric user ID after verification.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS roblox_user_id BIGINT;

-- A Roblox account can only be linked to one ATC365 profile.
CREATE UNIQUE INDEX IF NOT EXISTS profiles_roblox_user_id_unique
  ON public.profiles (roblox_user_id)
  WHERE roblox_user_id IS NOT NULL;

NOTIFY pgrst, 'reload schema';
