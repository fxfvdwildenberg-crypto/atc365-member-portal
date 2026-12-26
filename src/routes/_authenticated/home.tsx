import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "ATC365" }] }),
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
    return () => { active = false; };
  }, []);

  return (
    <main className="portal-main atc365-home-simple">
      <div className="atc365-home-simple-photo">
        <img src="/Screenshot_2026-09-24_144533.png" alt="Aircraft in flight" />
      </div>
      <section className="atc365-home-simple-panel" aria-label="ATC365 dashboards">
        <div className="atc365-home-simple-welcome">
          <h1>Hey, {username}</h1>
          <p>What do you want to do next?</p>
        </div>
        <img className="atc365-home-simple-logo" src="/2_20261220_154729_0001.png" alt="ATC365" />
        <nav className="atc365-home-simple-actions">
          <Link to="/pilot-dashboard">Pilot Dashboard</Link>
          <Link to="/atc-page">ATC Dashboard</Link>
          <Link to="/exams">Exams</Link>
          <Link to="/logout" className="atc365-home-simple-logout">Log out</Link>
        </nav>
        <footer className="atc365-home-simple-legal">
          <span>© ATC365 2026</span>
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/terms-of-use">Terms of Use</Link>
        </footer>
      </section>
    </main>
  );
}
