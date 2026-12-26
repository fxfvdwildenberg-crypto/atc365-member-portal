import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({ meta: [{ title: "ATC365" }] }),
  component: Home,
});

function Home() {
  return (
    <main className="portal-main atc365-home-simple">
      <div className="atc365-home-simple-photo">
        <img src="/Screenshot_2026-09-24_144533.png" alt="Aircraft in flight" />
      </div>
      <section className="atc365-home-simple-panel" aria-label="ATC365 dashboards">
        <img className="atc365-home-simple-logo" src="/1_20261220_154729_0000.png" alt="ATC365" />
        <nav className="atc365-home-simple-actions">
          <Link to="/pilot-dashboard">Pilot Dashboard</Link>
          <Link to="/atc-page">ATC Dashboard</Link>
          <Link to="/exams">Exams</Link>
          <Link to="/logout" className="atc365-home-simple-logout">Log out</Link>
        </nav>
      </section>
    </main>
  );
}
