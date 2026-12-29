import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getMyMemberStats } from "@/lib/member-stats.functions";
import { getMyRobloxAtc365Friends } from "@/lib/roblox.functions";
import { beginRobloxOAuth } from "@/lib/roblox.oauth.functions";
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
  roblox_verification_code: string | null;
  pending_roblox_username: string | null;
};

type RobloxAtc365Friends = Awaited<ReturnType<typeof getMyRobloxAtc365Friends>>;

type MemberStats = Awaited<ReturnType<typeof getMyMemberStats>>;

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({ meta: [{ title: "Your account — ATC365" }] }),
  component: AccountPage,
});

function AccountPage() {
  const loadStats = useServerFn(getMyMemberStats);
  const startRobloxOAuth = useServerFn(beginRobloxOAuth);
  const loadRobloxFriends = useServerFn(getMyRobloxAtc365Friends);
  const [stats, setStats] = useState<MemberStats | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [staffRole, setStaffRole] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [shareMessage, setShareMessage] = useState("");
  const [robloxBusy, setRobloxBusy] = useState(false);
  const [robloxMessage, setRobloxMessage] = useState("");
  const [robloxFriends, setRobloxFriends] = useState<RobloxAtc365Friends | null>(null);
  const [robloxFriendsLoading, setRobloxFriendsLoading] = useState(false);

  useEffect(() => {
    let active = true;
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

        if (p.roblox_username) {
          setRobloxFriendsLoading(true);
          void loadRobloxFriends({ data: {} }).then((friends) => {
            if (active) setRobloxFriends(friends);
          }).catch((error) => {
            if (active) setRobloxMessage(error instanceof Error ? error.message : "Could not load Roblox friends.");
          }).finally(() => {
            if (active) setRobloxFriendsLoading(false);
          });
        }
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
    const { error } = await supabase.from("profiles")
      .update({ display_name: displayName.trim(), bio: bio.trim() })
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
        <div className="account-field">
          <label htmlFor="discord-username">Discord username</label>
          <Input id="discord-username" value={profile.discord_username} readOnly />
        </div>
        <section className="account-info-panel mb-6">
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
              <p className="text-sm text-white/60">Connect your Roblox account securely through Roblox. ATC365 only receives the profile information you authorize.</p>
              <Button type="button" disabled={robloxBusy} onClick={() => void connectRoblox()}>
                {robloxBusy ? "Redirecting to Roblox…" : "Connect with Roblox"}
              </Button>
            </div>
          )}
          {robloxMessage && <p role="status" className="mt-3 text-sm text-white/65">{robloxMessage}</p>}
          {profile.roblox_username && (
            <div className="account-friends-section mt-5 pt-4">
              <div className="mb-3 flex items-center justify-between gap-2"><h4 className="font-semibold">Roblox friends on ATC365</h4>{robloxFriends?.connected && <span className="text-xs text-white/50">{robloxFriends.friends.length} matched</span>}</div>
              {robloxFriendsLoading ? <p className="text-sm text-white/55">Checking your Roblox friends…</p> :
                robloxFriends?.connected && robloxFriends.friends.length > 0 ? (
                  <div className="space-y-2">{robloxFriends.friends.map((friend) => <div key={friend.atcId} className="account-friend-row flex items-center justify-between gap-3 rounded-lg px-3 py-2"><div className="min-w-0"><p className="truncate text-sm font-medium">{friend.displayName || friend.discordUsername}</p><p className="truncate text-xs text-white/50">Roblox: {friend.robloxUsername} · {friend.atcId}</p></div><Link className="shrink-0 text-xs text-sky-300 hover:text-sky-200" to="/u/$atcId" params={{ atcId: friend.atcId }}>Profile</Link></div>)}</div>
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
        <div className="account-actions">
          <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
          {message && <p role="status" className="account-message">{message}</p>}
        </div>
      </form>
    </main>
  );
}
