import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createPlayTicket } from "@/lib/play.functions";

export const Route = createFileRoute("/_authenticated/play")({
  head: () => ({ meta: [{ title: "Play — ATC365" }, { name: "description", content: "Join the ATC365 Roblox server." }] }),
  component: PlayPage,
});

function PlayPage() {
  const createTicket = useServerFn(createPlayTicket);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function joinServer() {
    setBusy(true);
    setError("");
    try {
      const result = await createTicket({ data: {} });
      window.location.assign(`/api/play?ticket=${encodeURIComponent(result.ticket)}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not verify your Play access.");
      setBusy(false);
    }
  }

  return (
    <main className="portal-main play-main">
      <section className="play-card">
        <p className="portal-eyebrow">ATC365 · Roblox</p>
        <h1>Play</h1>
        <p className="play-description">
          Join the ATC365 private server and take to the skies with the community.
        </p>
        <div className="play-requirements">
          <h2>Access requirements</h2>
          <ul>
            <li>Pass the ATPL exam.</li>
            <li>Have the ATC365 role in the ATC365 Discord server.</li>
          </ul>
        </div>
        <Button className="play-join-button" onClick={joinServer} disabled={busy}>
          {busy ? "Verifying access…" : "Play on Roblox"}
        </Button>
        {error && <p className="play-error" role="alert">{error}</p>}
        <p className="play-footnote">Your eligibility is checked each time you join.</p>
      </section>
    </main>
  );
}
