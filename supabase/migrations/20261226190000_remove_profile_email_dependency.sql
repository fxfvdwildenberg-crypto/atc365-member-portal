-- Remove ATC365's dependency on Discord-provided email addresses.
-- Keep profiles.email nullable for backwards compatibility with existing queries,
-- but stop storing or displaying email addresses in ATC365 profiles.

UPDATE public.profiles
SET email = NULL
WHERE email IS NOT NULL;

CREATE OR REPLACE FUNCTION public.ensure_discord_profile(
  p_user_id uuid,
  p_discord_id text,
  p_metadata jsonb,
  p_email text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  new_id text;
  discord_username text;
BEGIN
  discord_username := COALESCE(
    NULLIF(p_metadata->>'username', ''),
    NULLIF(p_metadata->>'global_name', ''),
    NULLIF(p_metadata->>'name', ''),
    NULLIF(p_metadata->>'full_name', ''),
    'Discord member'
  );
  discord_username := regexp_replace(discord_username, '#0$', '');

  LOOP
    new_id := 'ATC' || lpad((floor(random() * 1000000))::int::text, 6, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE atc_id = new_id);
  END LOOP;

  INSERT INTO public.profiles (
    id, atc_id, discord_id, discord_username, roblox_username, country, email
  )
  VALUES (
    p_user_id, new_id, p_discord_id, discord_username, '', '', NULL
  )
  ON CONFLICT (id) DO UPDATE
  SET
    discord_id = COALESCE(public.profiles.discord_id, EXCLUDED.discord_id),
    discord_username = CASE
      WHEN EXCLUDED.discord_username <> 'Discord member' THEN EXCLUDED.discord_username
      ELSE public.profiles.discord_username
    END,
    email = NULL;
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
      NULL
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
BEGIN
  IF NEW.provider = 'discord' THEN
    PERFORM public.ensure_discord_profile(
      NEW.user_id,
      NEW.provider_id,
      COALESCE(NEW.identity_data, '{}'::jsonb),
      NULL
    );
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_discord_identity() FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
