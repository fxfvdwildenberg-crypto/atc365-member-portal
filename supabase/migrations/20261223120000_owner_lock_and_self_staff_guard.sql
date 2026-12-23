-- Lock ATC894034 as an ATC365 owner and prevent self-assignment of staff roles.
DO $$
DECLARE
  target_user_id uuid;
BEGIN
  SELECT id INTO target_user_id
  FROM public.profiles
  WHERE upper(atc_id) = 'ATC894034'
  LIMIT 1;

  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'ATC894034 was not found in public.profiles; owner bootstrap was not applied.';
  END IF;

  INSERT INTO public.staff_access (user_id, role)
  VALUES (target_user_id, 'owner')
  ON CONFLICT (user_id) DO UPDATE SET role = 'owner';
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_self_staff_role_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'DELETE' THEN
      IF OLD.user_id = auth.uid() THEN
        RAISE EXCEPTION 'You cannot change or remove your own ATC365 staff role.';
      END IF;
      RETURN OLD;
    END IF;

    IF NEW.user_id = auth.uid()
       OR (TG_OP = 'UPDATE' AND OLD.user_id = auth.uid()) THEN
      RAISE EXCEPTION 'You cannot assign or change your own ATC365 staff role.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_self_staff_role_change ON public.staff_access;
CREATE TRIGGER prevent_self_staff_role_change
BEFORE INSERT OR UPDATE OR DELETE ON public.staff_access
FOR EACH ROW
EXECUTE FUNCTION public.prevent_self_staff_role_change();

NOTIFY pgrst, 'reload schema';
