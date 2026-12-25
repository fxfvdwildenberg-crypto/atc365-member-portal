import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Printer, Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/flightplans/$flightId")({
  head: () => ({ meta: [{ title: "Flight Plan | ATC365" }] }),
  component: FlightPlanPreview,
});

type Plan = {
  id: string; airline: string; number: string; departure: string; arrival: string; alternate: string;
  date: string; time: string; aircraft: string; registration: string; rules: string; flightType: string;
  level: string; speed: string; sid: string; route: string; star: string; passengers: string; cargo?: string; remarks: string;
  extra?: Record<string, string>; savedAt: string;
};
const PREVIEW_KEY = "atc365-flightplan-preview";
const value = (input?: string) => input?.trim() || "—";

function FlightPlanPreview() {
  const navigate = useNavigate();
  const { flightId: routeFlightId } = Route.useParams();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [notice, setNotice] = useState("");
  const route = useMemo(() => plan ? [plan.sid, plan.route, plan.star].filter(Boolean).join(" ").replace(/\s+/g, " ").trim() : "", [plan]);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadPlan() {
      const id = routeFlightId;
      let cached: Plan | null = null;
      try {
        const raw = sessionStorage.getItem(PREVIEW_KEY);
        if (raw) cached = JSON.parse(raw) as Plan;
      } catch {
        sessionStorage.removeItem(PREVIEW_KEY);
      }

      // A freshly generated plan is already in this tab. Render it immediately
      // while the database copy is fetched in the background.
      if (id && cached?.id === id && active) {
        setPlan(cached);
        setLoading(false);
      }

      try {
        if (id) {
          // RLS already limits this query to the signed-in user's own rows.
          // Avoid a separate auth.getUser() round-trip before fetching the plan.
          const { data, error } = await (supabase as any).from("flightplans")
            .select("id, airline, flight_number, departure, arrival, alternate, aircraft, flight_date, departure_time, flight_rules, route, plan_data, created_at")
            .eq("id", id).maybeSingle();
          if (error) throw new Error("Could not load this flight from Supabase: " + error.message);
          if (!data) {
            if (cached?.id === id) return;
            throw new Error("This saved flight could not be found in your account.");
          }
          const stored = (data.plan_data || {}) as Partial<Plan>;
          const restored = {
            ...stored, id: data.id,
            airline: stored.airline ?? data.airline ?? "",
            number: stored.number ?? data.flight_number ?? "",
            departure: stored.departure ?? data.departure ?? "",
            arrival: stored.arrival ?? data.arrival ?? "",
            alternate: stored.alternate ?? data.alternate ?? "",
            aircraft: stored.aircraft ?? data.aircraft ?? "",
            date: stored.date ?? data.flight_date ?? "",
            time: stored.time ?? data.departure_time ?? "",
            rules: stored.rules ?? data.flight_rules ?? "IFR",
            sid: stored.sid ?? "", route: stored.route ?? data.route ?? "",
            star: stored.star ?? "", extra: stored.extra ?? {},
            savedAt: stored.savedAt ?? data.created_at ?? "",
          } as Plan;
          if (!active) return;
          sessionStorage.setItem(PREVIEW_KEY, JSON.stringify(restored));
          setPlan(restored);
          return;
        }
        if (!cached) throw new Error("No flight plan was selected. Open a flight from My Flights.");
        if (!active) return;
        setPlan(cached);
      } catch (error) {
        if (!active) return;
        if (id && cached?.id === id) {
          setPlan(cached);
          setNotice("Showing the saved copy from this tab. The database copy could not be refreshed.");
        } else {
          setPlan(null);
          setNotice(error instanceof Error ? error.message : "An unexpected error occurred while opening this flight.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadPlan();
    return () => { active = false; };
  }, [routeFlightId]);

  if (loading) return <main className="portal-main flight-planner-page flight-preview-page">
    <button className="flight-secondary-button" onClick={() => navigate({ to: "/flightplans" })}><ArrowLeft size={16}/> Back to Flight Planning</button>
    <section className="flight-panel"><h1>Opening flight plan…</h1><p>Loading saved flight details from ATC365.</p></section>
  </main>;

  if (!plan) return <main className="portal-main flight-planner-page flight-preview-page">
    <button className="flight-secondary-button" onClick={() => navigate({ to: "/flightplans" })}><ArrowLeft size={16}/> Back to Flight Planning</button>
    <section className="flight-panel"><h1>Could not open flight plan</h1><p>{notice || "No flight plan was selected."}</p></section>
  </main>;

  async function deleteFlightPlan() {
    if (!window.confirm("Delete this flight plan permanently?")) return;
    const { data: auth, error: authError } = await supabase.auth.getUser();
    if (authError || !auth.user) { setNotice("Please sign in again to delete this flight plan."); return; }
    const { error } = await (supabase as any).from("flightplans").delete().eq("id", plan.id).eq("user_id", auth.user.id);
    if (error) { setNotice("Could not delete this flight plan: " + error.message); return; }
    sessionStorage.removeItem(PREVIEW_KEY);
    navigate({ to: "/flightplans" });
  }

  function editFlightPlan() {
    sessionStorage.setItem("atc365-flightplan-edit", JSON.stringify(plan));
    window.location.assign("/flightplans?edit=1");
  }

  const flightId = [plan.airline, plan.number].filter(Boolean).join("") || "UNASSIGNED";
  const documentText = [
    "ATC365  |  FLIGHT PLAN",
    "SIMULATION DOCUMENT",
    "================================================================",
    "",
    "FLIGHT IDENTIFICATION",
    `Callsign:             ${value(plan.extra?.atcCallsign) === "—" ? flightId : value(plan.extra?.atcCallsign)}`,
    `Airline / flight:     ${flightId}`,
    `Flight rules:         ${value(plan.rules)}`,
    `Type of flight:       ${value(plan.flightType)}`,
    "",
    "ROUTE INFORMATION",
    `Departure:            ${value(plan.departure)}`,
    `Destination:          ${value(plan.arrival)}`,
    `Alternate:            ${value(plan.alternate)}`,
    `Departure date:       ${value(plan.date)}`,
    `Departure time:       ${value(plan.time)} UTC`,
    `Cruise level:         ${value(plan.level)}`,
    `Cruise speed:         ${value(plan.speed)}`,
    `SID:                  ${value(plan.sid)}`,
    `Route:                ${value(plan.route)}`,
    `STAR:                 ${value(plan.star)}`,
    `Complete route:       ${value(route)}`,
    "",
    "AIRCRAFT AND CREW",
    `Aircraft type:        ${value(plan.aircraft)}`,
    `Registration:         ${value(plan.registration)}`,
    `Fin number:           ${value(plan.extra?.finNumber)}`,
    `SELCAL:               ${value(plan.extra?.selcal)}`,
    `Mode-S:               ${value(plan.extra?.modeS)}`,
    `Transponder:          ${value(plan.extra?.transponder)}`,
    `Pilot ID:             ${value(plan.extra?.pilotId)}`,
    `Captain:              ${value(plan.extra?.captain)}`,
    `First officer:        ${value(plan.extra?.firstOfficer)}`,
    "",
    "ADDITIONAL INFORMATION",
    `Passengers:           ${value(plan.passengers)}`,
    `Cargo:                ${value(plan.cargo)}`,
    `Remarks:              ${value(plan.remarks)}`,
    `Dispatcher remarks:   ${value(plan.extra?.dispatcherRemarks)}`,
    "",
    "AIRCRAFT DETAILS AND SETTINGS",
    `Taxi time:            ${value(plan.extra?.taxiTime)} minutes`,
    `Taxi out / in:        ${value(plan.extra?.taxiOutIn)}`,
    `Scheduled block:      ${value(plan.extra?.scheduledBlock)}`,
    `Departure runway:     ${value(plan.extra?.departureRunway)}`,
    `Arrival runway:       ${value(plan.extra?.arrivalRunway)}`,
    `Altitude:             ${value(plan.extra?.altitude)}`,
    `Number of alternates: ${value(plan.extra?.alternateCount)}`,
    `Detailed navlog:      ${value(plan.extra?.detailedNavlog)}`,
    `Include NOTAMs:       ${value(plan.extra?.includeNotams)}`,
    `FIR NOTAMs:           ${value(plan.extra?.firNotams)}`,
    "",
    "CREW AND DISPATCH",
    `Pilot ID:             ${value(plan.extra?.pilotId)}`,
    `Captain:              ${value(plan.extra?.captain)}`,
    `First officer:        ${value(plan.extra?.firstOfficer)}`,
    "",
    "================================================================",
    "ATC365 FLIGHT SIMULATION — NOT VALID FOR REAL-WORLD FLIGHT OPERATIONS",
  ].join("\n");

  return <main className="portal-main flight-planner-page flight-preview-page">
    <div className="flight-preview-actions">
      <button className="flight-secondary-button" onClick={() => navigate({ to: "/flightplans" })}><ArrowLeft size={16}/> Back to Flight Planning</button>
      <div>
        <button className="flight-secondary-button" onClick={editFlightPlan}><Pencil size={16}/> Edit flight plan</button>
        <button className="flight-generate-button" onClick={() => window.print()}><Printer size={16}/> Print flight plan</button>
        <button className="flight-secondary-button" onClick={deleteFlightPlan}><Trash2 size={16}/> Delete</button>
      </div>
    </div>
    {notice && <p className="flight-notice" role="status">{notice}</p>}
    <section className="flight-detail-overview">
      <div className="flight-detail-callsign">{flightId}</div>
      <div className="flight-detail-route"><div><small>DEPARTURE</small><strong>{value(plan.departure)}</strong></div><span>→</span><div><small>DESTINATION</small><strong>{value(plan.arrival)}</strong></div></div>
      <div className="flight-detail-stats">
        <div><small>Aircraft</small><strong>{value(plan.aircraft)}</strong></div>
        <div><small>Flight rules</small><strong>{value(plan.rules)}</strong></div>
        <div><small>Cruise level</small><strong>{value(plan.level)}</strong></div>
        <div><small>Departure</small><strong>{value(plan.date)} · {value(plan.time)} UTC</strong></div>
      </div>
    </section>
    <article className="flight-print-document">
      <header><div className="flight-print-brand">ATC365 DISPATCH</div><div className="flight-print-title">FLIGHT PLAN</div><div className="flight-print-meta">SIMULATION DOCUMENT · {flightId}</div></header>
      <pre>{documentText}</pre>
    </article>
  </main>;
}
