import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/logout")({
  ssr: false,
  head: () => ({ meta: [{ title: "Log out — ATC365" }] }),
  component: LogoutPage,
});

function LogoutPage() {
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function handleLogout() {
      const { error: signOutError } = await supabase.auth.signOut();
      if (!active) return;
      if (signOutError) {
        setError("We couldn't log you out. Please try again.");
        return;
      }
      setComplete(true);
    }
    void handleLogout();
    return () => { active = false; };
  }, []);

  return (
    <main className="portal-shell atc365-logout-page">
      <section className="atc365-logout-card">
        <img src="/2_20261220_154729_0001.png" alt="ATC365" />
        <p className="atc365-home-eyebrow">MEMBER PORTAL</p>
        <h1>{complete ? "You are logged out" : error ? "Logout failed" : "Logging out…"}</h1>
        <p>{complete ? "Your ATC365 session has ended." : error || "Ending your session…"}</p>
        {complete && <Link to="/login" className="atc365-logout-button">Return to login</Link>}
        {error && <Link to="/login" className="atc365-logout-button">Back to login</Link>}
      </section>
    </main>
  );
}
