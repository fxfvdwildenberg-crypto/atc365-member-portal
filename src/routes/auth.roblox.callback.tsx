import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { completeRobloxOAuth } from "@/lib/roblox.oauth.functions";

export const Route = createFileRoute("/auth/roblox/callback")({
  ssr: false,
  head: () => ({ meta: [{ title: "Connecting Roblox — ATC365" }] }),
  component: RobloxOAuthCallback,
});

function RobloxOAuthCallback() {
  const complete = useServerFn(completeRobloxOAuth);
  const [message, setMessage] = useState("Completing your Roblox connection…");

  useEffect(() => {
    let active = true;
    async function finish() {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const state = params.get("state");
      const providerError = params.get("error");
      const returnCandidate = window.sessionStorage.getItem("atc365.roblox.returnTo");
      const returnTo = returnCandidate === "/account" ? "/account" : "/welcome";
      try {
        if (providerError) throw new Error("Roblox authorization was cancelled.");
        if (!code || !state) throw new Error("Roblox returned an incomplete authorization response.");
        const linked = await complete({ data: { code, state } });
        window.sessionStorage.setItem("atc365.roblox.linked", linked.username);
        window.sessionStorage.removeItem("atc365.roblox.returnTo");
        if (active) setMessage("Connected @" + linked.username + ". Returning to ATC365…");
        window.location.replace(returnTo);
      } catch (error) {
        const detail = error instanceof Error ? error.message : "Could not connect your Roblox account.";
        window.sessionStorage.setItem("atc365.roblox.error", detail);
        window.sessionStorage.removeItem("atc365.roblox.returnTo");
        if (active) setMessage(detail);
        window.setTimeout(() => window.location.replace(returnTo), 1800);
      }
    }
    void finish();
    return () => { active = false; };
  }, [complete]);

  return (
    <main className="portal-shell grid min-h-screen place-items-center px-5">
      <section className="portal-card w-full max-w-lg text-center">
        <p className="portal-card-kicker">ROBLOX ACCOUNT LINKING</p>
        <h1 className="welcome-title">Connecting your account</h1>
        <p className="welcome-copy mt-4" role="status">{message}</p>
      </section>
    </main>
  );
}
