import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { beginRobloxOAuth, completeRobloxOAuth } from "@/lib/roblox.oauth.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/welcome")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
  },
  head: () => ({ meta: [{ title: "Welcome — ATC365" }] }),
  component: WelcomePage,
});

const steps = [
  { title: "Welcome to ATC365", label: "WELCOME" },
  { title: "Your profile", label: "PROFILE SETUP" },
  { title: "Connect Roblox", label: "ROBLOX LINK" },
  { title: "You're ready", label: "COMPLETE" },
];

const countries = [
  "Netherlands", "Belgium", "Germany", "United Kingdom", "United States",
  "Canada", "Australia", "France", "Spain", "Other",
];

function WelcomePage() {
  const navigate = useNavigate();
  const startRobloxOAuth = useServerFn(beginRobloxOAuth);
  const finishRobloxOAuth = useServerFn(completeRobloxOAuth);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [country, setCountry] = useState("Netherlands");
  const [discordName, setDiscordName] = useState("your Discord account");
  const [atcId, setAtcId] = useState("");
  const [robloxUsername, setRobloxUsername] = useState("");
  const [robloxBusy, setRobloxBusy] = useState(false);
  const [robloxMessage, setRobloxMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) { if (active) setLoading(false); return; }
      const { data: profile, error: profileError } = await supabase.from("profiles")
        .select("atc_id,discord_username,country,roblox_username")
        .eq("id", auth.user.id).maybeSingle();
      if (!active) return;
      if (profileError) setError("Your profile could not be loaded. Please refresh the page.");
      if (profile) {
        setAtcId(profile.atc_id);
        setDiscordName(profile.discord_username || auth.user.email || "your Discord account");
        setCountry(profile.country || "Netherlands");
        setRobloxUsername(profile.roblox_username || "");
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");
    const oauthError = params.get("error");
    if (oauthError) {
      setRobloxMessage("Roblox connection was cancelled or declined. You can try again.");
      window.history.replaceState({}, "", window.location.pathname);
      return;
    }
    if (!code || !state) return;

    window.history.replaceState({}, "", window.location.pathname);
    setRobloxBusy(true);
    setRobloxMessage("Finishing your Roblox connection…");
    void finishRobloxOAuth({ data: { code, state } })
      .then((result) => {
        setRobloxUsername(result.username);
        setRobloxMessage(`Roblox account @${result.username} connected successfully.`);
      })
      .catch((err) => {
        setRobloxMessage(err instanceof Error ? err.message : "Could not connect your Roblox account. Please try again.");
      })
      .finally(() => setRobloxBusy(false));
  }, [finishRobloxOAuth]);

  async function connectRoblox() {
    setRobloxBusy(true);
    setRobloxMessage("");
    try {
      const result = await startRobloxOAuth({ data: {} });
      window.location.assign(result.authorizationUrl);
    } catch (err) {
      setRobloxMessage(err instanceof Error ? err.message : "Could not start Roblox connection.");
      setRobloxBusy(false);
    }
  }

  async function saveCountry() {
    setSaving(true);
    setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Your session expired. Please log in again.");
      const { data, error: updateError } = await supabase.from("profiles")
        .update({ country })
        .eq("id", auth.user.id)
        .select("id")
        .maybeSingle();
      if (updateError) throw updateError;
      if (!data) throw new Error("Your country was not saved. Please log out and back in, then try again.");
      setStep(2);
    } catch (err) {
      console.error("[ATC365 onboarding] Country save failed:", err);
      setError(err instanceof Error ? err.message : "Could not save your country. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <main className="portal-shell grid min-h-screen place-items-center"><p>Loading your account…</p></main>;

  return (
    <main className="portal-shell min-h-screen">
      <header className="portal-nav">
        <div className="portal-nav-inner">
          <Link to="/home" className="portal-brand" aria-label="ATC365 home">
            <img src="/2_20261220_154729_0001.png" alt="ATC365" />
          </Link>
          <span className="text-sm text-white/75">Welcome, {discordName}</span>
        </div>
      </header>

      <div className="portal-main welcome-main">
        <div className="mb-6 flex items-center justify-between gap-3 text-xs font-semibold tracking-widest text-white/65">
          <span>MEMBER ONBOARDING</span><span>{step + 1} / {steps.length}</span>
        </div>
        <div className="mb-8 h-1 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-[#668df0] transition-all duration-300" style={{ width: ((step + 1) / steps.length * 100) + "%" }} />
        </div>

        <section className="portal-card welcome-card">
          <p className="portal-card-kicker">{steps[step].label}</p>
          <h1 className="welcome-title">{steps[step].title}</h1>

          {step === 0 && <div className="mt-5 space-y-4">
            <p className="welcome-copy">Welcome aboard. ATC365 is a community focused on realistic air traffic control and flight operations in Pilot Training Flight Simulator.</p>
            <p className="welcome-copy">We'll quickly set up your member profile before you enter the portal.</p>
          </div>}

          {step === 1 && <div className="mt-6 space-y-5">
            <div className="welcome-info">
              <span className="welcome-field-label">YOUR ATC365 ID</span>
              <strong className="welcome-atc-id">{atcId || "Loading…"}</strong>
            </div>
            <div className="grid gap-2">
              <label htmlFor="country" className="welcome-label">Country / region</label>
              <select id="country" value={country} onChange={(event) => setCountry(event.target.value)} className="welcome-select">
                {countries.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
              <p className="welcome-hint">You can change this later in your account settings.</p>
            </div>
          </div>}

          {step === 2 && <div className="mt-6 space-y-5">
            {robloxUsername ? <div className="welcome-info">
              <strong>Roblox account connected</strong>
              <p className="welcome-copy mt-1">@{robloxUsername}</p>
            </div> : <div className="space-y-4">
              <p className="welcome-copy">Connect your Roblox account to show your username on your ATC365 profile. You'll securely sign in on Roblox and approve the connection. ATC365 never asks for your Roblox password.</p>
              <Button type="button" disabled={robloxBusy} onClick={() => void connectRoblox()}>
                {robloxBusy ? "Connecting…" : "Connect with Roblox"}
              </Button>
            </div>}
            {robloxMessage && <p role="status" className="welcome-hint">{robloxMessage}</p>}
          </div>}

          {step === 3 && <div className="mt-6 space-y-3">
            <p className="welcome-copy">Your member profile is set up. You can now explore the ATC365 portal.</p>
            <Link to="/home" className="welcome-link"><strong>Dashboard</strong><span>Open your member dashboard.</span></Link>
            <Link to="/account" className="welcome-link"><strong>Your account</strong><span>Manage your profile and connected accounts.</span></Link>
            <Link to="/atc-exam" className="welcome-link"><strong>ATC exam</strong><span>Learn more about becoming an ATC.</span></Link>
          </div>}

          {error && <p role="alert" className="welcome-error">{error}</p>}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            <Button type="button" variant="outline" disabled={step === 0 || saving || robloxBusy} onClick={() => { setError(""); setStep((current) => Math.max(0, current - 1)); }}>Back</Button>
            {step < 3 ? <Button type="button" disabled={saving || robloxBusy || (step === 1 && !country)} onClick={() => step === 1 ? void saveCountry() : setStep((current) => Math.min(3, current + 1))}>{saving ? "Saving…" : "Continue"}</Button> : <Button type="button" onClick={() => navigate({ to: "/home", replace: true })}>Enter ATC365</Button>}
          </div>
          {step === 2 && !robloxUsername && <p className="mt-3 text-center text-xs text-slate-500">You can skip this and connect Roblox later in Account.</p>}
        </section>
      </div>
    </main>
  );
}
