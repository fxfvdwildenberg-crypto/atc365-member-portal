UPDATE public.profiles
SET discord_username = regexp_replace(discord_username, '#0$', '')
WHERE discord_username ~ '#0$';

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
    p_user_id, new_id, p_discord_id, discord_username, '', '', p_email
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
NOTIFY pgrst, 'reload schema';
