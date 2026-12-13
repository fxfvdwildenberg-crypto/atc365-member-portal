import { createFileRoute, Outlet, redirect, Link, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

const ATC365_LOGO = "https://resend-attachments.s3.amazonaws.com/RxQkVgR0WJYT9L56xG7PzB/bb81a34c-1280-4215-b6f8-19fca191096f";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const navigate = useNavigate();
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
            <Button asChild variant="ghost" size="sm"><Link to="/home">Dashboard</Link></Button>
            <Button asChild variant="default" size="sm"><Link to="/exam">Exam</Link></Button>
            <Button variant="outline" size="sm" onClick={signOut}>Log out</Button>
          </div>
        </nav>
      </header>
      <Outlet />
      <footer className="portal-footer">ATC365 Member Portal <span>•</span> Fly, Control, Travel</footer>
    </div>
  );
}
