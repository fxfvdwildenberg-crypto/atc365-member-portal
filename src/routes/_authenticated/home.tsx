import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  FileText,
  GraduationCap,
  Map,
  Plane,
  RadioTower,
  UserRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "ATC365 Member Portal" }] }),
  component: Home,
});

function Home() {
  const [username, setUsername] = useState("Member");

  useEffect(() => {
    let active = true;
    async function loadUsername() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, discord_username")
        .eq("id", auth.user.id)
        .maybeSingle();

      const name =
        profile?.display_name?.trim() ||
        profile?.discord_username?.trim() ||
        auth.user.user_metadata?.full_name ||
        auth.user.user_metadata?.name ||
        "Member";

      if (active) setUsername(String(name).replace(/^@/, ""));
    }

    void loadUsername();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="portal-main atc365-dashboard-home">
      <header className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <div className="atc365-home-eyebrow">ATC365 · MEMBER PORTAL</div>
          <h1>Welcome back, {username}</h1>
          <p>Choose a workspace or jump straight to a portal tool.</p>
        </div>
        <Link to="/account" className="dashboard-account-link">
          <UserRound size={17} aria-hidden="true" />
          <span>My account</span>
          <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </header>

      <section className="dashboard-workspaces" aria-label="Your workspaces">
        <Link to="/pilot-dashboard" className="dashboard-workspace-card dashboard-workspace-pilot">
          <div className="dashboard-workspace-top">
            <span className="dashboard-workspace-icon"><Plane size={23} aria-hidden="true" /></span>
            <span className="dashboard-workspace-kicker">FLIGHT OPERATIONS</span>
          </div>
          <div className="dashboard-workspace-copy">
            <h2>Pilot workspace</h2>
            <p>Plan flights, review your recent activity and access flight resources.</p>
          </div>
          <span className="dashboard-workspace-action">Open pilot dashboard <ArrowUpRight size={16} aria-hidden="true" /></span>
        </Link>

        <Link to="/atc-page" className="dashboard-workspace-card dashboard-workspace-atc">
          <div className="dashboard-workspace-top">
            <span className="dashboard-workspace-icon"><RadioTower size={23} aria-hidden="true" /></span>
            <span className="dashboard-workspace-kicker">CONTROLLER OPERATIONS</span>
          </div>
          <div className="dashboard-workspace-copy">
            <h2>ATC workspace</h2>
            <p>Open controller tools, manage submitted flight plans and request promotions.</p>
          </div>
          <span className="dashboard-workspace-action">Open ATC dashboard <ArrowUpRight size={16} aria-hidden="true" /></span>
        </Link>
      </section>

      <section className="dashboard-tools-section" aria-labelledby="dashboard-tools-title">
        <div className="dashboard-section-heading">
          <div>
            <span className="dashboard-section-kicker">PORTAL DIRECTORY</span>
            <h2 id="dashboard-tools-title">Tools & resources</h2>
          </div>
          <p>Useful destinations across ATC365.</p>
        </div>

        <nav className="dashboard-tools-grid" aria-label="Portal tools">
          <Link to="/exams" className="dashboard-tool-link">
            <span className="dashboard-tool-icon"><GraduationCap size={19} aria-hidden="true" /></span>
            <span><strong>Exams</strong><small>Training and assessments</small></span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <Link to="/flightplans" className="dashboard-tool-link">
            <span className="dashboard-tool-icon"><FileText size={19} aria-hidden="true" /></span>
            <span><strong>Flight plans</strong><small>Create and manage plans</small></span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <Link to="/charts" className="dashboard-tool-link">
            <span className="dashboard-tool-icon"><Map size={19} aria-hidden="true" /></span>
            <span><strong>Airport charts</strong><small>Procedures and references</small></span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
          <Link to="/elibrary" className="dashboard-tool-link">
            <span className="dashboard-tool-icon"><BookOpen size={19} aria-hidden="true" /></span>
            <span><strong>eLibrary</strong><small>Guides and documents</small></span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </nav>
      </section>

      <footer className="dashboard-home-footer">
        <span>ATC365 · Smooth operations</span>
        <Link to="/badges">View member badges <ArrowUpRight size={14} aria-hidden="true" /></Link>
      </footer>
    </main>
  );
}
