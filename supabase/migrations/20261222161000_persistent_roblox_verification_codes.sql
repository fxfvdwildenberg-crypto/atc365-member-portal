-- Store Roblox verification codes on the member profile so they survive refreshes and devices.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS roblox_verification_code text,
  ADD COLUMN IF NOT EXISTS pending_roblox_username text,
  ADD COLUMN IF NOT EXISTS pending_roblox_user_id bigint;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_roblox_verification_code_unique
  ON public.profiles (roblox_verification_code)
  WHERE roblox_verification_code IS NOT NULL;
