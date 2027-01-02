import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getMyMemberStats } from "@/lib/member-stats.functions";
import { beginRobloxOAuth } from "@/lib/roblox.oauth.functions";
import { startIvaoConnection } from "@/lib/ivao.functions";
import { startVatsimConnection } from "@/lib/vatsim.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

type Profile = {
  atc_id: string;
  discord_username: string;
  atc_rank: "S1" | "S2" | "S3" | "C1" | "C2" | null;
  display_name: string | null;
  avatar_url: string | null;
  bio: string;
  verified: boolean;
  roblox_username: string;
  country: string;
};

type MemberStats = Awaited<ReturnType<typeof getMyMemberStats>>;

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "Your account — ATC365" }] }),
  component: AccountPage,
});

function AccountPage() {
  const loadStats = useServerFn(getMyMemberStats);
  const startRobloxOAuth = useServerFn(beginRobloxOAuth);
  const connectIvao = useServerFn(startIvaoConnection);
  const connectVatsim = useServerFn(startVatsimConnection);
  const [stats, setStats] = useState<MemberStats | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [staffRole, setStaffRole] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [robloxBusy, setRobloxBusy] = useState(false);
  const [robloxMessage, setRobloxMessage] = useState("");
  const [networkBusy, setNetworkBusy] = useState<"ivao" | "vatsim" | null>(null);
  const [networkMessage, setNetworkMessage] = useState("");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const ivaoStatus = params.get("ivao");
    const vatsimStatus = params.get("vatsim");
    const providerStatus = ivaoStatus ? `IVAO ${ivaoStatus}` : vatsimStatus ? `VATSIM ${vatsimStatus}` : "";
    const providerMessage = params.get("message");
    if (providerStatus) {
      setNetworkMessage(`${providerStatus}: ${providerMessage || "Account connection processed."}`);
      window.history.replaceState({}, "", window.location.pathname);
    }
    const linkedRoblox = window.sessionStorage.getItem("atc365.roblox.linked");
    const robloxError = window.sessionStorage.getItem("atc365.roblox.error");
    if (linkedRoblox) {
      setRobloxMessage("Connected @" + linkedRoblox + ".");
      window.sessionStorage.removeItem("atc365.roblox.linked");
    } else if (robloxError) {
      setRobloxMessage(robloxError);
      window.sessionStorage.removeItem("atc365.roblox.error");
    }
    void loadStats({ data: {} }).then((result) => { if (active) setStats(result); }).catch((error) => console.error("[ATC365 profile] Stats could not be loaded:", error));
    async function load() {
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError) throw authError;
        if (!auth.user) {
          if (active) setMessage("Your session could not be found. Please sign in again.");
          return;
        }

        const [{ data: roleData }, { data, error: profileError }] = await Promise.all([
          (supabase as any).rpc("current_staff_role"),
          supabase.from("profiles").select("*").eq("id", auth.user.id).maybeSingle(),
        ]);
        if (profileError) throw profileError;
        if (!data) throw new Error("No ATC365 profile was found for this account.");

        if (!active) return;
        const p = data as Profile;
        setStaffRole(roleData ?? "");
        setProfile(p);
        setDisplayName(p.display_name ?? p.discord_username ?? "");
        setBio(p.bio ?? "");
        setCountry(p.country ?? "");

      } catch (error) {
        console.error("[ATC365 profile] Profile could not be loaded:", error);
        if (active) setMessage(error instanceof Error ? error.message : "An unexpected error occurred while loading your profile.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, [loadStats]);

  async function shareProfile() {
    if (!profile) return;
    const url = `${window.location.origin}/u/${encodeURIComponent(profile.atc_id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setShareMessage("Profile link copied.");
    } catch {
      setShareMessage(url);
    }
  }

  async function connectRoblox() {
    setRobloxBusy(true);
    setRobloxMessage("");
    try {
      window.sessionStorage.setItem("atc365.roblox.returnTo", "/account");
      const result = await startRobloxOAuth({ data: {} });
      window.location.assign(result.authorizationUrl);
    } catch (error) {
      window.sessionStorage.removeItem("atc365.roblox.returnTo");
      setRobloxMessage(error instanceof Error ? error.message : "Could not start Roblox connection.");
      setRobloxBusy(false);
    }
  }

  async function connectExternalNetwork(provider: "ivao" | "vatsim") {
    setNetworkBusy(provider);
    setNetworkMessage("");
    try {
      const result = provider === "ivao"
        ? await connectIvao({ data: {} })
        : await connectVatsim({ data: {} });
      window.location.assign(result.url);
    } catch (error) {
      setNetworkMessage(error instanceof Error ? error.message : `Could not start ${provider.toUpperCase()} connection.`);
      setNetworkBusy(null);
    }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setSaving(true); setMessage("");
    const { error } = await supabase.from("profiles")
      .update({ display_name: displayName.trim(), bio: bio.trim(), country: country.trim() })
      .eq("atc_id", profile.atc_id);
    setSaving(false);
    setMessage(error ? error.message : "Profile saved.");
  }

  if (loading) return <main className="portal-main"><p>Loading your account…</p></main>;
  if (!profile) return <main className="portal-main"><p role="alert">{message || "Could not load your profile. Please refresh."}</p></main>;

  return (
    <main className="portal-main account-main">
      <div className="account-heading">
        <div><h1>Your account</h1></div>
        <div className="account-heading-actions"><Button asChild variant="outline"><Link to="/u/$atcId" params={{ atcId: profile.atc_id }}>View public profile</Link></Button><Button type="button" onClick={shareProfile}>Share profile</Button>{shareMessage && <span role="status">{shareMessage}</span>}</div>
      </div>
      <form className="account-card" onSubmit={save}>
        <div className="account-identity">
          {profile.avatar_url ? <img src={profile.avatar_url} alt="" className="account-avatar" /> : <div className="account-avatar account-avatar-fallback">{profile.discord_username.slice(0,1).toUpperCase()}</div>}
          <div><h2>{profile.atc_rank ?? "Not certified"} · {profile.display_name || profile.discord_username} {profile.verified && <img src="/verified.svg" alt="Verified" className="profile-verified-icon" />} {staffRole === "owner" ? <span className="profile-role-tag">OWNER</span> : staffRole ? <span className="profile-role-tag">STAFF</span> : null}</h2><p>ATC365 ID · {profile.atc_id}</p></div>
        </div>
        <div className="account-info-panel mb-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-semibold">Your ATC365 statistics</h3><span className="account-muted">Account activity</span></div>
          {stats ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="account-stat-tile"><strong className="block text-2xl tabular-nums">{stats.completedExams}</strong><span className="account-muted">Exams completed</span></div>
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.passedExams}</strong><span className="text-xs text-white/60">Exams passed</span></div>
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.bestScore}%</strong><span className="text-xs text-white/60">Best exam score</span></div>
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.badgeCount}</strong><span className="text-xs text-white/60">Badges earned</span></div>
          </div> : <p className="account-muted">Loading statistics…</p>}
          {stats && <p className="mt-4 text-xs text-white/50">Member since {new Date(stats.memberSince).toLocaleDateString()} · {stats.lastExamAt ? `Last exam: ${new Date(stats.lastExamAt).toLocaleDateString()}` : "No completed exams yet"}</p>}
          <div className="mt-4"><Link to="/badges" className="account-inline-link">View your badges →</Link></div>
        </div>
        <div className="account-field" id="discord">
          <label htmlFor="discord-username">Discord username</label>
          <Input id="discord-username" value={profile.discord_username} readOnly />
          <p className="mt-1 text-xs text-muted-foreground">Discord is the sign-in identity for this portal. To change the linked Discord identity safely, contact ATC365 staff so your member account is not duplicated.</p>
        </div>
        <section className="account-info-panel mb-6" id="roblox">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">Roblox account</h3>
            {profile.roblox_username && <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300">Connected</span>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              {profile.roblox_username ? (
                <>
                  <p className="font-medium">@{profile.roblox_username}</p>
                  <p className="text-xs text-white/55">Your Roblox account is linked. You can replace it using Roblox OAuth.</p>
                </>
              ) : (
                <p className="text-sm text-white/60">No Roblox account is connected yet. Connect one securely through Roblox OAuth.</p>
              )}
            </div>
            <Button type="button" variant="outline" disabled={robloxBusy} onClick={() => void connectRoblox()}>
              {robloxBusy ? "Redirecting to Roblox…" : profile.roblox_username ? "Change Roblox account" : "Connect with Roblox"}
            </Button>
          </div>
          {robloxMessage && <p role="status" className="mt-3 text-sm text-white/65">{robloxMessage}</p>}
        </section>
        <section className="account-info-panel mb-6" id="external">
          <div className="mb-3">
            <h3 className="text-lg font-semibold">External organisation accounts</h3>
            <p className="mt-1 text-sm text-white/60">Connect your IVAO or VATSIM account to verify your pilot and ATC ratings. After authorization, you will return to this profile page.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" disabled={networkBusy !== null} onClick={() => void connectExternalNetwork("ivao")}>
              {networkBusy === "ivao" ? "Redirecting to IVAO…" : "Connect with IVAO"}
            </Button>
            <Button type="button" variant="outline" disabled={networkBusy !== null} onClick={() => void connectExternalNetwork("vatsim")}>
              {networkBusy === "vatsim" ? "Redirecting to VATSIM…" : "Connect with VATSIM"}
            </Button>
          </div>
          {networkMessage && <p role="status" className="mt-3 text-sm text-white/65">{networkMessage}</p>}
        </section>
        <div className="account-field" id="country">
          <label htmlFor="country-input">Country</label>
          <Input id="country-input" value={country} maxLength={80} onChange={(e) => setCountry(e.target.value)} placeholder="Enter your country" />
        </div>
        <div className="account-field">
          <label htmlFor="display-name">Display name</label>
          <Input id="display-name" value={displayName} maxLength={40} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div className="account-field">
          <label htmlFor="bio">Bio</label>
          <Textarea id="bio" value={bio} maxLength={300} rows={4} onChange={(e) => setBio(e.target.value)} />
        </div>
        <div className="account-actions">
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
          {message && <p role="status" className="account-message">{message}</p>}
        </div>
      </form>
    </main>
  );
}
