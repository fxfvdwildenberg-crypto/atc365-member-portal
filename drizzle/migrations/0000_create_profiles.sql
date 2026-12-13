CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  atc_id TEXT NOT NULL UNIQUE,
  discord_username TEXT NOT NULL,
  roblox_username TEXT NOT NULL,
  country TEXT NOT NULL,
  email TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE new_id TEXT;
BEGIN
  LOOP
    new_id := 'ATC' || lpad((floor(random()*1000000))::int::text, 6, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE atc_id = new_id);
  END LOOP;
  INSERT INTO public.profiles (id, atc_id, discord_username, roblox_username, country, email)
  VALUES (NEW.id, new_id,
    coalesce(NEW.raw_user_meta_data->>'discord_username',''),
    coalesce(NEW.raw_user_meta_data->>'roblox_username',''),
    coalesce(NEW.raw_user_meta_data->>'country',''),
    lower(NEW.email));
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();