import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "ATC365 — Member Home" }, { name: "description", content: "Your ATC365 member dashboard." }] }),
  component: Home,
});

function Home() {
  return (
    <main className="portal-main atc365-home">
      <section className="atc365-home-brand" aria-label="ATC365 member portal">
        <img src="/atc365-logo.svg" alt="ATC365" />
        <p>SMOOTH OPERATIONS</p>
        <span>MEMBER PORTAL</span>
      </section>
      <section className="atc365-home-content">
        <div className="atc365-home-hero">
          <div className="atc365-home-eyebrow">MEMBER AREA</div>
          <h1>Welcome back</h1>
          <p>Choose where you want to go.</p>
        </div>
        <nav className="atc365-home-actions" aria-label="Member actions">
          <Link to="/pilot-dashboard" className="atc365-home-action">Pilot Dashboard</Link>
          <Link to="/atc-page" className="atc365-home-action">ATC Page</Link>
          <Link to="/exams" className="atc365-home-action">Exams</Link>
        </nav>
      </section>
    </main>
  );
}
