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
  const [discordUsername, setDiscordUsername] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadDiscordAccount() {
      const { data, error } = await supabase.auth.getUser();
      if (!active || error || !data.user) return;
      const identity = (data.user.identities ?? []).find((item) => item.provider === "discord");
      const identityData = identity?.identity_data as Record<string, unknown> | undefined;
      const username = identityData?.global_name ?? identityData?.username ?? identityData?.name;
      setDiscordUsername(typeof username === "string" ? username : "Connected");
    }
    void loadDiscordAccount();
    return () => { active = false; };
  }, []);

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
          <h2>Discord account</h2>
          <p>
            {discordUsername
              ? `Signed in with Discord as ${discordUsername}. Your Discord identity is linked to this ATC365 account.`
              : "Your Discord sign-in is active for this ATC365 account."}
          </p>
        </article>
      </section>
    </main>
  );
}
