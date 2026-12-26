import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Plane, RadioTower } from "lucide-react";

export const Route = createFileRoute("/_authenticated/exams")({
  head: () => ({ meta: [{ title: "Exams — ATC365" }, { name: "description", content: "Pilot and air traffic controller exams." }] }),
  component: ExamsPage,
});

function ExamsPage() {
  return (
    <main className="portal-main atc365-subpage">
      <section className="atc365-subpage-heading">
        <div className="atc365-home-eyebrow">ATC365 · KNOWLEDGE & TRAINING</div>
        <h1>Exams</h1>
        <p>Select the assessment you want to take.</p>
      </section>
      <section className="atc365-subpage-grid">
        <Link to="/exam" className="atc365-subpage-card">
          <span className="atc365-subpage-card-icon"><Plane size={27}/></span>
          <strong>Pilot Exam</strong>
          <small>Test your aviation knowledge across the pilot exam subjects.</small>
          <span>Open pilot exam <ArrowRight className="inline" size={15}/></span>
        </Link>
        <Link to="/atc-exam" className="atc365-subpage-card">
          <span className="atc365-subpage-card-icon"><RadioTower size={27}/></span>
          <strong>ATC Exam</strong>
          <small>Complete the air traffic controller knowledge assessment.</small>
          <span>Open ATC exam <ArrowRight className="inline" size={15}/></span>
        </Link>
      </section>
      <p className="mt-7"><Link to="/home" className="text-sm text-white/65 hover:text-white">← Back to home</Link></p>
    </main>
  );
}
