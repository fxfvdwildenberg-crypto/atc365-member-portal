import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function DiscordSignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function continueWithDiscord() {
    setBusy(true);
    setError(null);
    try {
      const next = new URLSearchParams(window.location.search).get("next");
      const redirectPath = next?.startsWith("/") && !next.startsWith("//") ? next : "/home";
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "discord",
        options: {
          redirectTo: `${window.location.origin}${redirectPath}`,
          scopes: "identify",
        },
      });
      if (authError) throw authError;
    } catch (err) {
      console.error("[ATC365 auth] Discord sign-in failed:", err);
      setError(err instanceof Error ? err.message : "Could not start Discord sign-in. Please try again.");
      setBusy(false);
    }
  }

  return (
    <main className="atc365-login-page">
      <div className="atc365-login-photo"><img src="/Screenshot_2026-09-24_144533.png" alt="Aircraft in flight" /></div>
      <section className="atc365-login-panel">
        <div className="atc365-home-simple-welcome"><h1>Welcome to ATC365</h1><p>Sign in to continue</p></div>
        <img className="atc365-home-simple-logo" src="/2_20261220_154729_0001.png" alt="ATC365" />
        <div className="atc365-home-simple-actions">
          <Button type="button" className="discord-login-button" disabled={busy} onClick={continueWithDiscord}>
            {busy ? "Connecting to Discord…" : "Connect with Discord"}
          </Button>
        </div>
        {error && <p role="alert" className="atc365-login-error">{error}</p>}
        <footer className="atc365-home-simple-legal">
          <span>© ATC365 2026</span>
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/terms-of-use">Terms of Use</Link>
        </footer>
      </section>
    </main>
  );
}
