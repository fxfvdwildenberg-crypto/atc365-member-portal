import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BookOpen, FileText, Plane } from "lucide-react";

export const Route = createFileRoute("/_authenticated/pilot-dashboard")({
  head: () => ({ meta: [{ title: "Pilot Dashboard — ATC365" }] }),
  component: PilotDashboard,
});

function PilotDashboard() {
  return (
    <main className="portal-main atc365-subpage">
      <section className="atc365-subpage-heading">
        <div className="atc365-home-eyebrow">ATC365 · PILOT SERVICES</div>
        <h1>Pilot Dashboard</h1>
        <p>Access the tools and resources you need for your flights.</p>
      </section>
      <section className="atc365-subpage-grid">
        <Link to="/charts" className="atc365-subpage-card">
          <span className="atc365-subpage-card-icon"><Plane size={27}/></span>
          <strong>Charts</strong>
          <small>Airport charts, procedures and navigation references.</small>
          <span>Open charts →</span>
        </Link>
        <Link to="/flightplans" className="atc365-subpage-card">
          <span className="atc365-subpage-card-icon"><FileText size={27}/></span>
          <strong>Flight Plans</strong>
          <small>Create, save and review your ATC365 flight plans.</small>
          <span>Open flight plans →</span>
        </Link>
        <Link to="/elibrary" className="atc365-subpage-card">
          <span className="atc365-subpage-card-icon"><BookOpen size={27}/></span>
          <strong>Documents</strong>
          <small>Browse manuals, guides and other ATC365 documents.</small>
          <span>Open documents →</span>
        </Link>
      </section>
      <p className="mt-7"><Link to="/home" className="text-sm text-white/65 hover:text-white">← Back to home</Link></p>
    </main>
  );
}
