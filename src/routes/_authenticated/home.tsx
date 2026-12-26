import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "ATC365 — Member Home" }, { name: "description", content: "Your ATC365 member dashboard." }] }),
  component: Home,
});

function Home() {
  return (
    <main className="portal-main atc365-home">
      <section className="atc365-home-photo" aria-label="ATC365 aviation">
        <img src="/Screenshot_2026-09-24_144533.png" alt="Aircraft at an airport at night" />
        <div className="atc365-home-photo-caption">
          <strong>ATC365</strong>
          <span>SMOOTH OPERATIONS</span>
        </div>
      </section>
      <section className="atc365-home-panel">
        <div className="atc365-home-brand">ATC365</div>
        <h1>Welcome back!</h1>
        <p>What would you like to do next?</p>
        <nav className="atc365-home-actions" aria-label="Member actions">
          <Link to="/pilot-dashboard" className="atc365-home-action">Pilot Dashboard</Link>
          <Link to="/atc-page" className="atc365-home-action">ATC Page</Link>
          <Link to="/exams" className="atc365-home-action">Exams</Link>
        </nav>
        <div className="atc365-home-footer">ATC365 · SMOOTH OPERATIONS</div>
      </section>
    </main>
  );
}
