DROP POLICY "own profile" ON public.profiles;
CREATE POLICY "own profile" ON public.profiles FOR SELECT TO authenticated USING ((select auth.uid()) = id);