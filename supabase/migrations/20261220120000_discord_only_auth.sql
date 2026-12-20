-- Discord-only ATC365 authentication.
-- Preserve accounts that already have a Discord identity and remove legacy-only accounts.
-- Exam attempts for removed legacy-only profiles are deleted through the profile foreign key cascade.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS discord_id text;

ALTER TABLE public.profiles
  ALTER COLUMN email DROP NOT NULL;

-- Backfill the stable Discord user ID from Supabase's linked identity record.
UPDATE public.profiles AS p
SET
  discord_id = i.provider_id,
  discord_username = COALESCE(
    NULLIF(i.identity_data->>'global_name', ''),
    NULLIF(i.identity_data->>'username', ''),
    NULLIF(i.identity_data->>'name', ''),
    p.discord_username
  )
FROM auth.identities AS i
WHERE i.user_id = p.id
  AND i.provider = 'discord'
  AND i.provider_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_discord_id_unique
  ON public.profiles (discord_id)
  WHERE discord_id IS NOT NULL;

-- Remove old email/password-only accounts. Discord-linked users and their profile IDs stay intact.
DELETE FROM auth.users AS u
WHERE NOT EXISTS (
  SELECT 1
  FROM auth.identities AS i
  WHERE i.user_id = u.id
    AND i.provider = 'discord'
);

-- One shared helper handles both possible trigger orderings during Discord OAuth signup.
CREATE OR REPLACE FUNCTION public.ensure_discord_profile(
  p_user_id uuid,
  p_discord_id text,
  p_metadata jsonb,
  p_email text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  new_id text;
  display_name text;
BEGIN
  display_name := COALESCE(
    NULLIF(p_metadata->>'global_name', ''),
    NULLIF(p_metadata->>'username', ''),
    NULLIF(p_metadata->>'name', ''),
    NULLIF(p_metadata->>'full_name', ''),
    'Discord member'
  );

  LOOP
    new_id := 'ATC' || lpad((floor(random() * 1000000))::int::text, 6, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE atc_id = new_id);
  END LOOP;

  INSERT INTO public.profiles (
    id, atc_id, discord_id, discord_username, roblox_username, country, email
  )
  VALUES (
    p_user_id, new_id, p_discord_id, display_name, '', '', p_email
  )
  ON CONFLICT (id) DO UPDATE
  SET
    discord_id = COALESCE(public.profiles.discord_id, EXCLUDED.discord_id),
    discord_username = CASE
      WHEN EXCLUDED.discord_username <> 'Discord member' THEN EXCLUDED.discord_username
      ELSE public.profiles.discord_username
    END,
    email = COALESCE(EXCLUDED.email, public.profiles.email);
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_discord_profile(uuid, text, jsonb, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.raw_app_meta_data->>'provider' = 'discord' THEN
    PERFORM public.ensure_discord_profile(
      NEW.id,
      COALESCE(NEW.raw_user_meta_data->>'sub', NEW.raw_user_meta_data->>'provider_id'),
      COALESCE(NEW.raw_user_meta_data, '{}'::jsonb),
      NEW.email
    );
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_discord_identity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  account_email text;
BEGIN
  IF NEW.provider = 'discord' THEN
    SELECT u.email INTO account_email
    FROM auth.users AS u
    WHERE u.id = NEW.user_id;

    PERFORM public.ensure_discord_profile(
      NEW.user_id,
      NEW.provider_id,
      COALESCE(NEW.identity_data, '{}'::jsonb),
      account_email
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_discord_identity_created ON auth.identities;
CREATE TRIGGER on_discord_identity_created
AFTER INSERT OR UPDATE OF identity_data, provider_id
ON auth.identities
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_discord_identity();

REVOKE ALL ON FUNCTION public.handle_new_discord_identity() FROM PUBLIC, anon, authenticated;

-- Recreate the user trigger so fresh Discord signups always receive an ATC365 profile.
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

NOTIFY pgrst, 'reload schema';
