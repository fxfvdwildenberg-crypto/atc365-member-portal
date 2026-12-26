import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, BookOpen, FileText, Map, Plane } from "lucide-react";

export const Route = createFileRoute("/_authenticated/atc-page")({
  head: () => ({ meta: [{ title: "ATC Dashboard — ATC365" }] }),
  component: AtcPage,
});

const controllerPages = [
  { title: "Play", description: "Open the controller play area.", to: "/play", icon: Plane },
  { title: "Created Flightplans", description: "View and manage submitted flight plans.", to: "/created-flightplans", icon: FileText },
  { title: "Promote", description: "Submit an ATC rank promotion request.", to: "/promotions", icon: Award },
  { title: "Documents", description: "Open ATC365 documents and resources.", to: "/elibrary", icon: BookOpen },
  { title: "Charts", description: "Browse airport charts.", to: "/charts", icon: Map },
] as const;

function AtcPage() {
  return (
    <main className="portal-main atc365-subpage atc365-atc-dashboard">
      <section className="atc365-subpage-heading">
        <div className="atc365-home-eyebrow">ATC365 · CONTROLLER SERVICES</div>
        <h1>ATC Dashboard</h1>
        <p>Controller tools and resources.</p>
      </section>
      <section className="atc365-atc-dashboard-grid">
        {controllerPages.map(({ title, description, to, icon: Icon }) => (
          <Link key={to} to={to} className="atc365-atc-dashboard-card">
            <Icon size={22} aria-hidden="true"/>
            <span className="atc365-atc-dashboard-card-title">{title}</span>
            <span className="atc365-atc-dashboard-card-description">{description}</span>
          </Link>
        ))}
      </section>
    </main>
  );
}
