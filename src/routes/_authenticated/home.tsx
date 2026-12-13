import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "ATC365" },
      { name: "description", content: "ATC365 member dashboard." },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <main className="portal-main">
      <section className="portal-welcome">
        <p className="portal-eyebrow">MEMBER AREA</p>
        <h1>Welcome to ATC365</h1>
      </section>

      <section className="portal-dashboard-grid">
        <article className="portal-card portal-exam-card">
          <p className="portal-card-kicker">TRAINING</p>
          <h2>Pilot Exam</h2>
          <p>Test your aviation knowledge with questions across the ATPL subjects.</p>
          <Button asChild className="mt-5"><Link to="/exam">Start exam</Link></Button>
        </article>
      </section>
    </main>
  );
}
