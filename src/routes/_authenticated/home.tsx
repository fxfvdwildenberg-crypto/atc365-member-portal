import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "ATC365" },
      { name: "description", content: "ATC365 member dashboard." },
    ],
  }),
  component: Home,
});

function Home() {
  const [discordConnected, setDiscordConnected] = useState(false);
  const [discordBusy, setDiscordBusy] = useState(false);
  const [discordError, setDiscordError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function checkDiscordConnection() {
      const { data, error } = await supabase.auth.getUser();
      if (!active || error || !data.user) return;
      setDiscordConnected(
        (data.user.identities ?? []).some((identity) => identity.provider === "discord"),
      );
    }
    void checkDiscordConnection();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setDiscordConnected(
        (session?.user.identities ?? []).some((identity) => identity.provider === "discord"),
      );
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function connectDiscord() {
    setDiscordBusy(true);
    setDiscordError(null);
    const { error } = await supabase.auth.linkIdentity({
      provider: "discord",
      options: { redirectTo: window.location.origin + "/home" },
    });
    if (error) {
      setDiscordError(error.message);
      setDiscordBusy(false);
    }
  }

  return (
    <main className="portal-main">
      <section className="portal-welcome">
        <p className="portal-eyebrow">MEMBER AREA</p>
        <h1>Welcome to ATC365</h1>
      </section>

      <section className="portal-dashboard-grid">
        <article className="portal-card portal-exam-card">
          <p className="portal-card-kicker">TRAINING</p>
          <h2>Pilot Exam</h2>
          <p>Test your aviation knowledge with questions across the ATPL subjects.</p>
          <Button asChild className="mt-5"><Link to="/exam">Start exam</Link></Button>
        </article>

        <article className="portal-card">
          <p className="portal-card-kicker">ACCOUNT</p>
          <h2>Discord</h2>
          <p>
            {discordConnected
              ? "Your Discord account is connected to your ATC365 member account."
              : "Connect your Discord account so ATC365 can verify which server member passed the exam."}
          </p>
          <Button
            className="mt-5"
            variant={discordConnected ? "outline" : "default"}
            onClick={connectDiscord}
            disabled={discordConnected || discordBusy}
          >
            {discordConnected ? "Discord connected" : discordBusy ? "Connecting…" : "Connect Discord"}
          </Button>
          {discordError && <p className="mt-3 text-sm text-destructive">{discordError}</p>}
        </article>
      </section>
    </main>
  );
}
