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
    <main className="portal-main basic-home">
      <header className="basic-home-header">
        <p>ATC365 MEMBER PORTAL</p>
        <h1>Welcome back, {username}</h1>
        <span>Choose a section to continue.</span>
      </header>

      <section className="basic-home-section" aria-labelledby="basic-workspaces">
        <h2 id="basic-workspaces">Workspaces</h2>
        <nav className="basic-home-list" aria-label="Workspaces">
          <Link to="/pilot-dashboard">
            <span>Pilot dashboard</span>
            <small>Flight activity and pilot tools</small>
            <span className="basic-home-arrow" aria-hidden="true">→</span>
          </Link>
          <Link to="/atc-page">
            <span>ATC dashboard</span>
            <small>Controller tools and operations</small>
            <span className="basic-home-arrow" aria-hidden="true">→</span>
          </Link>
        </nav>
      </section>

      <section className="basic-home-section" aria-labelledby="basic-resources">
        <h2 id="basic-resources">Resources</h2>
        <nav className="basic-home-resource-links" aria-label="Resources">
          <Link to="/exams">Exams</Link>
          <Link to="/flightplans">Flight plans</Link>
          <Link to="/charts">Airport charts</Link>
          <Link to="/elibrary">eLibrary</Link>
          <Link to="/badges">Badges</Link>
          <Link to="/account">My account</Link>
        </nav>
      </section>
    </main>
  );
}
