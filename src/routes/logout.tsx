import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/logout")({
  ssr: false,
  head: () => ({ meta: [{ title: "Log out — ATC365" }] }),
  component: LogoutPage,
});

function LogoutPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    setBusy(true);
    setError("");
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setError("We couldn't log you out. Please try again.");
      setBusy(false);
      return;
    }
    setComplete(true);
    setBusy(false);
  }

  return (
    <main className="portal-shell atc365-logout-page">
      <section className="atc365-logout-card">
        <img src="/atc365-logo.svg" alt="ATC365" />
        <p className="atc365-home-eyebrow">MEMBER PORTAL</p>
        <h1>{complete ? "You are logged out" : "Log out of ATC365?"}</h1>
        <p>{complete ? "Your ATC365 session has ended." : "Are you sure you want to end your current session?"}</p>
        {error && <p role="alert" className="welcome-error">{error}</p>}
        {complete ? (
          <Link to="/login" className="atc365-logout-button">Return to login</Link>
        ) : (
          <div className="atc365-logout-actions">
            <Link to="/home" className="atc365-logout-secondary">Cancel</Link>
            <button type="button" className="atc365-logout-button" disabled={busy} onClick={() => void handleLogout()}>
              {busy ? "Logging out…" : "Log out"}
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
