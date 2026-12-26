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
      <header className="play-heading">
        <div className="atc365-home-eyebrow">ATC365 · FLIGHT OPERATIONS</div>
        <h1>Ready to fly?</h1>
        <p>Join the ATC365 private server and take part in the next session.</p>
      </header>

      <div className="play-layout">
        <section className="play-launch-card">
          <div className="play-launch-label">PRIVATE SERVER ACCESS</div>
          <h2>Enter the ATC365 server</h2>
          <p>Continue to Roblox through the secure ATC365 access check. Your account permissions are checked automatically.</p>
          <Button className="play-join-button" onClick={joinServer} disabled={busy}>
            {busy ? "Verifying access…" : "Play on Roblox"}
          </Button>
          {error && <p className="play-error" role="alert">{error}</p>}
          <p className="play-footnote">You will be redirected to Roblox after access is approved.</p>
        </section>

        <aside className="play-requirements-card">
          <h2>Access requirements</h2>
          <div className="play-requirement-row"><span>01</span><div><strong>ATPL exam</strong><p>Pass the ATPL exam on the ATC365 portal.</p></div></div>
          <div className="play-requirement-row"><span>02</span><div><strong>Verified Discord role</strong><p>Have the ATC365 role in the official Discord server.</p></div></div>
          <div className="play-access-note">Access is verified each time you join.</div>
        </aside>
      </div>
    </main>
  );
}
