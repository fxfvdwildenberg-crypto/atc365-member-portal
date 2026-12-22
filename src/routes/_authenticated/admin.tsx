import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin")({
  beforeLoad: async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw redirect({ to: "/login" });
    const { data: allowed } = await (supabase as any).rpc("has_staff_access");
    if (!allowed) throw redirect({ to: "/home" });
  },
  component: () => <Outlet />,
});
