import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { verifyAndLinkRoblox } from "@/lib/roblox.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/welcome")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
  },
  head: () => ({ meta: [{ title: "Welcome to ATC365" }, { name: "description", content: "Set up your ATC365 member account." }] }),
  component: WelcomePage,
});

const steps = [
  { title: "Welcome to ATC365", eyebrow: "YOUR JOURNEY STARTS HERE" },
  { title: "Set up your profile", eyebrow: "STEP 01 · YOUR DETAILS" },
  { title: "Link your Roblox account", eyebrow: "STEP 02 · VERIFICATION" },
  { title: "Ready for departure", eyebrow: "STEP 03 · GET STARTED" },
];

function WelcomePage() {
  const navigate = useNavigate();
  const verifyRoblox = useServerFn(verifyAndLinkRoblox);
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [country, setCountry] = useState("Netherlands");
  const [discordName, setDiscordName] = useState("your Discord account");
  const [atcId, setAtcId] = useState("");
  const [robloxUsername, setRobloxUsername] = useState("");
  const [robloxCode, setRobloxCode] = useState("");
  const [robloxBusy, setRobloxBusy] = useState(false);
  const [robloxMessage, setRobloxMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data: profile } = await supabase.from("profiles")
        .select("atc_id,discord_username,country,roblox_username")
        .eq("id", auth.user.id).maybeSingle();
      if (!active) return;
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

  function generateCode() {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const value = Array.from(bytes, (byte) => (byte % 36).toString(36)).join("").toUpperCase();
    setRobloxCode("ATC365-" + value);
    setRobloxMessage("Add this code to your Roblox profile About section, save your profile, then verify below.");
  }

  async function linkRoblox() {
    if (!robloxUsername.trim() || !robloxCode) return;
    setRobloxBusy(true);
    setRobloxMessage("");
    try {
      const result = await verifyRoblox({ data: { username: robloxUsername.trim(), verificationCode: robloxCode } });
      setRobloxUsername(result.username);
      setRobloxCode("");
      setRobloxMessage("Roblox account linked successfully.");
    } catch (err) {
      setRobloxMessage(err instanceof Error ? err.message : "Could not verify this Roblox account.");
    } finally {
      setRobloxBusy(false);
    }
  }

  async function saveCountry() {
    setSaving(true);
    setError("");
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setError("Your session expired. Please log in again.");
      setSaving(false);
      return;
    }
    const { error: updateError } = await supabase.from("profiles")
      .update({ country })
      .eq("id", auth.user.id);
    setSaving(false);
    if (updateError) setError("Could not save your country. Please try again.");
    else setStep(2);
  }

  if (loading) return <main className="min-h-screen bg-white text-slate-900 grid place-items-center"><p>Loading your welcome setup…</p></main>;

  return (
    <main className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link to="/" className="flex items-center gap-3">
            <img src="/2_20261220_154729_0001.png" alt="ATC365" className="h-10 w-auto object-contain" />
            <span className="text-sm font-bold tracking-[0.18em] text-slate-700">MEMBER ONBOARDING</span>
          </Link>
          <span className="text-sm text-slate-500">Welcome, {discordName}</span>
        </div>
      </header>

      <div className="mx-auto max-w-3xl px-5 py-10 sm:py-16">
        <div className="mb-8">
          <div className="mb-3 flex items-center justify-between text-xs font-semibold tracking-wider text-slate-500">
            <span>ATC365 ONBOARDING</span><span>{step + 1} / {steps.length}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-sky-600 transition-all" style={{ width: ((step + 1) / steps.length * 100) + "%" }} />
          </div>
        </div>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <p className="mb-3 text-xs font-bold tracking-[0.2em] text-sky-700">{steps[step].eyebrow}</p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{steps[step].title}</h1>

          {step === 0 && <div className="mt-6 space-y-5">
            <p className="max-w-2xl text-base leading-7 text-slate-600">Welcome aboard. ATC365 is a community focused on realistic air traffic control and flight operations in Pilot Training Flight Simulator.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl bg-slate-50 p-4"><span className="text-xl">✈</span><h2 className="mt-2 font-semibold">Fly</h2><p className="mt-1 text-sm text-slate-500">Plan and complete flights.</p></div>
              <div className="rounded-2xl bg-slate-50 p-4"><span className="text-xl">◉</span><h2 className="mt-2 font-semibold">Control</h2><p className="mt-1 text-sm text-slate-500">Learn procedures and ATC phraseology.</p></div>
              <div className="rounded-2xl bg-slate-50 p-4"><span className="text-xl">⌖</span><h2 className="mt-2 font-semibold">Connect</h2><p className="mt-1 text-sm text-slate-500">Meet other aviation enthusiasts.</p></div>
            </div>
            <div className="rounded-xl border border-sky-100 bg-sky-50 p-4 text-sm text-sky-900">Your Discord login is connected. We'll use it as your ATC365 member identity.</div>
          </div>}

          {step === 1 && <div className="mt-6 space-y-5">
            <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Your ATC365 ID</p><p className="mt-1 text-2xl font-bold tracking-wide">{atcId || "Loading…"}</p><p className="mt-1 text-sm text-slate-500">Keep this ID for support and account questions.</p></div>
            <div>
              <label htmlFor="country" className="mb-2 block text-sm font-semibold">Country / region</label>
              <select id="country" value={country} onChange={(event) => setCountry(event.target.value)} className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-sky-500">
                {["Netherlands","Belgium","Germany","United Kingdom","United States","Canada","Australia","France","Spain","Other"].map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </div>
            <p className="text-sm text-slate-500">This helps us understand where our members are based. You can update it later in your account settings.</p>
          </div>}

          {step === 2 && <div className="mt-6 space-y-5">
            {robloxUsername ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4"><p className="font-semibold text-emerald-800">Roblox account connected</p><p className="mt-1 text-sm text-emerald-700">@{robloxUsername}</p></div> : <>
              <p className="text-sm leading-6 text-slate-600">Linking Roblox lets your ATC365 profile show your Roblox username and helps identify which of your Roblox friends are also ATC365 members. This step is optional; you can do it later from your account page.</p>
              <div><label htmlFor="roblox-username" className="mb-2 block text-sm font-semibold">Roblox username</label><Input id="roblox-username" value={robloxUsername} onChange={(event) => setRobloxUsername(event.target.value)} placeholder="Enter your Roblox username" maxLength={20} /></div>
              {!robloxCode ? <Button type="button" variant="outline" disabled={!robloxUsername.trim()} onClick={generateCode}>Generate verification code</Button> : <div className="rounded-xl bg-slate-50 p-4">
                <p className="text-sm text-slate-600">Add this code to your Roblox profile About / Description:</p>
                <div className="my-3 flex flex-wrap items-center gap-2"><code className="rounded-lg bg-white px-3 py-2 font-mono font-semibold">{robloxCode}</code><Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(robloxCode)}>Copy code</Button></div>
                <Button type="button" disabled={robloxBusy || !robloxUsername.trim()} onClick={() => void linkRoblox()}>{robloxBusy ? "Verifying…" : "Verify Roblox account"}</Button>
              </div>}
            </>}
            {robloxMessage && <p role="status" className="text-sm text-slate-600">{robloxMessage}</p>}
          </div>}

          {step === 3 && <div className="mt-6 space-y-4">
            <p className="text-slate-600">Your account setup is ready. Here are the best places to continue:</p>
            <Link to="/home" className="block rounded-xl border border-slate-200 p-4 hover:border-sky-400"><strong>Dashboard</strong><span className="mt-1 block text-sm text-slate-500">Your ATC365 starting point and account overview.</span></Link>
            <Link to="/account" className="block rounded-xl border border-slate-200 p-4 hover:border-sky-400"><strong>Your account</strong><span className="mt-1 block text-sm text-slate-500">Edit your profile and connect Roblox later.</span></Link>
            <Link to="/exam" className="block rounded-xl border border-slate-200 p-4 hover:border-sky-400"><strong>ATPL exam</strong><span className="mt-1 block text-sm text-slate-500">Test your aviation knowledge.</span></Link>
            <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Remember to read the community rules in the ATC365 Discord before joining activities.</div>
          </div>}

          {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
          <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
            <Button type="button" variant="outline" disabled={step === 0 || saving} onClick={() => setStep((current) => Math.max(0, current - 1))}>Back</Button>
            {step < 3 ? <Button type="button" disabled={saving || (step === 1 && !country)} onClick={() => step === 1 ? void saveCountry() : setStep((current) => Math.min(3, current + 1))}>{saving ? "Saving…" : step === 2 ? "Continue" : "Continue"}</Button> : <Button type="button" onClick={() => navigate({ to: "/home", replace: true })}>Enter ATC365</Button>}
          </div>
          {step === 2 && <p className="mt-3 text-center text-xs text-slate-400">You can skip Roblox linking and connect it later in Account.</p>}
        </section>
        <p className="mt-6 text-center text-xs text-slate-400">ATC365 · Smooth operations</p>
      </div>
    </main>
  );
}
