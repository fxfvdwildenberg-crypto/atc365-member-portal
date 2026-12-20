import { createFileRoute, Outlet, redirect, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

const ATC365_LOGO = "https://resend-attachments.s3.amazonaws.com/RxQkVgR0WJYT9L56xG7PzB/bb81a34c-1280-4215-b6f8-19fca191096f";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const navigate = useNavigate();
  const [avatar, setAvatar] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    async function loadAvatar() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data } = await supabase.from("profiles").select("avatar_url").eq("id", auth.user.id).maybeSingle();
      if (active) setAvatar(data?.avatar_url ?? null);
    }
    void loadAvatar();
    return () => { active = false; };
  }, []);
  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  }

  return (
    <div className="portal-shell">
      <header className="portal-nav">
        <nav className="portal-nav-inner">
          <Link to="/home" className="portal-brand" aria-label="ATC365 dashboard">
            <img src={ATC365_LOGO} alt="ATC365 logo" />
          </Link>
          <div className="portal-nav-actions">
            <Button asChild variant="default" size="sm"><Link to="/exam">Exam</Link></Button>
            <Button asChild variant="outline" size="sm" className="account-nav-button">
              <Link to="/account">{avatar ? <img src={avatar} alt="" className="nav-avatar" /> : <span className="nav-account-dot">●</span>}<span>Your account</span></Link>
            </Button>
            <Button variant="outline" size="sm" onClick={signOut}>Log out</Button>
          </div>
        </nav>
      </header>
      <Outlet />
    </div>
  );
}
