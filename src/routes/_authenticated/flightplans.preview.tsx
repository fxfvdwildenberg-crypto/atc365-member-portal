import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Printer, Pencil } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/flightplans/preview")({
  head: () => ({ meta: [{ title: "Flight Plan | ATC365" }] }),
  component: FlightPlanPreview,
});

type Plan = {
  id: string; airline: string; number: string; departure: string; arrival: string; alternate: string;
  date: string; time: string; aircraft: string; registration: string; rules: string; flightType: string;
  level: string; speed: string; sid: string; route: string; star: string; passengers: string; remarks: string;
  extra?: Record<string, string>; savedAt: string;
};
const PREVIEW_KEY = "atc365-flightplan-preview";
const value = (input?: string) => input?.trim() || "—";

function FlightPlanPreview() {
  const navigate = useNavigate();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [notice, setNotice] = useState("");
  const route = useMemo(() => plan ? [plan.sid, plan.route, plan.star].filter(Boolean).join(" ").replace(/\s+/g, " ").trim() : "", [plan]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(PREVIEW_KEY);
      if (raw) setPlan(JSON.parse(raw) as Plan);
    } catch { setPlan(null); }
  }, []);

  const autoSaveStarted = useRef(false);

  useEffect(() => {
    if (!plan || autoSaveStarted.current) return;
    autoSaveStarted.current = true;

    const savePlan = async () => {
      setNotice("Saving to My Flights…");
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError || !auth.user) {
          setNotice("Could not save: please sign in again.");
          return;
        }

        const { error } = await (supabase as any).from("flightplans").upsert({
          id: plan.id,
          user_id: auth.user.id,
          airline: plan.airline || "",
          flight_number: plan.number || "",
          departure: plan.departure || "",
          arrival: plan.arrival || "",
          alternate: plan.alternate || "",
          aircraft: plan.aircraft || "",
          flight_date: plan.date || null,
          departure_time: plan.time || "",
          flight_rules: plan.rules || "IFR",
          route: [plan.sid, plan.route, plan.star].filter(Boolean).join(" "),
          plan_data: plan,
          updated_at: new Date().toISOString(),
        }, { onConflict: "id" });

        if (error) {
          setNotice("Could not save to My Flights: " + error.message);
          return;
        }
        setNotice("Automatically saved to My Flights.");
      } catch (error) {
        setNotice("Could not save to My Flights: " + (error instanceof Error ? error.message : "Unknown error"));
      }
    };

    void savePlan();
  }, [plan]);

  if (!plan) return <main className="portal-main flight-planner-page flight-preview-page">
    <button className="flight-secondary-button" onClick={() => navigate({ to: "/flightplans" })}><ArrowLeft size={16}/> Back to Flight Planning</button>
    <section className="flight-panel"><h1>Flight plan not found</h1><p>Create a flight plan first to view its generated document.</p></section>
  </main>;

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
      </div>
    </div>
    {notice && <p className="flight-notice" role="status">{notice}</p>}
    <article className="flight-print-document">
      <header><div className="flight-print-brand">ATC365 DISPATCH</div><div className="flight-print-title">FLIGHT PLAN</div><div className="flight-print-meta">SIMULATION DOCUMENT · {flightId}</div></header>
      <pre>{documentText}</pre>
    </article>
  </main>;
}
