import { useState } from "react";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function DiscordSignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function continueWithDiscord() {
    setBusy(true);
    setError(null);
    try {
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "discord",
        options: {
          redirectTo: `${window.location.origin}${new URLSearchParams(window.location.search).get("next") === "/welcome" ? "/welcome" : "/home"}`,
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
    <AuthShell
      title="Welcome back!"
      subtitle="Please login with Discord to continue"
    >
      <div className="mx-auto flex w-full max-w-sm flex-col gap-4">
        <Button type="button" className="discord-login-button w-full" disabled={busy} onClick={continueWithDiscord}>
          {busy ? "Connecting to Discord…" : "Login with Discord"}
        </Button>
        {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
      </div>
    </AuthShell>
  );
}
