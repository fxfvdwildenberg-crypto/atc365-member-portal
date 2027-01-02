import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "ATC365 Member Portal" }] }),
  component: Home,
});

function Home() {
  const [username, setUsername] = useState("Member");
  const [bulletins, setBulletins] = useState<any[]>([]);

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
    void (supabase as any).from("portal_bulletins").select("id,kind,title,body,starts_at,ends_at").eq("active", true).order("created_at", { ascending: false }).then(({ data }) => { if (active) setBulletins(data ?? []); });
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

      {bulletins.some((item) => item.kind === "banner") && <section className="atc365-top-message">{bulletins.filter((item) => item.kind === "banner").map((item) => <article key={item.id}><strong>{item.title}</strong><span>{item.body}</span></article>)}</section>}
      <section className="atc365-bulletin-grid" aria-label="Announcements and events">
        <article className="atc365-bulletin-panel"><header><div><span className="ops-breadcrumb">ATC365 UPDATES</span><h2>Announcements</h2></div></header>{bulletins.filter((item) => item.kind === "announcement").length ? bulletins.filter((item) => item.kind === "announcement").map((item) => <div className="atc365-bulletin-item" key={item.id}><strong>{item.title}</strong><p>{item.body}</p></div>) : <p className="atc365-bulletin-empty">No announcements at the moment.</p>}</article>
        <article className="atc365-bulletin-panel"><header><div><span className="ops-breadcrumb">WHAT IS COMING UP</span><h2>Events</h2></div></header>{bulletins.filter((item) => item.kind === "event").length ? bulletins.filter((item) => item.kind === "event").map((item) => <div className="atc365-bulletin-item" key={item.id}><strong>{item.title}</strong><p>{item.body}</p>{item.starts_at && <small>{new Date(item.starts_at).toLocaleString()}</small>}</div>) : <p className="atc365-bulletin-empty">No upcoming events have been published.</p>}</article>
      </section>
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
