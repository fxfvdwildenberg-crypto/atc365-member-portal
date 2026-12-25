import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "ATC365" }, { name: "description", content: "ATC365 member dashboard." }] }),
  component: Home,
});

function Home() {
  return (
    <main className="portal-main">
      <section className="portal-welcome"><h1>Welcome to ATC365</h1></section>
      <section className="portal-dashboard-grid">
        <article className="portal-card portal-exam-card">
          <h2>Pilot Exam</h2><p>Test your aviation knowledge with questions across the ATPL subjects.</p>
          <Button asChild className="mt-5"><Link to="/exam">Start exam</Link></Button>
        </article>
        <article className="portal-card portal-exam-card">
          <h2>ATC Exam</h2><p>Take the advanced 30-question controller assessment and receive an automatic review.</p>
          <Button asChild className="mt-5"><Link to="/atc-exam">Start ATC exam</Link></Button>
        </article>
        <article className="portal-card portal-exam-card">
          <h2>Flight Planning</h2><p>Create, save and review flight plans with the ATC365 dispatch planner.</p>
          <Button asChild className="mt-5"><Link to="/flightplans">Open flight planner</Link></Button>
        </article>
        <article className="portal-card portal-exam-card">
          <h2>eLibrary</h2><p>Browse documents and resources from ATC365.</p>
          <Button asChild className="mt-5"><Link to="/elibrary">Open eLibrary</Link></Button>
        </article>
        <article className="portal-card portal-exam-card">
          <h2>Charts</h2><p>Find airport charts by airport, ICAO code and chart type.</p>
          <Button asChild className="mt-5"><Link to="/charts">Open charts</Link></Button>
        </article>
        <article className="portal-card portal-exam-card">
          <h2>Badges</h2><p>View your ATC365 badges and track your membership and flight milestones.</p>
          <Button asChild className="mt-5"><Link to="/badges">View badges</Link></Button>
        </article>
      </section>
    </main>
  );
}
