import { createFileRoute, Link } from "@tanstack/react-router";
import { RadioTower } from "lucide-react";

export const Route = createFileRoute("/_authenticated/atc-page")({
  head: () => ({ meta: [{ title: "ATC Page — ATC365" }] }),
  component: AtcPage,
});

function AtcPage() {
  return (
    <main className="portal-main atc365-subpage">
      <section className="atc365-subpage-heading">
        <div className="atc365-home-eyebrow">ATC365 · CONTROLLER SERVICES</div>
        <h1>ATC Page</h1>
        <p>Your air traffic control dashboard.</p>
      </section>
      <section className="atc365-coming-soon">
        <RadioTower size={28} className="mb-4 text-amber-300"/>
        <strong>Coming soon</strong>
        The ATC dashboard and controller statistics will be added here.
      </section>
      <p className="mt-7"><Link to="/home" className="text-sm text-white/65 hover:text-white">← Back to home</Link></p>
    </main>
  );
}
