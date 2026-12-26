import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { beginRobloxOAuth } from "@/lib/roblox.oauth.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/welcome")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login", search: { next: "/welcome" } });
    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("onboarding_completed").eq("id", data.user.id).maybeSingle();
    if (!profileError && profile?.onboarding_completed) throw redirect({ to: "/home", replace: true });
  },
  head: () => ({ meta: [{ title: "Welcome — ATC365" }] }),
  component: WelcomePage,
});

const tutorialPages = [
  { title: "Dashboard", path: "/home", description: "Your starting point for ATC365." },
  { title: "Your account", path: "/account", description: "Manage your member profile and connected accounts." },
  { title: "Pilot Exam", path: "/exam", description: "Complete the pilot assessment before the ATC Exam." },
  { title: "ATC Exam", path: "/atc-exam", description: "Test your controller knowledge and phraseology." },
  { title: "Charts", path: "/charts", description: "Find airport charts and procedures." },
  { title: "Documents", path: "/elibrary", description: "Browse ATC365 guides and learning resources." },
  { title: "Play", path: "/play", description: "Open the ATC365 PTFS access page." },
  { title: "Badges", path: "/badges", description: "View your ATC365 achievements." },
] as const;

const countries = ["Netherlands", "Belgium", "Germany", "United Kingdom", "United States", "Canada", "Australia", "France", "Spain", "Other"];

