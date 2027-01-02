import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Search, MapPin, RadioTower, Plane, FileText } from "lucide-react";

export const Route = createFileRoute("/_authenticated/aip")({
  head: () => ({ meta: [{ title: "ATC365 AIP" }, { name: "description", content: "Airport information for PTFS airports." }] }),
  component: AipPage,
});

function AipPage() {
  const [icao, setIcao] = useState("");
  const [message, setMessage] = useState("");
  function searchAirport(event: React.FormEvent) {
    event.preventDefault();
    const code = icao.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) { setMessage("Enter a valid four-letter ICAO code."); return; }
    setMessage("Airport lookup is being connected to the ATC365 airport database. Use Airport charts to browse currently available charts.");
  }
  return <main className="portal-main atc365-subpage">
    <section className="atc365-subpage-heading">
      <div className="atc365-home-eyebrow">ATC365 · AERONAUTICAL INFORMATION</div>
      <h1>ATC365 AIP</h1>
      <p>Airport information, operational data and charts for PTFS.</p>
    </section>
    <section className="portal-card p-5 space-y-4">
      <h2 className="text-lg font-semibold">Find an airport</h2>
      <form onSubmit={searchAirport} className="flex flex-col sm:flex-row gap-3">
        <input aria-label="Airport ICAO" value={icao} onChange={e=>setIcao(e.target.value.replace(/[^a-z]/gi,"").slice(0,4).toUpperCase())} placeholder="Enter airport ICAO (e.g. IRFD)" maxLength={4} className="min-w-0 flex-1 rounded border px-3 py-2 bg-transparent" />
        <button type="submit" className="rounded border px-4 py-2 inline-flex items-center justify-center gap-2"><Search size={16}/> Search airport</button>
      </form>
      {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
    </section>
    <section className="atc365-subpage-grid mt-5">
      <article className="portal-card p-5"><MapPin size={22}/><h2 className="font-semibold mt-3">Airport location</h2><p className="text-sm text-muted-foreground mt-1">Airport map and location details.</p></article>
      <article className="portal-card p-5"><RadioTower size={22}/><h2 className="font-semibold mt-3">Frequencies and procedures</h2><p className="text-sm text-muted-foreground mt-1">Ground, Tower and other published frequencies, TA, TL and elevation.</p></article>
      <article className="portal-card p-5"><Plane size={22}/><h2 className="font-semibold mt-3">Weather</h2><p className="text-sm text-muted-foreground mt-1">METAR and TAF information.</p></article>
      <article className="portal-card p-5"><FileText size={22}/><h2 className="font-semibold mt-3">Airport charts</h2><p className="text-sm text-muted-foreground mt-1">Browse the charts currently available in the portal.</p><Link to="/charts" className="text-sm underline mt-3 inline-block">Open airport charts →</Link></article>
    </section>
  </main>;
}
