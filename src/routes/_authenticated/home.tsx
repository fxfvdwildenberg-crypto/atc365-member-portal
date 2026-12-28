import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, FileText, GraduationCap, Map, Plane, RadioTower, UserRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "ATC365 Member Portal" }] }),
  component: Home,
});

function Home() {
  const [username, setUsername] = useState("Member");

  useEffect(() => {
    let active = true;

    async function loadUsername() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("display_name, discord_username")
        .eq("id", auth.user.id)
        .maybeSingle();

      const name =
        profile?.display_name?.trim() ||
        profile?.discord_username?.trim() ||
        auth.user.user_metadata?.full_name ||
        auth.user.user_metadata?.name ||
        "Member";

      if (active) setUsername(String(name).replace(/^@/, ""));
    }

    void loadUsername();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="portal-main network-home">
      <section className="network-hero">
        <div className="network-hero-copy">
          <div className="network-eyebrow">ATC365 MEMBER NETWORK</div>
          <h1>Welcome back, {username}</h1>
          <p>Fly, learn and work together in a shared virtual aviation environment.</p>
          <div className="network-hero-actions">
            <Link to="/pilot-dashboard" className="network-button network-button-light">Pilot workspace <ArrowRight size={16} /></Link>
            <Link to="/atc-page" className="network-button network-button-outline">ATC workspace <ArrowRight size={16} /></Link>
          </div>
        </div>
        <div className="network-hero-art" aria-hidden="true">
          <div className="network-orbit network-orbit-one" />
          <div className="network-orbit network-orbit-two" />
          <div className="network-flight-line" />
          <div className="network-hero-plane"><Plane size={42} strokeWidth={1.35} /></div>
          <div className="network-hero-art-label">ATC365</div>
          <div className="network-hero-art-subtitle">PILOTS · CONTROLLERS · COMMUNITY</div>
        </div>
      </section>

      <section className="network-section">
        <div className="network-section-heading">
          <div>
            <span className="network-section-kicker">GET STARTED</span>
            <h2>Choose your workspace</h2>
          </div>
          <p>Open the tools and information for your role.</p>
        </div>

        <div className="network-workspace-grid">
          <article className="network-workspace-card">
            <div className="network-card-icon network-card-icon-blue"><Plane size={22} /></div>
            <div className="network-card-copy">
              <span className="network-card-kicker">FLIGHT OPERATIONS</span>
              <h3>Pilot workspace</h3>
              <p>Prepare flights, review your flight plans and access airport information.</p>
            </div>
            <Link to="/pilot-dashboard" className="network-card-link">Open pilot workspace <ArrowRight size={16} /></Link>
          </article>

          <article className="network-workspace-card">
            <div className="network-card-icon network-card-icon-green"><RadioTower size={22} /></div>
            <div className="network-card-copy">
              <span className="network-card-kicker">AIR TRAFFIC CONTROL</span>
              <h3>ATC workspace</h3>
              <p>Access controller tools, submitted flight plans and rank information.</p>
            </div>
            <Link to="/atc-page" className="network-card-link">Open ATC workspace <ArrowRight size={16} /></Link>
          </article>
        </div>
      </section>

      <section className="network-section network-resources-section">
        <div className="network-section-heading">
          <div>
            <span className="network-section-kicker">LEARN AND PREPARE</span>
            <h2>Training and resources</h2>
          </div>
          <p>Useful information for your next session.</p>
        </div>
        <div className="network-resource-grid">
          <Link to="/exams" className="network-resource-card">
            <GraduationCap size={20} />
            <span><strong>Exams</strong><small>Pilot and ATC training</small></span>
            <ArrowRight size={15} />
          </Link>
          <Link to="/charts" className="network-resource-card">
            <Map size={20} />
            <span><strong>Airport charts</strong><small>Airport and procedure references</small></span>
            <ArrowRight size={15} />
          </Link>
          <Link to="/elibrary" className="network-resource-card">
            <BookOpen size={20} />
            <span><strong>eLibrary</strong><small>Handbooks and documents</small></span>
            <ArrowRight size={15} />
          </Link>
          <Link to="/flightplans" className="network-resource-card">
            <FileText size={20} />
            <span><strong>Flight plans</strong><small>Create and manage plans</small></span>
            <ArrowRight size={15} />
          </Link>
          <Link to="/badges" className="network-resource-card">
            <GraduationCap size={20} />
            <span><strong>Member badges</strong><small>Your profile achievements</small></span>
            <ArrowRight size={15} />
          </Link>
          <Link to="/account" className="network-resource-card">
            <UserRound size={20} />
            <span><strong>My account</strong><small>Profile and linked accounts</small></span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <section className="network-steps">
        <div className="network-steps-heading">
          <span className="network-section-kicker">YOUR NEXT SESSION</span>
          <h2>Ready for operations</h2>
          <p>Use these areas to get prepared before joining a session.</p>
        </div>
        <div className="network-step-list">
          <div className="network-step"><span>01</span><div><strong>Check your account</strong><small>Make sure your profile and linked accounts are up to date.</small></div></div>
          <div className="network-step"><span>02</span><div><strong>Review your training</strong><small>Open the exams and documents relevant to your role.</small></div></div>
          <div className="network-step"><span>03</span><div><strong>Open your workspace</strong><small>Choose Pilot or ATC to access the tools you need.</small></div></div>
        </div>
      </section>
    </main>
  );
}
