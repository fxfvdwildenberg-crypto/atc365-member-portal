import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getOrCreateRobloxVerificationCode, verifyAndLinkRoblox } from "@/lib/roblox.functions";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/welcome")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login", search: { next: "/welcome" } });

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("onboarding_completed")
      .eq("id", data.user.id)
      .maybeSingle();

    if (!profileError && profile?.onboarding_completed) {
      throw redirect({ to: "/home", replace: true });
    }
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

const tutorialPages = [
  { title: "Dashboard", path: "/home", description: "Your starting point in ATC365. From here you can see the main member sections and quickly access exams, resources and your achievements." },
  { title: "Your account", path: "/account", description: "Manage your member profile, display name, biography and connected Roblox account. You can also view and share your public member profile." },
  { title: "Pilot Exam", path: "/exam", description: "The first required assessment. It checks your aviation and pilot knowledge. You must pass this exam before the ATC Exam becomes available." },
  { title: "ATC Exam", path: "/atc-exam", description: "The controller knowledge assessment. It covers ATC topics such as phraseology, clearances, separation and traffic management. You can access it after passing the Pilot Exam." },
  { title: "Charts", path: "/charts", description: "Find airport charts by airport, ICAO code or chart type, including procedures and ground charts." },
  { title: "eLibrary", path: "/elibrary", description: "Browse and download ATC365 documents, guides and other learning resources." },
  { title: "Play", path: "/play", description: "Open the ATC365 Roblox server access page. Access requirements are checked before you join." },
  { title: "Badges", path: "/badges", description: "Track your ATC365 achievements, membership badges and exam milestones." },
] as const;

const countries = [
  "Netherlands", "Belgium", "Germany", "United Kingdom", "United States",
  "Canada", "Australia", "France", "Spain", "Other",
];

