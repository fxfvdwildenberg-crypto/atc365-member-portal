import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, ClipboardCheck, Plane, RadioTower } from "lucide-react";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "ATC365 — Member Home" }, { name: "description", content: "Your ATC365 member dashboard." }] }),
  component: Home,
});

function Home() {
  return (
    <main className="portal-main atc365-home">
      <section className="atc365-home-hero">
        <div className="atc365-home-eyebrow">ATC365 MEMBER PORTAL</div>
        <h1>Welcome to ATC365</h1>
        <p>What would you like to do next?</p>
      </section>
      <section className="atc365-home-actions" aria-label="Member actions">
        <Link to="/pilot-dashboard" className="atc365-home-action atc365-home-action-primary">
          <span className="atc365-home-action-icon"><Plane size={25}/></span>
          <span className="atc365-home-action-copy"><strong>Pilot Dashboard</strong><small>Charts, flight planning and documents</small></span>
          <ArrowRight className="atc365-home-arrow" size={21}/>
        </Link>
        <Link to="/atc-page" className="atc365-home-action">
          <span className="atc365-home-action-icon"><RadioTower size={25}/></span>
          <span className="atc365-home-action-copy"><strong>ATC Page</strong><small>Controller dashboard and statistics</small></span>
          <ArrowRight className="atc365-home-arrow" size={21}/>
        </Link>
        <Link to="/exams" className="atc365-home-action">
          <span className="atc365-home-action-icon"><ClipboardCheck size={25}/></span>
          <span className="atc365-home-action-copy"><strong>Exams</strong><small>Pilot and air traffic controller exams</small></span>
          <ArrowRight className="atc365-home-arrow" size={21}/>
        </Link>
      </section>
      <div className="atc365-home-footer"><span>ATC365</span><span>SMOOTH OPERATIONS</span></div>
    </main>
  );
}
