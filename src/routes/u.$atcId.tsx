import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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
  head: () => ({ meta: [{ title: "ATC365 member profile" }] }),
  component: PublicProfilePage,
});

function PublicProfilePage() {
  const { atcId } = Route.useParams();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      const { data } = await (supabase as any).from("public_profiles")
        .select("atc_id,discord_username,display_name,avatar_url,bio,social_links,atpl_passed,verified,staff_role")
        .eq("atc_id", atcId).maybeSingle();
      if (active) setProfile(data as PublicProfile | null);
      if (active) setLoading(false);
    }
    void load();
    return () => { active = false; };
  }, [atcId]);

  if (loading) return <main className="portal-main"><p>Loading profile…</p></main>;
  if (!profile) return <main className="portal-main"><section className="account-card"><h1>Profile not found</h1><p>This ATC365 profile may not exist.</p></section></main>;
  const links = Object.entries(profile.social_links ?? {}).filter(([, value]) => /^https?:\/\//i.test(value));
  return (
    <main className="portal-main account-main">
      <section className="account-card public-profile-card">
        <div className="account-identity">
          {profile.avatar_url ? <img src={profile.avatar_url} alt="" className="account-avatar" /> : <div className="account-avatar account-avatar-fallback">{profile.discord_username.slice(0,1).toUpperCase()}</div>}
          <div><h1>{profile.display_name || profile.discord_username} {profile.verified && <img src="/verified.svg" alt="Verified" className="profile-verified-icon" />} {profile.staff_role === "owner" ? <span className="profile-role-tag">OWNER</span> : profile.staff_role ? <span className="profile-role-tag">STAFF</span> : null}</h1><p>@{profile.discord_username} · {profile.atc_id}</p></div>
        </div>
        <div className="public-profile-bio"><h2>About</h2><p>{profile.bio || "This member hasn't added a bio yet."}</p></div>
        {profile.atpl_passed && <div className="profile-achievement"><span>✦</span><div><strong>ATPL Exam Passed</strong><p>Successfully passed the ATC365 pilot knowledge exam.</p></div></div>}
        {links.length > 0 && <div className="public-profile-links"><h2>Social links</h2>{links.map(([name, url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer">{name[0].toUpperCase() + name.slice(1)} ↗</a>)}</div>}
      </section>
      <p className="public-profile-footer">ATC365 · Member profile</p>
    </main>
  );
}
