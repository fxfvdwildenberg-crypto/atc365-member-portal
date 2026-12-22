import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { getPublicMemberStats } from "@/lib/member-stats.functions";
import { supabase } from "@/integrations/supabase/client";

type PublicProfile = {
  atc_id: string;
  discord_username: string;
  display_name: string | null;
  avatar_url: string | null;
  bio: string;
  social_links: Record<string, string> | null;
  atpl_passed: boolean;
  verified: boolean;
  staff_role: string;
};

export const Route = createFileRoute("/u/$atcId")({
  loader: async ({ params }) => {
    const { data } = await (supabase as any).from("public_profiles")
      .select("atc_id,discord_username,display_name,avatar_url,bio,social_links,atpl_passed,verified,staff_role")
      .eq("atc_id", params.atcId).maybeSingle();
    return data as PublicProfile | null;
  },
  head: ({ loaderData }) => {
    const profile = loaderData;
    if (!profile) {
      return { meta: [{ title: "ATC365 member profile" }, { name: "description", content: "ATC365 member profile." }] };
    }
    const name = profile.display_name || profile.discord_username;
    const description = (profile.bio || "ATC365 member profile.").slice(0, 300);
    const url = "https://atc365.vercel.app/u/" + encodeURIComponent(profile.atc_id);
    const image = profile.avatar_url || "https://atc365.vercel.app/atc365-logo.svg";
    return {
      meta: [
        { title: name + " — ATC365" },
        { name: "description", content: description },
        { property: "og:type", content: "profile" },
        { property: "og:title", content: name + " — ATC365" },
        { property: "og:description", content: description },
        { property: "og:image", content: image },
        { property: "og:url", content: url },
        { name: "twitter:card", content: "summary" },
        { name: "twitter:title", content: name + " — ATC365" },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
      ],
    };
  },
  component: PublicProfilePage,
});

type PublicStats = Awaited<ReturnType<typeof getPublicMemberStats>>;

function PublicProfilePage() {
  const profile = Route.useLoaderData();
  const loadStats = useServerFn(getPublicMemberStats);
  const [stats, setStats] = useState<PublicStats | null>(null);
  useEffect(() => {
    if (!profile) return;
    let active = true;
    void loadStats({ data: { atcId: profile.atc_id } }).then((result) => { if (active) setStats(result); }).catch((error) => console.error("[ATC365 profile] Public stats could not be loaded:", error));
    return () => { active = false; };
  }, [profile?.atc_id, loadStats]);
  if (!profile) return <main className="portal-main"><section className="account-card"><h1>Profile not found</h1><p>This ATC365 profile may not exist.</p></section></main>;
  const links = Object.entries(profile.social_links ?? {}).filter(([, value]) => /^https?:\/\//i.test(value));
  return (
    <main className="portal-main account-main">
      <section className="account-card public-profile-card">
        <div className="account-identity">
          {profile.avatar_url ? <img src={profile.avatar_url} alt="" className="account-avatar" /> : <div className="account-avatar account-avatar-fallback">{profile.discord_username.slice(0,1).toUpperCase()}</div>}
          <div><h1>{profile.display_name || profile.discord_username} {profile.verified && <img src="/verified.svg" alt="Verified" className="profile-verified-icon" />} {profile.staff_role === "owner" ? <span className="profile-role-tag">OWNER</span> : profile.staff_role ? <span className="profile-role-tag">STAFF</span> : null}</h1><p>@{profile.discord_username} · {profile.atc_id}</p>{stats?.robloxUsername && <p className="mt-1 text-xs text-white/55">Roblox: {stats.robloxUsername}</p>}</div>
        </div>
        <div className="public-profile-bio"><h2>About</h2><p>{profile.bio || "This member hasn't added a bio yet."}</p></div>
        {stats && <section className="my-6 rounded-xl border border-white/10 bg-slate-950/60 p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">ATC365 statistics</h2><span className="text-xs text-white/50">Member activity</span></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.completedExams}</strong><span className="text-xs text-white/60">Exams completed</span></div>
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.passedExams}</strong><span className="text-xs text-white/60">Exams passed</span></div>
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.bestScore}%</strong><span className="text-xs text-white/60">Best exam score</span></div>
            <div className="rounded-lg bg-white/5 p-3"><strong className="block text-2xl tabular-nums">{stats.badgeCount}</strong><span className="text-xs text-white/60">Badges earned</span></div>
          </div>
          <p className="mt-4 text-xs text-white/50">Member since {new Date(stats.memberSince).toLocaleDateString()} · {stats.lastExamAt ? "Last exam: " + new Date(stats.lastExamAt).toLocaleDateString() : "No completed exams yet"}</p>
        </section>}
        {profile.atpl_passed && <div className="profile-achievement"><span>✦</span><div><strong>ATPL Exam Passed</strong><p>Successfully passed the ATC365 pilot knowledge exam.</p></div></div>}
        {links.length > 0 && <div className="public-profile-links"><h2>Social links</h2>{links.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer">{name[0].toUpperCase() + name.slice(1)} ↗</a>)}</div>}
      </section>
      <p className="public-profile-footer">ATC365 · Member profile</p>
    </main>
  );
}