function WelcomePage() {
  const navigate = useNavigate();
  const startRobloxOAuth = useServerFn(beginRobloxOAuth);
  const [step, setStep] = useState(0);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [robloxBusy, setRobloxBusy] = useState(false);
  const [country, setCountry] = useState("Netherlands");
  const [discordName, setDiscordName] = useState("your Discord account");
  const [atcId, setAtcId] = useState("");
  const [robloxUsername, setRobloxUsername] = useState("");
  const [robloxConnected, setRobloxConnected] = useState(false);
  const [robloxMessage, setRobloxMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) { if (active) setLoading(false); return; }
      const { data: profile, error: profileError } = await supabase.from("profiles")
        .select("atc_id,discord_username,country,roblox_username,onboarding_completed")
        .eq("id", auth.user.id).maybeSingle();
      if (!active) return;
      if (profileError) setError("Your profile could not be loaded. Please refresh the page.");
      if (profile) {
        setAtcId(profile.atc_id || "");
        setDiscordName(profile.discord_username || "your Discord account");
        setCountry(profile.country || "Netherlands");
        setRobloxUsername(profile.roblox_username || "");
        setRobloxConnected(Boolean(profile.roblox_username));
      }
      const linked = window.sessionStorage.getItem("atc365.roblox.linked");
      const linkError = window.sessionStorage.getItem("atc365.roblox.error");
      if (linked) {
        setRobloxUsername(linked);
        setRobloxConnected(true);
        setRobloxMessage("Roblox account @" + linked + " connected successfully.");
        window.sessionStorage.removeItem("atc365.roblox.linked");
      }
      if (linkError) {
        setRobloxMessage(linkError);
        window.sessionStorage.removeItem("atc365.roblox.error");
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  async function connectRoblox() {
    setRobloxBusy(true);
    setRobloxMessage("");
    setError("");
    try {
      window.sessionStorage.setItem("atc365.roblox.returnTo", "/welcome");
      const result = await startRobloxOAuth({ data: {} });
      window.location.assign(result.authorizationUrl);
    } catch (err) {
      window.sessionStorage.removeItem("atc365.roblox.returnTo");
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
        .update({ country }).eq("id", auth.user.id).select("id").maybeSingle();
      if (updateError) throw updateError;
      if (!data) throw new Error("Your country could not be saved. Please try again.");
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your country.");
    } finally { setSaving(false); }
  }

  async function finishOnboarding() {
    setSaving(true);
    setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Your session expired. Please log in again.");
      const { data, error: updateError } = await supabase.from("profiles")
        .update({ onboarding_completed: true }).eq("id", auth.user.id).select("id").maybeSingle();
      if (updateError) throw updateError;
      if (!data) throw new Error("Your onboarding status could not be saved. Please try again.");
      await navigate({ to: "/home", replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not finish onboarding.");
    } finally { setSaving(false); }
  }

  if (loading) return <main className="portal-shell grid min-h-screen place-items-center"><p>Loading your account…</p></main>;

  return (
    <main className="portal-shell welcome-page">
      <header className="portal-nav">
        <div className="portal-nav-inner">
          <Link to="/home" className="portal-brand" aria-label="ATC365 home"><img src="/2_20261220_154729_0001.png" alt="ATC365" /></Link>
          <span className="text-sm text-white/75">Welcome, {discordName}</span>
        </div>
      </header>
      <div className="portal-main welcome-main">
        <div className="welcome-progress-label"><span>MEMBER ONBOARDING</span><span>{step + 1} / 4</span></div>
        <div className="welcome-progress"><span style={{ width: ((step + 1) / 4 * 100) + "%" }} /></div>
        <section className="portal-card welcome-card">
          {step === 0 && <>
            <p className="portal-card-kicker">WELCOME</p>
            <h1 className="welcome-title">Welcome to ATC365</h1>
            <p className="welcome-copy">Set up your member account and connect your Roblox profile to get started.</p>
          </>}
          {step === 1 && <>
            <p className="portal-card-kicker">PROFILE SETUP</p>
            <h1 className="welcome-title">Your profile</h1>
            <div className="welcome-info"><span className="welcome-field-label">YOUR ATC365 ID</span><strong className="welcome-atc-id">{atcId || "Loading…"}</strong></div>
            <div className="grid gap-2 mt-5">
              <label htmlFor="country" className="welcome-label">Country / region</label>
              <select id="country" value={country} onChange={(event) => setCountry(event.target.value)} className="welcome-select">
                {countries.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
          </>}
          {step === 2 && <>
            <p className="portal-card-kicker">ROBLOX CONNECTION</p>
            <h1 className="welcome-title">Connect Roblox</h1>
            {robloxConnected ? <div className="welcome-info mt-5"><strong>Roblox connected</strong><p className="welcome-copy mt-1">@{robloxUsername}</p></div> : <>
              <p className="welcome-copy mt-4">Connect the Roblox account you use in PTFS. ATC365 will receive your public Roblox profile details through Roblox authorization.</p>
              <Button type="button" className="mt-5 w-full" disabled={robloxBusy} onClick={() => void connectRoblox()}>{robloxBusy ? "Redirecting to Roblox…" : "Connect with Roblox"}</Button>
            </>}
            {robloxMessage && <p role="status" className="welcome-hint mt-4">{robloxMessage}</p>}
          </>}
          {step === 3 && <>
            <p className="portal-card-kicker">COMPLETE</p>
            <h1 className="welcome-title">You're ready</h1>
            <p className="welcome-copy mt-3">Take a quick look around the ATC365 member portal.</p>
            <div className="welcome-tour">
              <div className="welcome-tour-top"><span>{tutorialPages[tutorialStep].title}</span><span>{tutorialStep + 1} / {tutorialPages.length}</span></div>
              <p>{tutorialPages[tutorialStep].description}</p>
              <a href={tutorialPages[tutorialStep].path} target="_blank" rel="noreferrer">Open {tutorialPages[tutorialStep].title} ↗</a>
            </div>
          </>}
          {error && <p role="alert" className="welcome-error">{error}</p>}
          <div className="welcome-controls">
            <Button type="button" variant="outline" disabled={step === 0 || saving || robloxBusy} onClick={() => { setError(""); setStep(value => Math.max(0, value - 1)); }}>Back</Button>
            {step < 2 ? <Button type="button" disabled={saving} onClick={() => step === 1 ? void saveCountry() : setStep(1)}>{saving ? "Saving…" : "Continue"}</Button>
              : step === 2 ? <Button type="button" disabled={!robloxConnected || saving || robloxBusy} onClick={() => setStep(3)}>Continue</Button>
              : <div className="welcome-tour-controls">
                <Button type="button" variant="outline" disabled={tutorialStep === 0} onClick={() => setTutorialStep(value => Math.max(0, value - 1))}>Previous</Button>
                {tutorialStep < tutorialPages.length - 1
                  ? <Button type="button" onClick={() => setTutorialStep(value => Math.min(tutorialPages.length - 1, value + 1))}>Next</Button>
                  : <Button type="button" disabled={saving} onClick={() => void finishOnboarding()}>{saving ? "Finishing…" : "Finish · Enter ATC365"}</Button>}
              </div>}
          </div>
        </section>
      </div>
    </main>
  );
}
