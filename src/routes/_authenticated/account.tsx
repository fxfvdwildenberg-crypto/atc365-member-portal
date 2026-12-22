import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getMyMemberStats } from "@/lib/member-stats.functions";
import { getMyRobloxAtc365Friends, getOrCreateRobloxVerificationCode, verifyAndLinkRoblox } from "@/lib/roblox.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";

type Profile = {
  atc_id: string;
  discord_username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string;
  social_links: Record<string, string> | null;
  verified: boolean;
  roblox_username: string;
  roblox_verification_code: string | null;
  pending_roblox_username: string | null;
};

type RobloxAtc365Friends = Awaited<ReturnType<typeof getMyRobloxAtc365Friends>>;

const SOCIALS = ["youtube", "roblox", "instagram", "x"] as const;
type MemberStats = Awaited<ReturnType<typeof getMyMemberStats>>;

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "Your account — ATC365" }] }),
  component: AccountPage,
});

function AccountPage() {
  const loadStats = useServerFn(getMyMemberStats);
  const linkRoblox = useServerFn(verifyAndLinkRoblox);
  const getRobloxCode = useServerFn(getOrCreateRobloxVerificationCode);
  const loadRobloxFriends = useServerFn(getMyRobloxAtc365Friends);
  const [stats, setStats] = useState<MemberStats | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [staffRole, setStaffRole] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [links, setLinks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [robloxInput, setRobloxInput] = useState("");
  const [robloxCode, setRobloxCode] = useState("");
  const [robloxBusy, setRobloxBusy] = useState(false);
  const [robloxMessage, setRobloxMessage] = useState("");
  const [robloxFriends, setRobloxFriends] = useState<RobloxAtc365Friends | null>(null);
  const [robloxFriendsLoading, setRobloxFriendsLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    void loadStats({ data: {} }).then((result) => { if (active) setStats(result); }).catch((error) => console.error("[ATC365 profile] Stats could not be loaded:", error));
    async function load() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data: roleData } = await (supabase as any).rpc("current_staff_role");
      if (active) setStaffRole(roleData ?? "");
      const { data } = await supabase.from("profiles")
        .select("atc_id,discord_username,display_name,avatar_url,bio,social_links,verified,roblox_username,roblox_verification_code,pending_roblox_username")
        .eq("id", auth.user.id).maybeSingle();
      if (active && data) {
        const p = data as Profile;
        setProfile(p);
        setDisplayName(p.display_name ?? p.discord_username);
        setBio(p.bio ?? "");
        setLinks(p.social_links ?? {});
        setRobloxInput(p.roblox_username || p.pending_roblox_username || "");
        setRobloxCode(p.roblox_verification_code || "");
        if (p.roblox_username) {
          setRobloxFriendsLoading(true);
          void loadRobloxFriends({ data: {} }).then(setRobloxFriends).catch((error) => {
            setRobloxMessage(error instanceof Error ? error.message : "Could not load Roblox friends.");
          }).finally(() => setRobloxFriendsLoading(false));
        }
      }
      if (active) setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [loadStats]);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: "/login", replace: true });
  }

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

  async function generateRobloxCode() {
    const username = robloxInput.trim();
    if (!username) return;
    setRobloxBusy(true);
    setRobloxMessage("Creating your verification code…");
    try {
      const result = await getRobloxCode({ data: { username } });
      setRobloxCode(result.code);
      setRobloxInput(result.username);
      setRobloxMessage("Add this code to your Roblox profile's About section, make your bio visible to everyone, save it, then verify below.");
    } catch (error) {
      setRobloxMessage(error instanceof Error ? error.message : "Could not create your verification code.");
    } finally {
      setRobloxBusy(false);
    }
  }

  async function submitRobloxLink() {
    if (!robloxCode || !robloxInput.trim()) return;
    setRobloxBusy(true);
    setRobloxMessage("");
    try {
      const linked = await linkRoblox({ data: { username: robloxInput.trim() } });
      setProfile((current) => current ? {
        ...current,
        roblox_username: linked.username,
        roblox_verification_code: null,
        pending_roblox_username: null,
      } : current);
      setRobloxInput(linked.username);
      setRobloxCode("");
      setRobloxMessage(`Successfully linked @${linked.username}. You can now remove the verification code from your Roblox description.`);
      setRobloxFriendsLoading(true);
      void loadRobloxFriends({ data: {} })
        .then(setRobloxFriends)
        .catch((error) => console.error("[ATC365 Roblox] Friends could not be loaded after linking:", error))
        .finally(() => setRobloxFriendsLoading(false));
    } catch (error) {
      setRobloxMessage(error instanceof Error ? error.message : "Roblox account could not be verified.");
    } finally {
      setRobloxBusy(false);
      setRobloxFriendsLoading(false);
    }
  }

  async function refreshRobloxFriends() {
    setRobloxFriendsLoading(true);
    setRobloxMessage("");
    try { setRobloxFriends(await loadRobloxFriends({ data: {} })); }
    catch (error) { setRobloxMessage(error instanceof Error ? error.message : "Could not load Roblox friends."); }
    finally { setRobloxFriendsLoading(false); }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setSaving(true); setMessage("");
    const social_links = Object.fromEntries(
      Object.entries(links).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value)
    );
    const { error } = await supabase.from("profiles")
      .update({ display_name: displayName.trim(), bio: bio.trim(), social_links })
      .eq("atc_id", profile.atc_id);
    setSaving(false);
    setMessage(error ? error.message : "Profile saved.");
  }

  if (loading) return <main className="portal-main"><p>Loading your account…</p></main>;
  if (!profile) return <main className="portal-main"><p>Could not load your profile. Please refresh.</p></main>;

  return (
    <main className="portal-main account-main">
      <div className="account-heading">
        <div><h1>Your account</h1></div>
        <div className="account-heading-actions"><Button asChild variant="outline"><Link to="/u/$atcId" params={{ atcId: profile.atc_id }}>View public profile</Link></Button><Button type="button" onClick={shareProfile}>Share profile</Button>{shareMessage && <span role="status">{shareMessage}</span>}</div>
      </div>
      <form className="account-card" onSubmit={save}>
        <div className="account-identity">
          {profile.avatar_url ? <img src={profile.avatar_url} alt="" className="account-avatar" /> : <div className="account-avatar account-avatar-fallback">{profile.discord_username.slice(0,1).toUpperCase()}</div>}
          <div><h2>{profile.display_name || profile.discord_username} {profile.verified && <img src="/verified.svg" alt="Verified" className="profile-verified-icon" />} {staffRole === "owner" ? <span className="profile-role-tag">OWNER</span> : staffRole ? <span className="profile-role-tag">STAFF</span> : null}</h2><p>ATC365 ID · {profile.atc_id}</p></div>
        </div>
        <div className="mb-6 rounded-xl border border-white/10 bg-slate-950/60 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-semibold">Your ATC365 statistics</h3><span className="text-xs text-white/50">Account activity</span></div>
          {stats ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.completedExams}</strong><span className="text-xs text-white/60">Exams completed</span></div>
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.passedExams}</strong><span className="text-xs text-white/60">Exams passed</span></div>
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.bestScore}%</strong><span className="text-xs text-white/60">Best exam score</span></div>
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.badgeCount}</strong><span className="text-xs text-white/60">Badges earned</span></div>
          </div> : <p className="text-sm text-white/55">Loading statistics…</p>}
          {stats && <p className="mt-4 text-xs text-white/50">Member since {new Date(stats.memberSince).toLocaleDateString()} · {stats.lastExamAt ? `Last exam: ${new Date(stats.lastExamAt).toLocaleDateString()}` : "No completed exams yet"}</p>}
          <div className="mt-4"><Link to="/badges" className="text-sm font-medium text-sky-300 hover:text-sky-200">View your badges →</Link></div>
        </div>
        <div className="account-field">
          <label htmlFor="discord-username">Discord username</label>
          <Input id="discord-username" value={profile.discord_username} readOnly />
        </div>
        <section className="mb-6 rounded-xl border border-white/10 bg-slate-950/60 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-semibold">Roblox account</h3>
            {profile.roblox_username && <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300">Connected</span>}
          </div>
          {profile.roblox_username ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="font-medium">{profile.roblox_username}</p><p className="text-xs text-white/55">Your Roblox account is linked.</p></div>
              <Button type="button" variant="outline" disabled={robloxFriendsLoading} onClick={refreshRobloxFriends}>{robloxFriendsLoading ? "Refreshing…" : "Refresh ATC365 friends"}</Button>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-white/60">Enter your Roblox username. To prove you own the account, temporarily add a code to your Roblox profile description.</p>
              <div className="account-field">
                <label htmlFor="roblox-username">Roblox username</label>
                <Input id="roblox-username" value={robloxInput} maxLength={20} placeholder="YourRobloxUsername" disabled={robloxBusy} onChange={(e) => { setRobloxInput(e.target.value); setRobloxCode(""); setRobloxMessage(""); }} />
              </div>
              {!robloxCode ? <Button type="button" variant="outline" disabled={robloxBusy || !robloxInput.trim()} onClick={() => void generateRobloxCode()}>{robloxBusy ? "Creating…" : "Generate verification code"}</Button> : (
                <div className="space-y-2 rounded-lg bg-white/5 p-3">
                  <p className="text-xs text-white/60">Add this exact code to your Roblox profile's About / Description field:</p>
                  <div className="flex flex-wrap items-center gap-2"><code className="rounded bg-black/30 px-3 py-2 font-mono text-base">{robloxCode}</code><Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(robloxCode)}>Copy code</Button></div>
                  <p className="text-xs text-white/55">Save your Roblox profile, then click Verify Roblox account. You can remove the code after linking.</p>
                  <Button type="button" disabled={robloxBusy || !robloxInput.trim()} onClick={submitRobloxLink}>{robloxBusy ? "Checking…" : "Verify Roblox account"}</Button>
                </div>
              )}
            </div>
          )}
          {robloxMessage && <p role="status" className="mt-3 text-sm text-white/65">{robloxMessage}</p>}
          {profile.roblox_username && (
            <div className="mt-5 border-t border-white/10 pt-4">
              <div className="mb-3 flex items-center justify-between gap-2"><h4 className="font-semibold">Roblox friends on ATC365</h4>{robloxFriends?.connected && <span className="text-xs text-white/50">{robloxFriends.friends.length} matched</span>}</div>
              {robloxFriendsLoading ? <p className="text-sm text-white/55">Checking your Roblox friends…</p> :
                robloxFriends?.connected && robloxFriends.friends.length > 0 ? (
                  <div className="space-y-2">{robloxFriends.friends.map((friend) => <div key={friend.atcId} className="flex items-center justify-between gap-3 rounded-lg bg-white/5 px-3 py-2"><div className="min-w-0"><p className="truncate text-sm font-medium">{friend.displayName || friend.discordUsername}</p><p className="truncate text-xs text-white/50">Roblox: {friend.robloxUsername} · {friend.atcId}</p></div><Link className="shrink-0 text-xs text-sky-300 hover:text-sky-200" to="/u/$atcId" params={{ atcId: friend.atcId }}>Profile</Link></div>)}</div>
                ) : robloxFriends?.connected ? <p className="text-sm text-white/55">None of your Roblox friends are linked to ATC365 yet.</p> : <p className="text-sm text-white/55">Connect your Roblox account to find ATC365 friends.</p>}
            </div>
          )}
        </section>
        <div className="account-field">
          <label htmlFor="display-name">Display name</label>
          <Input id="display-name" value={displayName} maxLength={40} onChange={(e) => setDisplayName(e.target.value)} />
        </div>
        <div className="account-field">
          <label htmlFor="bio">Bio</label>
          <Textarea id="bio" value={bio} maxLength={300} rows={4} onChange={(e) => setBio(e.target.value)} />
        </div>
        <div className="account-field">
          <label>Social media links</label>
          <div className="account-social-grid">
            {SOCIALS.map((social) => <div key={social}><label htmlFor={social}>{social.charAt(0).toUpperCase() + social.slice(1)}</label><Input id={social} type="url" placeholder="https://…" value={links[social] ?? ""} onChange={(e) => setLinks((current) => ({ ...current, [social]: e.target.value }))} /></div>) }
          </div>
        </div>
        <div className="account-actions">
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
          {message && <p role="status" className="account-message">{message}</p>}
        </div>
        <div className="account-logout"><Button type="button" variant="outline" className="logout-button" onClick={signOut}>Log out</Button></div>
      </form>
    </main>
  );
}