function WelcomePage() {
  const navigate = useNavigate();
  const verifyRoblox = useServerFn(verifyAndLinkRoblox);
  const getRobloxCode = useServerFn(getOrCreateRobloxVerificationCode);
  const [step, setStep] = useState(0);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [country, setCountry] = useState("Netherlands");
  const [discordName, setDiscordName] = useState("your Discord account");
  const [atcId, setAtcId] = useState("");
  const [robloxUsername, setRobloxUsername] = useState("");
  const [robloxBusy, setRobloxBusy] = useState(false);
  const [robloxConnected, setRobloxConnected] = useState(false);
  const [robloxMessage, setRobloxMessage] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) { if (active) setLoading(false); return; }
      const { data: profile, error: profileError } = await supabase.from("profiles")
        .select("atc_id,discord_username,country,roblox_username,roblox_verification_code,pending_roblox_username,pending_roblox_user_id,onboarding_completed")
        .eq("id", auth.user.id).maybeSingle();
      if (!active) return;
      if (profileError) setError("Your profile could not be loaded. Please refresh the page.");
      if (profile) {
        setAtcId(profile.atc_id);
        setDiscordName(profile.discord_username || "your Discord account");
        setCountry(profile.country || "Netherlands");
        setRobloxUsername(profile.roblox_username || profile.pending_roblox_username || "");
        setRobloxConnected(Boolean(profile.roblox_username));
        setVerificationCode(profile.roblox_verification_code || "");
      }
      setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, []);

  async function loadRobloxCode(forceNew = false) {
    const username = robloxUsername.trim();
    if (!username) { setRobloxMessage("Enter your Roblox username first."); return; }
    setRobloxBusy(true);
    setRobloxMessage("Saving your permanent verification code…");
    try {
      const result = await getRobloxCode({ data: { username, forceNew } });
      setVerificationCode(result.code);
      setRobloxUsername(result.username);
      setRobloxMessage("Your code is saved to your ATC365 account.");
    } catch (err) {
      setRobloxMessage(err instanceof Error ? err.message : "Could not create your verification code.");
    } finally { setRobloxBusy(false); }
  }
  async function connectRoblox() {
    const username = robloxUsername.trim();
    if (!username) {
      setRobloxMessage("Enter your Roblox username first.");
      return;
    }
    setRobloxBusy(true);
    setRobloxMessage("Checking your Roblox profile…");
    try {
      const result = await verifyRoblox({ data: { username } });
      setRobloxUsername(result.username);
      setRobloxConnected(true);
      setRobloxMessage(`Roblox account @${result.username} connected successfully.`);
    } catch (err) {
      setRobloxMessage(err instanceof Error ? err.message : "Could not verify your Roblox account. Please try again.");
    } finally {
      setRobloxBusy(false);
    }
  }

  async function finishOnboarding() {
    setSaving(true);
    setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Your session expired. Please log in again.");
      const { data, error: updateError } = await supabase
        .from("profiles")
        .update({ onboarding_completed: true })
        .eq("id", auth.user.id)
        .select("id")
        .maybeSingle();
      if (updateError) throw updateError;
      if (!data) throw new Error("Your onboarding status could not be saved. Please try again.");
      await navigate({ to: "/home", replace: true });
    } catch (err) {
      console.error("[ATC365 onboarding] Completion failed:", err);
      setError(err instanceof Error ? err.message : "Could not finish onboarding. Please try again.");
    } finally {
      setSaving(false);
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
            {robloxConnected ? <div className="welcome-info">
              <strong>Roblox account connected</strong>
              <p className="welcome-copy mt-1">@{robloxUsername}</p>
            </div> : <div className="space-y-4">
              <p className="text-xs text-white/55">We are waiting till Roblox accepts our OAuth permission request, please be patient so we can get an easier Roblox connection system.</p>
              <p className="welcome-copy">Enter your Roblox username. We'll give you a one-time code to put in the About section of your Roblox profile. Once it is saved, ATC365 can verify that you own the account.</p>
              <div className="grid gap-2">
                <label htmlFor="roblox-username" className="welcome-label">Roblox username</label>
                <input id="roblox-username" name="roblox-username" type="text" autoComplete="off" spellCheck={false} value={robloxUsername} onChange={(event) => { setRobloxUsername(event.target.value); setVerificationCode(""); setRobloxMessage(""); }} onBlur={() => { if (robloxUsername.trim() && !verificationCode) void loadRobloxCode(false); }} placeholder="Enter your Roblox username" className="welcome-select" disabled={robloxBusy} />
              </div>
              <div className="welcome-info space-y-2">
                <span className="welcome-field-label">YOUR VERIFICATION CODE</span>
                <strong className="welcome-atc-id select-all">{verificationCode || "Enter your username first"}</strong>
                <p className="welcome-hint">This 4-digit code is saved to your ATC365 account and stays the same after refresh or login. Put it in your Roblox profile's About section.</p>
                <button type="button" disabled={!robloxUsername.trim() || robloxBusy} className="text-sm font-semibold text-blue-700 underline disabled:opacity-50" onClick={() => void loadRobloxCode(true)}>Generate a new code</button>
              </div>
              <Button type="button" disabled={robloxBusy || !robloxUsername.trim() || !verificationCode} onClick={() => void connectRoblox()}>
                {robloxBusy ? "Verifying…" : "Verify Roblox account"}
              </Button>
            </div>}
            {robloxMessage && <p role="status" className="welcome-hint">{robloxMessage}</p>}
          </div>}

          {step === 3 && <div className="mt-6 space-y-5">
            <p className="welcome-copy">Your account is ready! Let's take a quick guided tour of the portal. Each stop explains what the page is for. Open it in a new tab to explore while keeping this tutorial open.</p>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-slate-900">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold tracking-widest text-slate-500">PORTAL TOUR</span>
                <span className="text-xs font-medium text-slate-500">{tutorialStep + 1} / {tutorialPages.length}</span>
              </div>
              <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-slate-200">
                <div className="h-full rounded-full bg-[#668df0] transition-all" style={{ width: ((tutorialStep + 1) / tutorialPages.length * 100) + "%" }} />
              </div>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">Stop {tutorialStep + 1}</p>
              <h2 className="mt-2 text-2xl font-semibold">{tutorialPages[tutorialStep].title}</h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">{tutorialPages[tutorialStep].description}</p>
              <a href={tutorialPages[tutorialStep].path} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700">
                Open {tutorialPages[tutorialStep].title} <span className="ml-2" aria-hidden="true">↗</span>
              </a>
            </div>
            <p className="text-xs text-slate-500">Tip: this tutorial stays open in the current tab while the page opens separately.</p>
          </div>}

          {error && <p role="alert" className="welcome-error">{error}</p>}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            <Button type="button" variant="outline" disabled={step === 0 || saving || robloxBusy} onClick={() => { setError(""); setStep((current) => Math.max(0, current - 1)); }}>Back</Button>
            {step < 3 ? <Button type="button" disabled={saving || robloxBusy || (step === 1 && !country) || (step === 2 && !robloxConnected)} onClick={() => step === 1 ? void saveCountry() : setStep((current) => Math.min(3, current + 1))}>{saving ? "Saving…" : "Continue"}</Button> : <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={tutorialStep === 0} onClick={() => setTutorialStep((current) => Math.max(0, current - 1))}>Previous page</Button>
              {tutorialStep < tutorialPages.length - 1
                ? <Button type="button" onClick={() => setTutorialStep((current) => Math.min(tutorialPages.length - 1, current + 1))}>Next page</Button>
                : <Button type="button" disabled={saving} onClick={() => void finishOnboarding()}>{saving ? "Finishing…" : "Finish tour · Enter ATC365"}</Button>}
            </div>}
          </div>
          {step === 2 && !robloxConnected && <p className="mt-3 text-center text-xs text-slate-500">Connecting your Roblox account is required to continue. You must verify that you own the account.</p>}
        </section>
      </div>
    </main>
  );
}
