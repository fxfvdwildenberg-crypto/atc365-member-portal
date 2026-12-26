-- Roblox accounts may be linked to more than one ATC365 profile.
-- OAuth ownership is verified for each ATC365 user independently.
DROP INDEX IF EXISTS public.profiles_roblox_user_id_unique;

NOTIFY pgrst, 'reload schema';
