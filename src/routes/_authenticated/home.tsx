import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "ATC365" },
      { name: "description", content: "ATC365 member dashboard." },
      { property: "og:title", content: "ATC365" },
      { property: "og:description", content: "ATC365 member dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <main className="portal-main">
      <section className="portal-welcome">
        <div>
          <p className="portal-eyebrow">ATC365 Member Portal</p>
          <h1>Welcome to ATC365</h1>
          <p className="portal-intro">Your member dashboard. Access your pilot knowledge exam below.</p>
        </div>
        <div className="portal-status"><span className="portal-status-dot" /> Member area</div>
      </section>

      <section className="portal-dashboard-grid">
        <article className="portal-card portal-exam-card">
          <div className="portal-card-icon" aria-hidden="true">✈</div>
          <p className="portal-card-kicker">TRAINING & QUALIFICATIONS</p>
          <h2>Pilot Exam</h2>
          <p>Test your aviation knowledge with randomly selected questions across the ATPL subjects.</p>
          <Button asChild className="mt-5"><Link to="/exam">Go to exam</Link></Button>
        </article>
        <article className="portal-card portal-info-card">
          <p className="portal-card-kicker">YOUR ATC365 ACCOUNT</p>
          <h2>Member dashboard</h2>
          <p>This is your ATC365 member area. Use the navigation above to access your exam or safely log out.</p>
          <div className="portal-info-line"><span>Portal access</span><strong>Active</strong></div>
        </article>
      </section>
    </main>
  );
}
