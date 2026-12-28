import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
    <main className="portal-main ops-home">
      <header className="ops-page-heading">
        <div>
          <div className="ops-breadcrumb">ATC365 / MEMBER PORTAL</div>
          <h1>Operations overview</h1>
          <p>Signed in as <strong>{username}</strong></p>
        </div>
      </header>

      <section className="ops-workspace-grid" aria-label="Workspaces">
        <article className="ops-workspace-panel">
          <div className="ops-panel-title">
            <span className="ops-panel-index">01</span>
            <div>
              <h2>Pilot operations</h2>
              <p>Flight planning and pilot resources</p>
            </div>
          </div>
          <div className="ops-panel-links">
            <Link to="/pilot-dashboard" className="ops-main-link">Pilot dashboard <span>→</span></Link>
            <Link to="/flightplans">Flight planning <span>→</span></Link>
            <Link to="/charts">Airport charts <span>→</span></Link>
          </div>
        </article>

        <article className="ops-workspace-panel">
          <div className="ops-panel-title">
            <span className="ops-panel-index">02</span>
            <div>
              <h2>ATC operations</h2>
              <p>Controller workspace and session tools</p>
            </div>
          </div>
          <div className="ops-panel-links">
            <Link to="/atc-page" className="ops-main-link">ATC dashboard <span>→</span></Link>
            <Link to="/created-flightplans">Submitted flight plans <span>→</span></Link>
            <Link to="/promotions">Rank promotions <span>→</span></Link>
          </div>
        </article>
      </section>

      <section className="ops-resource-panel ops-account-panel">
        <div className="ops-section-heading">
          <div>
            <div className="ops-breadcrumb">MEMBER AREA</div>
            <h2>Account and portal</h2>
          </div>
        </div>
        <div className="ops-resource-table">
          <Link to="/account"><span>Edit profile</span><small>Personal details and linked accounts</small><span className="ops-open-label">OPEN →</span></Link>
          <Link to="/badges"><span>Badges</span><small>Your member achievements</small><span className="ops-open-label">OPEN →</span></Link>
          <Link to="/logout" className="ops-logout-link"><span>Log out</span><small>Sign out of your ATC365 account</small><span className="ops-open-label">LOG OUT →</span></Link>
        </div>
      </section>

      <section className="ops-resource-panel">
        <div className="ops-section-heading">
          <div>
            <div className="ops-breadcrumb">PORTAL DIRECTORY</div>
            <h2>Training and resources</h2>
          </div>
        </div>
        <div className="ops-resource-table">
          <Link to="/exams"><span>Exams</span><small>Pilot and ATC training</small><span className="ops-open-label">OPEN →</span></Link>
          <Link to="/elibrary"><span>eLibrary</span><small>Handbooks and documents</small><span className="ops-open-label">OPEN →</span></Link>
          <Link to="/badges"><span>Member badges</span><small>Your profile achievements</small><span className="ops-open-label">OPEN →</span></Link>
          <Link to="/account"><span>Account settings</span><small>Profile and linked accounts</small><span className="ops-open-label">OPEN →</span></Link>
        </div>
      </section>
    </main>
  );
}
