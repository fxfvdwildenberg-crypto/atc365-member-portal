import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownUp, Bookmark, Clock3, FileText, Plane, Plus, Printer, RotateCcw, RotateCw, Route as RouteIcon, Trash2, ZoomIn, ZoomOut, Maximize2 } from "lucide-react";
import { ATC24_MAP_DATA } from "../../lib/atc24-map-data";

export const Route = createFileRoute("/_authenticated/flightplans")({
  head: () => ({ meta: [{ title: "Flight Planning | ATC365" }, { name: "description", content: "Create and manage ATC365 simulation flight plans." }] }),
  component: FlightPlans,
});

type Plan = { extra: Record<string, string>;
  id: string; airline: string; number: string; departure: string; arrival: string; alternate: string;
  date: string; time: string; aircraft: string; registration: string; rules: string; flightType: string;
  level: string; speed: string; sid: string; route: string; star: string; passengers: string; cargo: string; remarks: string; savedAt: string;
};
const KEY = "atc365-flightplans-v1";
const freshPlan = (): Plan => ({
  id: "", airline: "", number: "", departure: "", arrival: "", alternate: "",
  date: new Date().toISOString().slice(0, 10), time: "12:00", aircraft: "A320", registration: "",
  rules: "IFR", flightType: "S", level: "FL350", speed: "N0450", sid: "", route: "", star: "",
  passengers: "", cargo: "", remarks: "", extra: {}, savedAt: "",
});

function FlightPlans() {
  const [plan, setPlan] = useState<Plan>(freshPlan);
  const [saved, setSaved] = useState<Plan[]>([]);
  const [tab, setTab] = useState<"new" | "saved" | "history">("new");
  const [generated, setGenerated] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setSaved(JSON.parse(raw) as Plan[]); } catch { setSaved([]); }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { setNotice("Could not save plans in this browser."); }
  }, [saved]);
  const routeText = useMemo(() => [plan.sid, plan.route, plan.star].filter(Boolean).join(" ").replace(/\s+/g, " ").trim(), [plan.sid, plan.route, plan.star]);
  function set<K extends keyof Plan>(key: K, value: Plan[K]) { setPlan(p => ({ ...p, [key]: value })); setGenerated(false); setNotice(""); }
  function setExtra(key: string, value: string) { setPlan(p => ({ ...p, extra: { ...(p.extra || {}), [key]: value } })); setGenerated(false); setNotice(""); }
  function generate() {
    const dep = plan.departure.trim().toUpperCase(), arr = plan.arrival.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(dep) || !/^[A-Z]{4}$/.test(arr)) { setNotice("Enter valid four-letter ICAO codes for departure and arrival."); return; }
    if (dep === arr) { setNotice("Departure and arrival airports must be different."); return; }
    setPlan(p => ({ ...p, departure: dep, arrival: arr, alternate: p.alternate.toUpperCase(), airline: p.airline.toUpperCase() }));
    setGenerated(true);
    setNotice("Preview generated. Route and performance data have not been operationally validated.");
  }
  function save() {
    if (!generated) { setNotice("Generate the flight plan preview before saving."); return; }
    const item = { ...plan, id: plan.id || (crypto.randomUUID?.() ?? String(Date.now())), savedAt: new Date().toISOString() };
    setSaved(items => [item, ...items.filter(x => x.id !== item.id)]);
    setPlan(item); setNotice("Flight plan saved on this device.");
  }
  function load(item: Plan) { setPlan(item); setGenerated(true); setTab("new"); setNotice("Saved flight plan loaded."); }
  function remove(id: string) { setSaved(items => items.filter(x => x.id !== id)); setNotice("Flight plan removed from this device."); }
  function newFlight() { setPlan(freshPlan()); setGenerated(false); setNotice(""); setTab("new"); }

  return <main className="portal-main flight-planner-page">
    <div className="flight-planner-heading">
      <div><div className="flight-eyebrow"><span className="flight-live-dot" /> ATC365 DISPATCH SYSTEM</div><h1>Flight Planning</h1><p>Plan, save and review your ATC365 flights.</p></div>
      <div className="flight-heading-actions"><span className="flight-cycle-label">SIMULATION FLIGHT PLANNING</span><button className="flight-secondary-button" onClick={newFlight}><Plus size={16}/> New flight</button></div>
    </div>
    <div className="flight-tabs" role="tablist">
      <button role="tab" aria-selected={tab==="new"} className={tab==="new"?"active":""} onClick={()=>setTab("new")}><Plane size={16}/> New Flight</button>
      <button role="tab" aria-selected={tab==="saved"} className={tab==="saved"?"active":""} onClick={()=>setTab("saved")}><Bookmark size={16}/> My Flights <span>{saved.length}</span></button>
      <button role="tab" aria-selected={tab==="history"} className={tab==="history"?"active":""} onClick={()=>setTab("history")}><Clock3 size={16}/> Flight History</button>
    </div>
    {notice && <div className="flight-notice" role="status">{notice}</div>}
    {tab==="new" && <div className="flight-workspace">
      <div className="flight-form-column">
        <section className="flight-panel">
          <PanelHeading icon={<Plane size={17}/>} title="Flight Information" subtitle="Airline, route endpoints and departure time." number="01"/>
          <div className="flight-form-grid">
            <Field label="Airline ICAO" hint="Optional" value={plan.airline} placeholder="KLM" maxLength={3} onChange={v=>set("airline",v.toUpperCase())}/>
            <Field label="Flight Number" value={plan.number} placeholder="123" onChange={v=>set("number",v)}/>
            <Field label="Departure ICAO" value={plan.departure} placeholder="EHAM" maxLength={4} onChange={v=>set("departure",v.toUpperCase())}/>
            <Field label="Arrival ICAO" value={plan.arrival} placeholder="EGLL" maxLength={4} onChange={v=>set("arrival",v.toUpperCase())}/>
            <Field label="Alternate ICAO" hint="Optional" value={plan.alternate} placeholder="EGBB" maxLength={4} onChange={v=>set("alternate",v.toUpperCase())}/>
            <Field label="Departure date" type="date" value={plan.date} onChange={v=>set("date",v)}/>
            <Field label="Departure time (UTC)" type="time" value={plan.time} onChange={v=>set("time",v)}/>
          </div>
        </section>
        <section className="flight-panel">
          <PanelHeading icon={<Plane size={17}/>} title="Aircraft Information" subtitle="Select your aircraft and enter its registration." number="02"/>
          <div className="flight-form-grid">
            <div className="flight-field"><label>Aircraft type</label><select value={plan.aircraft} onChange={e=>set("aircraft",e.target.value)}>{[["A320","A320 — Airbus A320"],["A20N","A20N — Airbus A320neo"],["A321","A321 — Airbus A321"],["A332","A332 — Airbus A330-200"],["A359","A359 — Airbus A350-900"],["B738","B738 — Boeing 737-800"],["B38M","B38M — Boeing 737 MAX 8"],["B77W","B77W — Boeing 777-300ER"],["B789","B789 — Boeing 787-9"],["E190","E190 — Embraer E190"],["C172","C172 — Cessna 172"],["OTHER","Other / custom"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>
            <Field label="Registration" hint="Optional" value={plan.registration} placeholder="PH-AOA" onChange={v=>set("registration",v.toUpperCase())}/>
          </div>
        </section>
        <section className="flight-panel">
          <PanelHeading icon={<FileText size={17}/>} title="Flight Settings" subtitle="Flight rules, type, speed and cruise level." number="03"/>
          <div className="flight-form-grid">
            <div className="flight-field"><label>Flight rules</label><select value={plan.rules} onChange={e=>set("rules",e.target.value)}><option value="IFR">IFR — Instrument Flight Rules</option><option value="VFR">VFR — Visual Flight Rules</option><option value="Y">Y — IFR then VFR</option><option value="Z">Z — VFR then IFR</option></select></div>
            <div className="flight-field"><label>Type of flight</label><select value={plan.flightType} onChange={e=>set("flightType",e.target.value)}><option value="S">S — Scheduled air service</option><option value="N">N — Non-scheduled air transport</option><option value="G">G — General aviation</option><option value="M">M — Military</option><option value="X">X — Other</option></select></div>
            <Field label="Cruise level" value={plan.level} placeholder="FL350" onChange={v=>set("level",v.toUpperCase())}/>
            <Field label="Cruise speed" value={plan.speed} placeholder="N0450" onChange={v=>set("speed",v.toUpperCase())}/>
          </div>
        </section>
        <section className="flight-panel">
          <PanelHeading icon={<RouteIcon size={17}/>} title="Route" subtitle="Add your SID, route and STAR." number="04"/>
          <div className="flight-form-grid flight-form-grid-single">
            <Field label="SID" hint="Optional" value={plan.sid} placeholder="ANDIK3A" onChange={v=>set("sid",v.toUpperCase())}/>
            <div className="flight-field"><label>Route / Airways / Waypoints</label><textarea rows={4} value={plan.route} onChange={e=>set("route",e.target.value.toUpperCase())} placeholder="ANDIK L980 REDFA DCT LOGAN"/></div>
            <Field label="STAR" hint="Optional" value={plan.star} placeholder="OCK1H" onChange={v=>set("star",v.toUpperCase())}/>
          </div>
          <div className="flight-route-preview"><span>ROUTE PREVIEW</span><p>{routeText || "Your route will appear here…"}</p></div>
        </section>
        <section className="flight-panel">
          <PanelHeading icon={<FileText size={17}/>} title="Additional Information" subtitle="Optional passenger, cargo and remarks." number="05"/>
          <div className="flight-form-grid">
            <Field label="Passengers" hint="Optional" value={plan.passengers} placeholder="150" onChange={v=>set("passengers",v)}/>
            <Field label="Cargo (kg)" hint="Optional" value={plan.cargo} placeholder="1200" onChange={v=>set("cargo",v)}/>
            <div className="flight-field flight-field-full"><label>Remarks</label><textarea rows={3} value={plan.remarks} onChange={e=>set("remarks",e.target.value)} placeholder="Additional information for ATC or your flight…"/></div>
          </div>
        </section>
<details className="flight-advanced-section" open>
<summary><span>Aircraft Details</span><small>Airframe, performance profiles and aircraft identification.</small></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="airframe" label="Airframe" value={plan.extra?.["airframe"] ?? "e.g. A320-214"} onChange={v=>setExtra("airframe",v)} /><ExtraField key="climbProfile" label="Climb profile" value={plan.extra?.["climbProfile"] ?? "AUTO"} onChange={v=>setExtra("climbProfile",v)} /><ExtraField key="cruiseProfile" label="Cruise profile" value={plan.extra?.["cruiseProfile"] ?? "AUTO"} onChange={v=>setExtra("cruiseProfile",v)} /><ExtraField key="descentProfile" label="Descent profile" value={plan.extra?.["descentProfile"] ?? "AUTO"} onChange={v=>setExtra("descentProfile",v)} /><ExtraField key="atcCallsign" label="ATC callsign" value={plan.extra?.["atcCallsign"] ?? "KLM123"} onChange={v=>setExtra("atcCallsign",v)} /><ExtraField key="fuelFactor" label="Fuel factor" value={plan.extra?.["fuelFactor"] ?? "P00"} onChange={v=>setExtra("fuelFactor",v)} /><ExtraField key="finNumber" label="Fin number" value={plan.extra?.["finNumber"] ?? "999"} onChange={v=>setExtra("finNumber",v)} /><ExtraField key="selcal" label="SELCAL" value={plan.extra?.["selcal"] ?? "ABCD"} onChange={v=>setExtra("selcal",v)} /><ExtraField key="modeS" label="Mode-S code" value={plan.extra?.["modeS"] ?? "A1B2C3"} onChange={v=>setExtra("modeS",v)} /><ExtraField key="equipment" label="ICAO equipment" value={plan.extra?.["equipment"] ?? "SDFGHRWY"} onChange={v=>setExtra("equipment",v)} /><ExtraField key="transponder" label="Transponder" value={plan.extra?.["transponder"] ?? "LB1"} onChange={v=>setExtra("transponder",v)} /><ExtraField key="pbn" label="PBN capability" value={plan.extra?.["pbn"] ?? "A1B1C1D1L1O1S1"} onChange={v=>setExtra("pbn",v)} /></div>
</details>
<details className="flight-advanced-section">
<summary><span>Selections</span><small>OFP, AIRAC, units and flight options.</small></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="ofpLayout" label="OFP layout" value={plan.extra?.["ofpLayout"] ?? "LIDO"} onChange={v=>setExtra("ofpLayout",v)} /><ExtraField key="airac" label="AIRAC cycle" value={plan.extra?.["airac"] ?? "AIRAC 2601"} onChange={v=>setExtra("airac",v)} /><ExtraField key="units" label="Units" value={plan.extra?.["units"] ?? "Kilograms"} onChange={v=>setExtra("units",v)} /><ExtraField key="flightMaps" label="Flight maps" value={plan.extra?.["flightMaps"] ?? "Detailed"} onChange={v=>setExtra("flightMaps",v)} /><ExtraField key="taxiTime" label="Taxi time (minutes)" value={plan.extra?.["taxiTime"] ?? "20"} onChange={v=>setExtra("taxiTime",v)} /><ExtraField key="taxiOutIn" label="Taxi out / in" value={plan.extra?.["taxiOutIn"] ?? "8"} onChange={v=>setExtra("taxiOutIn",v)} /><ExtraField key="scheduledBlock" label="Scheduled block time" value={plan.extra?.["scheduledBlock"] ?? "00:00"} onChange={v=>setExtra("scheduledBlock",v)} /><ExtraField key="departureRunway" label="Departure runway" value={plan.extra?.["departureRunway"] ?? "AUTO"} onChange={v=>setExtra("departureRunway",v)} /><ExtraField key="arrivalRunway" label="Arrival runway" value={plan.extra?.["arrivalRunway"] ?? "AUTO"} onChange={v=>setExtra("arrivalRunway",v)} /><ExtraField key="altitude" label="Altitude (feet)" value={plan.extra?.["altitude"] ?? "AUTO"} onChange={v=>setExtra("altitude",v)} /><ExtraField key="alternateCount" label="Number of alternates" value={plan.extra?.["alternateCount"] ?? "1"} onChange={v=>setExtra("alternateCount",v)} /><ExtraField key="detailedNavlog" label="Detailed navlog" value={plan.extra?.["detailedNavlog"] ?? "Enabled"} onChange={v=>setExtra("detailedNavlog",v)} /><ExtraField key="etopsPlanning" label="ETOPS planning" value={plan.extra?.["etopsPlanning"] ?? "Disabled"} onChange={v=>setExtra("etopsPlanning",v)} /><ExtraField key="stepclimbs" label="Plan stepclimbs" value={plan.extra?.["stepclimbs"] ?? "Enabled"} onChange={v=>setExtra("stepclimbs",v)} /><ExtraField key="runwayAnalysis" label="Runway analysis" value={plan.extra?.["runwayAnalysis"] ?? "Enabled"} onChange={v=>setExtra("runwayAnalysis",v)} /><ExtraField key="includeNotams" label="Include NOTAMs" value={plan.extra?.["includeNotams"] ?? "Enabled"} onChange={v=>setExtra("includeNotams",v)} /><ExtraField key="firNotams" label="FIR NOTAMs" value={plan.extra?.["firNotams"] ?? "Enabled"} onChange={v=>setExtra("firNotams",v)} /></div>
</details>
<details className="flight-advanced-section">
<summary><span>Optional Entries</span><small>Optional load and schedule information.</small></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="passengerCount" label="Passengers" value={plan.extra?.["passengerCount"] ?? "AUTO"} onChange={v=>setExtra("passengerCount",v)} /><ExtraField key="freight" label="Freight (kg)" value={plan.extra?.["freight"] ?? "NONE"} onChange={v=>setExtra("freight",v)} /><ExtraField key="payload" label="Payload (kg)" value={plan.extra?.["payload"] ?? "AUTO"} onChange={v=>setExtra("payload",v)} /><ExtraField key="zfw" label="ZFW (kg)" value={plan.extra?.["zfw"] ?? "AUTO"} onChange={v=>setExtra("zfw",v)} /><ExtraField key="contingency" label="Contingency fuel policy" value={plan.extra?.["contingency"] ?? "Auto"} onChange={v=>setExtra("contingency",v)} /><ExtraField key="reserve" label="Reserve fuel policy" value={plan.extra?.["reserve"] ?? "Auto"} onChange={v=>setExtra("reserve",v)} /><ExtraField key="taxiFuel" label="Taxi fuel (kg)" value={plan.extra?.["taxiFuel"] ?? "AUTO"} onChange={v=>setExtra("taxiFuel",v)} /><ExtraField key="fob" label="FOB (kg)" value={plan.extra?.["fob"] ?? "AUTO"} onChange={v=>setExtra("fob",v)} /><ExtraField key="fod" label="FOD (kg)" value={plan.extra?.["fod"] ?? "AUTO"} onChange={v=>setExtra("fod",v)} /><ExtraField key="melFuel" label="MEL fuel (kg)" value={plan.extra?.["melFuel"] ?? "0"} onChange={v=>setExtra("melFuel",v)} /><ExtraField key="atcFuel" label="ATC fuel (kg)" value={plan.extra?.["atcFuel"] ?? "0"} onChange={v=>setExtra("atcFuel",v)} /><ExtraField key="wxFuel" label="WXX fuel (kg)" value={plan.extra?.["wxFuel"] ?? "0"} onChange={v=>setExtra("wxFuel",v)} /><ExtraField key="extraFuel" label="Extra fuel (kg)" value={plan.extra?.["extraFuel"] ?? "0"} onChange={v=>setExtra("extraFuel",v)} /><ExtraField key="tankering" label="Tankering fuel (kg)" value={plan.extra?.["tankering"] ?? "0"} onChange={v=>setExtra("tankering",v)} /></div>
</details>
<details className="flight-advanced-section">
<summary><span>Text Entries</span><small>Pilot, crew and dispatcher information.</small></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="pilotId" label="Pilot ID" value={plan.extra?.["pilotId"] ?? ""} onChange={v=>setExtra("pilotId",v)} /><ExtraField key="captain" label="Captain name" value={plan.extra?.["captain"] ?? ""} onChange={v=>setExtra("captain",v)} /><ExtraField key="firstOfficer" label="First officer name" value={plan.extra?.["firstOfficer"] ?? ""} onChange={v=>setExtra("firstOfficer",v)} /><ExtraField key="dispatcher" label="Dispatcher name" value={plan.extra?.["dispatcher"] ?? ""} onChange={v=>setExtra("dispatcher",v)} /><ExtraField key="dispatcherRemarks" label="Dispatcher remarks" value={plan.extra?.["dispatcherRemarks"] ?? "Separate remarks with new lines"} onChange={v=>setExtra("dispatcherRemarks",v)} /></div>
</details>
<details className="flight-advanced-section">
<summary><span>Route Finder</span><small>Route generation preferences. Route suggestions are not calculated yet.</small></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="routeType" label="Route type" value={plan.extra?.["routeType"] ?? "Standard"} onChange={v=>setExtra("routeType",v)} /><ExtraField key="estimatedAltitude" label="Estimated altitude (feet)" value={plan.extra?.["estimatedAltitude"] ?? "36000"} onChange={v=>setExtra("estimatedAltitude",v)} /><ExtraField key="oceanicTracks" label="Oceanic tracks" value={plan.extra?.["oceanicTracks"] ?? "Enabled"} onChange={v=>setExtra("oceanicTracks",v)} /><ExtraField key="forceTrack" label="Force track" value={plan.extra?.["forceTrack"] ?? "AUTO"} onChange={v=>setExtra("forceTrack",v)} /><ExtraField key="avoidItems" label="Avoid airways / fixes / SIDs / STARs / FIRs" value={plan.extra?.["avoidItems"] ?? ""} onChange={v=>setExtra("avoidItems",v)} /><ExtraField key="includeSegments" label="Include fixes / segments" value={plan.extra?.["includeSegments"] ?? ""} onChange={v=>setExtra("includeSegments",v)} /></div>
</details>
<details className="flight-advanced-section">
<summary><span>Alternate Airports</span><small>Alternate selection preferences and route constraints.</small></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="alternateDistance" label="Distance (NM)" value={plan.extra?.["alternateDistance"] ?? "400"} onChange={v=>setExtra("alternateDistance",v)} /><ExtraField key="alternateCeiling" label="Ceiling (ft)" value={plan.extra?.["alternateCeiling"] ?? "600"} onChange={v=>setExtra("alternateCeiling",v)} /><ExtraField key="alternateVisibility" label="Visibility (m)" value={plan.extra?.["alternateVisibility"] ?? "3000"} onChange={v=>setExtra("alternateVisibility",v)} /><ExtraField key="alternateRunway" label="Runway length (ft)" value={plan.extra?.["alternateRunway"] ?? "7000"} onChange={v=>setExtra("alternateRunway",v)} /><ExtraField key="avoidAirports" label="Avoid airports (ICAO)" value={plan.extra?.["avoidAirports"] ?? ""} onChange={v=>setExtra("avoidAirports",v)} /><ExtraField key="avoidWeather" label="Avoid TS / FG" value={plan.extra?.["avoidWeather"] ?? "Enabled"} onChange={v=>setExtra("avoidWeather",v)} /><ExtraField key="alternateRoute" label="Alternate route" value={plan.extra?.["alternateRoute"] ?? "DCT"} onChange={v=>setExtra("alternateRoute",v)} /></div>
</details>
<details className="flight-advanced-section">
<summary><span>ETOPS Scenario</span><small>ETOPS scenario inputs. Airport suitability is not calculated.</small></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="etopsThreshold" label="Threshold time" value={plan.extra?.["etopsThreshold"] ?? "60 minutes"} onChange={v=>setExtra("etopsThreshold",v)} /><ExtraField key="etopsTarget" label="Target scenario" value={plan.extra?.["etopsTarget"] ?? "AUTO"} onChange={v=>setExtra("etopsTarget",v)} /><ExtraField key="etopsExclude" label="Exclude airports" value={plan.extra?.["etopsExclude"] ?? ""} onChange={v=>setExtra("etopsExclude",v)} /><ExtraField key="etopsEntry" label="Entry airport" value={plan.extra?.["etopsEntry"] ?? "AUTO"} onChange={v=>setExtra("etopsEntry",v)} /><ExtraField key="etopsExit" label="Exit airport" value={plan.extra?.["etopsExit"] ?? "AUTO"} onChange={v=>setExtra("etopsExit",v)} /><ExtraField key="etopsAlt1" label="Alternate 1" value={plan.extra?.["etopsAlt1"] ?? "NONE"} onChange={v=>setExtra("etopsAlt1",v)} /><ExtraField key="etopsAlt2" label="Alternate 2" value={plan.extra?.["etopsAlt2"] ?? "NONE"} onChange={v=>setExtra("etopsAlt2",v)} /><ExtraField key="etopsAlt3" label="Alternate 3" value={plan.extra?.["etopsAlt3"] ?? "NONE"} onChange={v=>setExtra("etopsAlt3",v)} /><ExtraField key="etopsAlt4" label="Alternate 4" value={plan.extra?.["etopsAlt4"] ?? "NONE"} onChange={v=>setExtra("etopsAlt4",v)} /><ExtraField key="etopsAlt5" label="Alternate 5" value={plan.extra?.["etopsAlt5"] ?? "NONE"} onChange={v=>setExtra("etopsAlt5",v)} /><ExtraField key="etopsAlt6" label="Alternate 6" value={plan.extra?.["etopsAlt6"] ?? "NONE"} onChange={v=>setExtra("etopsAlt6",v)} /></div>
</details>
<details className="flight-advanced-section">
<summary><span>Weather</span><small>Historical weather snapshot settings.</small></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="historicalWeather" label="Historical weather" value={plan.extra?.["historicalWeather"] ?? "Disabled"} onChange={v=>setExtra("historicalWeather",v)} /><ExtraField key="weatherSnapshot" label="Latest snapshot" value={plan.extra?.["weatherSnapshot"] ?? "No snapshot on file"} onChange={v=>setExtra("weatherSnapshot",v)} /><ExtraField key="weatherSource" label="Weather source" value={plan.extra?.["weatherSource"] ?? "Default simulation weather"} onChange={v=>setExtra("weatherSource",v)} /></div>
</details>
        <div className="flight-submit-row"><button className="flight-secondary-button" onClick={save}><Bookmark size={16}/> Save flight</button><button className="flight-generate-button" onClick={generate}><FileText size={17}/> Generate Flight Plan <span>→</span></button></div>
      </div>
      <aside className="flight-side-column">
        <section className="flight-panel flight-chart-panel">
          <div className="flight-side-title"><span>ENROUTE CHART</span><span className="flight-status-pill">CHART 01</span></div>
          <InteractiveRouteMap
            departure={plan.departure}
            arrival={plan.arrival}
            routeText={routeText}
            onAddWaypoint={(code) => set("route", [plan.route, code].filter(Boolean).join(" ").trim())}
          />
          <p className="flight-chart-caption">112 enroute waypoints · 24 airports · Select a waypoint to add it to your route.</p>
        </section>
        <section className="flight-panel flight-side-panel">
          <div className="flight-side-title"><span>FLIGHT SUMMARY</span><span className="flight-status-pill">{generated?"PREVIEW READY":"DRAFT"}</span></div>
          <div className="flight-route-cities"><div><small>DEPARTURE</small><strong>{plan.departure||"----"}</strong><span>{plan.date||"Date not set"}</span></div><ArrowDownUp size={19}/><div><small>ARRIVAL</small><strong>{plan.arrival||"----"}</strong><span>{plan.time||"--:--"}Z</span></div></div>
          <div className="flight-summary-divider"/>
          <SummaryLine label="Flight" value={[plan.airline,plan.number].filter(Boolean).join("")||"Not set"}/>
          <SummaryLine label="Aircraft" value={plan.aircraft}/>
          <SummaryLine label="Rules" value={plan.rules}/>
          <SummaryLine label="Cruise level" value={plan.level||"Not set"}/>
          <SummaryLine label="Alternate" value={plan.alternate||"Not set"}/>
          <SummaryLine label="Route" value={routeText?"Entered":"Not entered"}/>
        </section>
        <section className="flight-panel flight-side-panel flight-side-note"><h3>Dispatch information</h3><p>This page creates flight plans for ATC365 simulation and roleplay. It does not file real-world flight plans or retrieve live weather, NOTAMs, route validation or aircraft performance calculations.</p></section>
        {generated && <section className="flight-panel flight-side-panel"><div className="flight-side-title"><span>PLAN OUTPUT</span><span className="flight-status-pill">LOCAL</span></div><p className="flight-output-copy">Your preview is ready. Save it to My Flights or print a copy for your session.</p><button className="flight-secondary-button flight-full-button" onClick={()=>window.print()}><Printer size={16}/> Print preview</button><button className="flight-generate-button flight-full-button" onClick={save}><Bookmark size={16}/> Save to My Flights</button></section>}
      </aside>
      {generated && <section className="flight-panel flight-ofp-preview">
        <div className="flight-ofp-header"><div><div className="flight-eyebrow">ATC365 DISPATCH</div><h2>Operational Flight Plan Preview</h2></div><span className="flight-status-pill">SIMULATION ONLY</span></div>
        <div className="flight-ofp-route"><div><small>FROM</small><strong>{plan.departure}</strong></div><ArrowDownUp size={20}/><div><small>TO</small><strong>{plan.arrival}</strong></div><div><small>ALTERNATE</small><strong>{plan.alternate||"----"}</strong></div></div>
        <div className="flight-ofp-grid"><SummaryLine label="Flight identification" value={[plan.airline,plan.number].filter(Boolean).join("")||"—"}/><SummaryLine label="Aircraft" value={plan.aircraft}/><SummaryLine label="Registration" value={plan.registration||"—"}/><SummaryLine label="Flight rules / type" value={plan.rules+" / "+plan.flightType}/><SummaryLine label="Cruise level" value={plan.level}/><SummaryLine label="Cruise speed" value={plan.speed}/><SummaryLine label="Departure (UTC)" value={plan.date+" "+plan.time+"Z"}/><SummaryLine label="Passengers / cargo" value={(plan.passengers||"—")+" / "+(plan.cargo||"—")+" kg"}/></div>
        <div className="flight-ofp-route-text"><small>ROUTE</small><p>{routeText||"No route entered"}</p></div>{plan.remarks&&<div className="flight-ofp-route-text"><small>REMARKS</small><p>{plan.remarks}</p></div>}
        <p className="flight-ofp-disclaimer">ATC365 simulation document. Not valid for real-world dispatch, navigation or filing.</p>
      </section>}
    </div>}
    {(tab==="saved"||tab==="history") && <section className="flight-panel flight-saved-panel"><PanelHeading icon={tab==="saved"?<Bookmark size={17}/>:<Clock3 size={17}/>} title={tab==="saved"?"My Flights":"Flight History"} subtitle="Saved flight plans stored in this browser."/>
      {saved.length===0?<div className="flight-empty-state"><Plane size={28}/><h3>No saved flights yet</h3><p>Create a flight plan and select Save flight to see it here.</p><button className="flight-secondary-button" onClick={newFlight}><Plus size={16}/> Create a flight</button></div>:<div className="flight-saved-list">{saved.map(item=><article className="flight-saved-item" key={item.id}><div className="flight-saved-route"><strong>{item.departure}</strong><ArrowDownUp size={16}/><strong>{item.arrival}</strong><span>{item.airline}{item.number}</span></div><div className="flight-saved-meta"><span>{item.aircraft}</span><span>{item.date} · {item.time}Z</span><span>{item.rules}</span>{tab==="history"&&<span>Saved {new Date(item.savedAt).toLocaleString()}</span>}</div><div className="flight-saved-actions"><button className="flight-secondary-button" onClick={()=>load(item)}>{tab==="history"?"Reuse plan":"Open"}</button>{tab==="saved"&&<button className="flight-icon-button" aria-label="Delete saved flight" onClick={()=>remove(item.id)}><Trash2 size={16}/></button>}</div></article>)}</div>}
    </section>}
  </main>;
}


const AIRPORT_BY_CODE = new Map(ATC24_MAP_DATA.airports.map(point => [point.code, point] as const));
const WAYPOINT_BY_CODE = new Map(ATC24_MAP_DATA.waypoints.map(point => [point.code, point] as const));
const ALL_MAP_POINTS = new Map([...AIRPORT_BY_CODE, ...WAYPOINT_BY_CODE]);

function InteractiveRouteMap({ departure, arrival, routeText, onAddWaypoint }: {
  departure: string; arrival: string; routeText: string; onAddWaypoint: (code: string) => void;
}) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const routePoints = useMemo(() => {
    const tokens = routeText.toUpperCase().split(/[\s,]+/).filter(Boolean);
    const codes = [departure.toUpperCase(), ...tokens, arrival.toUpperCase()].filter(Boolean);
    const unique: string[] = [];
    for (const code of codes) {
      if (ALL_MAP_POINTS.has(code) && unique[unique.length - 1] !== code) unique.push(code);
    }
    return unique.map(code => ({ code, point: ALL_MAP_POINTS.get(code)! }));
  }, [departure, arrival, routeText]);
  const routeSet = useMemo(() => new Set(routePoints.map(item => item.code)), [routePoints]);
  const routeLine = routePoints.map(({ point }) => `${(point.x * 1000).toFixed(2)},${(point.y * 834).toFixed(2)}`).join(" ");
  function changeZoom(next: number) { setZoom(Math.max(0.65, Math.min(4, next))); }
  function fitRoute() {
    if (!routePoints.length || !viewportRef.current) { setZoom(1); setPan({ x: 0, y: 0 }); return; }
    const rect = viewportRef.current.getBoundingClientRect();
    const cx = routePoints.reduce((sum, item) => sum + item.point.x, 0) / routePoints.length;
    const cy = routePoints.reduce((sum, item) => sum + item.point.y, 0) / routePoints.length;
    const nextZoom = 1.7;
    setZoom(nextZoom);
    setPan({ x: (0.5 - cx) * rect.width * nextZoom, y: (0.5 - cy) * rect.height * nextZoom });
  }
  function resetMap() { setZoom(1); setRotation(0); setPan({ x: 0, y: 0 }); }
  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("[data-map-point]")) return;
    dragRef.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current) return;
    setPan({ x: dragRef.current.panX + event.clientX - dragRef.current.x, y: dragRef.current.panY + event.clientY - dragRef.current.y });
  }
  function onPointerUp() { dragRef.current = null; }
  function onWheel(event: React.WheelEvent<HTMLDivElement>) {
    event.preventDefault();
    changeZoom(zoom * (event.deltaY < 0 ? 1.12 : 0.89));
  }
  function addWaypoint(code: string) { onAddWaypoint(code); }
  return <div className="flight-interactive-map-wrap">
    <div className="flight-map-toolbar" aria-label="Map controls">
      <div className="flight-map-control-group">
        <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => changeZoom(zoom * 1.2)}><ZoomIn size={15}/></button>
        <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => changeZoom(zoom / 1.2)}><ZoomOut size={15}/></button>
      </div>
      <div className="flight-map-control-group">
        <button type="button" aria-label="Rotate map left" title="Rotate left" onClick={() => setRotation(value => value - 15)}><RotateCcw size={15}/></button>
        <button type="button" aria-label="Rotate map right" title="Rotate right" onClick={() => setRotation(value => value + 15)}><RotateCw size={15}/></button>
      </div>
      <div className="flight-map-control-group">
        <button type="button" aria-label="Fit route" title="Fit route" onClick={fitRoute}><Maximize2 size={15}/></button>
        <button type="button" aria-label="Reset map" title="Reset map" onClick={resetMap}><RotateCcw size={15}/></button>
      </div>
      <span className="flight-map-zoom-label">{Math.round(zoom * 100)}%</span>
    </div>
    <div
      ref={viewportRef}
      className="flight-map-viewport"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onWheel={onWheel}
    >
      <div className="flight-map-stage" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)` }}>
        <img src="/ATC24_Enroute_Chart_1.pdf_20261225_231712_0002.png" alt="ATC24 enroute chart background" draggable={false}/>
        <svg className="flight-map-overlay" viewBox="0 0 1000 834" preserveAspectRatio="none" role="img" aria-label="Airport and waypoint overlay with planned route">
          {routePoints.length > 1 && <polyline className="flight-map-route-line" points={routeLine}/>}
          {ATC24_MAP_DATA.airports.map(point => <g key={point.code} className={routeSet.has(point.code) ? "flight-map-airport is-on-route" : "flight-map-airport"} transform={`translate(${point.x * 1000} ${point.y * 834})`}>
            <rect x="-4" y="-4" width="8" height="8" rx="1"/>
            <text x="7" y="-6">{point.code}</text>
            <title>{point.code} airport</title>
          </g>)}
          {ATC24_MAP_DATA.waypoints.map(point => <g key={point.code} data-map-point className={routeSet.has(point.code) ? "flight-map-waypoint is-on-route" : "flight-map-waypoint"} transform={`translate(${point.x * 1000} ${point.y * 834})`} onClick={() => addWaypoint(point.code)} role="button" tabIndex={0} aria-label={`Add waypoint ${point.code}`} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); addWaypoint(point.code); } }}>
            <circle r="3.2"/>
            <text x="5" y="-5">{point.code}</text>
            <title>{point.code} — add to route</title>
          </g>)}
          {routePoints.map(({ code, point }, index) => <g key={`route-${code}-${index}`} className="flight-map-route-marker" transform={`translate(${point.x * 1000} ${point.y * 834})`}>
            <circle r="7"/>
            <text x="0" y="18">{index + 1}</text>
          </g>)}
        </svg>
      </div>
    </div>
    <div className="flight-map-legend">
      <span><i className="flight-legend-airport"/> Airport</span>
      <span><i className="flight-legend-waypoint"/> Waypoint</span>
      <span><i className="flight-legend-route"/> Route</span>
      <span className="flight-map-hint">Scroll to zoom · Drag to move · Click a waypoint to add it</span>
    </div>
  </div>;
}

function PanelHeading({icon,title,subtitle,number}:{icon:React.ReactNode;title:string;subtitle:string;number?:string}) {
  return <div className="flight-panel-heading"><div className="flight-section-icon">{icon}</div><div><h2>{title}</h2><p>{subtitle}</p></div>{number&&<span className="flight-section-number">{number}</span>}</div>;
}
function Field({label,value,onChange,placeholder,hint,maxLength,type="text"}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;hint?:string;maxLength?:number;type?:string}) {
  return <div className="flight-field"><label>{label}{hint&&<span>{hint}</span>}</label><input type={type} value={value} placeholder={placeholder} maxLength={maxLength} onChange={e=>onChange(e.target.value)}/></div>;
}

const EXTRA_HELP: Record<string, { what: string; how: string; example: string }> = {
  "Airframe": {
    "what": "Welke uitvoering van het vliegtuig je gebruikt.",
    "how": "Vul het vliegtuigtype en eventueel de motorvariant in.",
    "example": "A320-214"
  },
  "Climb profile": {
    "what": "Hoe het vliegtuig tijdens het opstijgen hoger klimt.",
    "how": "Laat AUTO staan als je geen eigen profiel gebruikt.",
    "example": "AUTO"
  },
  "Cruise profile": {
    "what": "Hoe het vliegtuig tijdens het lange rechte stuk vliegt.",
    "how": "Gebruik AUTO of een profielnaam als je die kent.",
    "example": "AUTO"
  },
  "Descent profile": {
    "what": "Hoe het vliegtuig daalt richting de bestemming.",
    "how": "Laat AUTO staan als je geen eigen profiel hebt.",
    "example": "AUTO"
  },
  "ATC callsign": {
    "what": "De naam die de verkeersleider op de radio gebruikt.",
    "how": "Vul de roepnaam in die bij je vlucht hoort.",
    "example": "KLM123"
  },
  "Fuel factor": {
    "what": "Een instelling voor het brandstofverbruik in de planner.",
    "how": "Laat de standaardwaarde staan als je geen eigen waarde hebt.",
    "example": "P00"
  },
  "Fin number": {
    "what": "Een intern nummer waarmee de maatschappij een vliegtuig herkent.",
    "how": "Vul het vlootnummer in als je dat weet.",
    "example": "999"
  },
  "SELCAL": {
    "what": "Een code waarmee een vliegtuig op lange radioverbindingen kan worden opgeroepen.",
    "how": "Vul de vier letters in als je vliegtuig een code heeft.",
    "example": "ABCD"
  },
  "Mode-S code": {
    "what": "Een unieke code die bij de transponder van het vliegtuig hoort.",
    "how": "Vul de hex-code in als je die voor je simulatie hebt.",
    "example": "A1B2C3"
  },
  "ICAO equipment": {
    "what": "Codes die aangeven welke radio- en navigatieapparatuur het vliegtuig heeft.",
    "how": "Gebruik alleen codes die bij jouw gekozen vliegtuig horen.",
    "example": "SDFGHRWY"
  },
  "Transponder": {
    "what": "Een code voor de transpondermogelijkheden van het vliegtuig.",
    "how": "Laat de voorbeeldwaarde staan als je de codes niet kent.",
    "example": "LB1"
  },
  "PBN capability": {
    "what": "Codes die aangeven welke moderne navigatieroutes het vliegtuig kan volgen.",
    "how": "Vul alleen de mogelijkheden in die je voor je simulatie gebruikt.",
    "example": "A1B1C1D1L1O1S1"
  },
  "OFP layout": {
    "what": "Hoe het vluchtplan-document eruit moet zien.",
    "how": "Kies een lay-outnaam die je prettig vindt.",
    "example": "LIDO"
  },
  "AIRAC cycle": {
    "what": "De versie van de navigatiegegevens, zoals routes en waypoints.",
    "how": "Vul de cyclus in die je kaart gebruikt.",
    "example": "AIRAC 2601"
  },
  "Units": {
    "what": "Welke meeteenheden de planner moet tonen.",
    "how": "Kies bijvoorbeeld kilogrammen of pounds.",
    "example": "Kilograms"
  },
  "Flight maps": {
    "what": "Hoe uitgebreid de kaarten bij het vluchtplan moeten zijn.",
    "how": "Kies een kaartniveau.",
    "example": "Detailed"
  },
  "Taxi time (minutes)": {
    "what": "Hoeveel minuten je rekent voor taxiën op de grond.",
    "how": "Vul een aantal minuten in.",
    "example": "20"
  },
  "Taxi out / in": {
    "what": "De tijd voor taxiën vóór vertrek en na aankomst.",
    "how": "Vul de tijd in minuten in.",
    "example": "8"
  },
  "Scheduled block time": {
    "what": "De geplande totale tijd van vertrekhek tot aankomsthek.",
    "how": "Gebruik uren:minuten.",
    "example": "02:15"
  },
  "Departure runway": {
    "what": "De startbaan die je voor de simulatie kiest.",
    "how": "Vul het baannummer in of laat AUTO staan.",
    "example": "18R"
  },
  "Arrival runway": {
    "what": "De landingsbaan die je voor de simulatie kiest.",
    "how": "Vul het baannummer in of laat AUTO staan.",
    "example": "27"
  },
  "Altitude (feet)": {
    "what": "De geplande hoogte in feet.",
    "how": "Vul een hoogte in feet in of gebruik AUTO.",
    "example": "35000"
  },
  "Number of alternates": {
    "what": "Hoeveel reserve-luchthavens je wilt noteren.",
    "how": "Vul een aantal in.",
    "example": "1"
  },
  "Detailed navlog": {
    "what": "Of het plan een uitgebreid overzicht van de routepunten toont.",
    "how": "Gebruik Enabled voor aan of Disabled voor uit.",
    "example": "Enabled"
  },
  "ETOPS planning": {
    "what": "Of je ETOPS-informatie voor een lange route wilt opnemen.",
    "how": "Gebruik Enabled of Disabled; dit wordt hier niet echt berekend.",
    "example": "Disabled"
  },
  "Plan stepclimbs": {
    "what": "Of het plan meerdere hoogtes tijdens de route mag tonen.",
    "how": "Gebruik Enabled of Disabled.",
    "example": "Enabled"
  },
  "Runway analysis": {
    "what": "Of je een baan-overzicht wilt opnemen.",
    "how": "Gebruik Enabled of Disabled; de website berekent de baan niet.",
    "example": "Enabled"
  },
  "Include NOTAMs": {
    "what": "Of belangrijke luchthavenmeldingen in het plan moeten staan.",
    "how": "Gebruik Enabled of Disabled. Er worden hier geen live NOTAMs opgehaald.",
    "example": "Enabled"
  },
  "FIR NOTAMs": {
    "what": "Of meldingen voor gebieden met luchtverkeersleiding moeten worden meegenomen.",
    "how": "Gebruik Enabled of Disabled. Live gegevens zijn niet gekoppeld.",
    "example": "Enabled"
  },
  "Passengers": {
    "what": "Het aantal passagiers in het vliegtuig.",
    "how": "Vul een aantal in.",
    "example": "150"
  },
  "Freight (kg)": {
    "what": "Het gewicht van de vracht in kilogram.",
    "how": "Vul het gewicht in of NONE als er geen vracht is.",
    "example": "1200"
  },
  "Payload (kg)": {
    "what": "Het totale gewicht van passagiers, bagage en vracht.",
    "how": "Vul het totale gewicht in kilogram in, of AUTO.",
    "example": "AUTO"
  },
  "ZFW (kg)": {
    "what": "Het gewicht van vliegtuig en lading zonder brandstof.",
    "how": "Vul een gewicht in kilogram in, of AUTO.",
    "example": "AUTO"
  },
  "Contingency fuel policy": {
    "what": "Een extra brandstofmarge voor onverwachte verschillen tijdens de vlucht.",
    "how": "Gebruik AUTO als je geen eigen simulatie-instelling hebt.",
    "example": "Auto"
  },
  "Reserve fuel policy": {
    "what": "Brandstof die als reserve apart wordt gehouden.",
    "how": "Gebruik AUTO als je dit niet zelf instelt.",
    "example": "Auto"
  },
  "Taxi fuel (kg)": {
    "what": "De brandstof die je voor het taxiën reserveert.",
    "how": "Vul een hoeveelheid in kilogram in, of AUTO.",
    "example": "AUTO"
  },
  "FOB (kg)": {
    "what": "Fuel On Board: de totale brandstof aan boord.",
    "how": "Vul de hoeveelheid in kilogram in, of AUTO.",
    "example": "AUTO"
  },
  "FOD (kg)": {
    "what": "Een extra brandstofveld uit het oorspronkelijke formulier; de afkorting is hier niet duidelijk.",
    "how": "Laat de standaardwaarde staan als je niet weet waarvoor dit veld bedoeld is.",
    "example": "AUTO"
  },
  "MEL fuel (kg)": {
    "what": "Een extra brandstofwaarde die gekoppeld kan zijn aan een defect of beperking.",
    "how": "Vul alleen een simulatiegetal in als je dit bewust gebruikt.",
    "example": "0"
  },
  "ATC fuel (kg)": {
    "what": "Extra brandstof die je in de simulatie reserveert voor vertraging door ATC.",
    "how": "Vul extra kilogrammen in, of 0 als je niets toevoegt.",
    "example": "0"
  },
  "WXX fuel (kg)": {
    "what": "Extra brandstof die je in de simulatie reserveert voor slecht weer.",
    "how": "Vul extra kilogrammen in, of 0 als je niets toevoegt.",
    "example": "0"
  },
  "Extra fuel (kg)": {
    "what": "Een andere extra hoeveelheid brandstof.",
    "how": "Vul extra kilogrammen in, of 0.",
    "example": "0"
  },
  "Tankering fuel (kg)": {
    "what": "Extra brandstof die je meeneemt in plaats van later bij te tanken.",
    "how": "Vul extra kilogrammen in, of 0.",
    "example": "0"
  },
  "Pilot ID": {
    "what": "De gebruikersnaam of het ID van de piloot.",
    "how": "Vul je ATC365- of simulator-ID in.",
    "example": "ATC503563"
  },
  "Captain name": {
    "what": "De naam van de gezagvoerder in je simulatie.",
    "how": "Vul de naam van de captain in.",
    "example": "Alex Smith"
  },
  "First officer name": {
    "what": "De naam van de tweede piloot in je simulatie.",
    "how": "Vul de naam in of laat leeg.",
    "example": "Jordan Lee"
  },
  "Dispatcher name": {
    "what": "De naam van degene die het vluchtplan heeft gemaakt.",
    "how": "Vul je eigen naam of dispatchernaam in.",
    "example": "ATC365 Dispatch"
  },
  "Dispatcher remarks": {
    "what": "Extra notities van degene die het plan maakt.",
    "how": "Schrijf hier korte opmerkingen; meerdere regels mogen.",
    "example": "Check route before session"
  },
  "Route type": {
    "what": "Wat voor soort route je wilt gebruiken.",
    "how": "Vul een voorkeur in; routevoorstellen worden nog niet automatisch gemaakt.",
    "example": "Standard"
  },
  "Estimated altitude (feet)": {
    "what": "De hoogte die als uitgangspunt voor een routevoorstel dient.",
    "how": "Vul een hoogte in feet in.",
    "example": "36000"
  },
  "Oceanic tracks": {
    "what": "Of oceaanroutes in de voorkeuren mogen voorkomen.",
    "how": "Gebruik Enabled of Disabled; er wordt geen actuele track opgehaald.",
    "example": "Enabled"
  },
  "Force track": {
    "what": "Een specifieke oceaanroute die je zelf wilt noemen.",
    "how": "Vul de tracknaam in of laat AUTO staan.",
    "example": "AUTO"
  },
  "Avoid airways / fixes / SIDs / STARs / FIRs": {
    "what": "Routes, punten of gebieden die je liever wilt vermijden.",
    "how": "Zet de namen of codes achter elkaar, gescheiden door spaties.",
    "example": "DCT REDFA"
  },
  "Include fixes / segments": {
    "what": "Punten of routegedeelten die je juist wilt opnemen.",
    "how": "Vul de waypointnamen of segmenten in.",
    "example": "ANDIK REDFA"
  },
  "Distance (NM)": {
    "what": "De gewenste maximale afstand tot een uitwijkluchthaven.",
    "how": "Vul de afstand in zeemijlen in.",
    "example": "400"
  },
  "Ceiling (ft)": {
    "what": "De minimale hoogte van de wolkenbasis die je als voorkeur noteert.",
    "how": "Vul de hoogte in feet in.",
    "example": "600"
  },
  "Visibility (m)": {
    "what": "De minimale zichtafstand die je als voorkeur noteert.",
    "how": "Vul de afstand in meters in.",
    "example": "3000"
  },
  "Runway length (ft)": {
    "what": "De gewenste minimale baanlengte voor een uitwijkluchthaven.",
    "how": "Vul de lengte in feet in.",
    "example": "7000"
  },
  "Avoid airports (ICAO)": {
    "what": "Luchthavens die je niet wilt gebruiken als uitwijkluchthaven.",
    "how": "Vul ICAO-codes in, gescheiden door spaties.",
    "example": "EGLL EHAM"
  },
  "Avoid TS / FG": {
    "what": "Of luchthavens met onweer of mist vermeden moeten worden.",
    "how": "Gebruik Enabled of Disabled.",
    "example": "Enabled"
  },
  "Alternate route": {
    "what": "De routevoorkeur naar je uitwijkluchthaven.",
    "how": "Vul DCT in voor direct of een route die je zelf wilt gebruiken.",
    "example": "DCT"
  },
  "Threshold time": {
    "what": "De tijdsgrens die je in een ETOPS-simulatiescenario gebruikt.",
    "how": "Vul een tijd in minuten in; dit veld rekent niets uit.",
    "example": "60 minutes"
  },
  "Target scenario": {
    "what": "Het ETOPS-scenario dat je wilt beschrijven.",
    "how": "Vul een korte naam in of laat AUTO staan.",
    "example": "AUTO"
  },
  "Exclude airports": {
    "what": "Luchthavens die niet als ETOPS-uitwijkpunt mogen worden genoemd.",
    "how": "Vul ICAO-codes in, gescheiden door spaties.",
    "example": "EGLL LFPG"
  },
  "Entry airport": {
    "what": "De luchthaven waar het ETOPS-deel van je scenario begint.",
    "how": "Vul een ICAO-code in of laat AUTO staan.",
    "example": "AUTO"
  },
  "Exit airport": {
    "what": "De luchthaven waar het ETOPS-deel van je scenario eindigt.",
    "how": "Vul een ICAO-code in of laat AUTO staan.",
    "example": "AUTO"
  },
  "Alternate 1": {
    "what": "Je eerste mogelijke ETOPS-uitwijkluchthaven.",
    "how": "Vul een ICAO-code in of NONE.",
    "example": "NONE"
  },
  "Alternate 2": {
    "what": "Je tweede mogelijke ETOPS-uitwijkluchthaven.",
    "how": "Vul een ICAO-code in of NONE.",
    "example": "NONE"
  },
  "Alternate 3": {
    "what": "Je derde mogelijke ETOPS-uitwijkluchthaven.",
    "how": "Vul een ICAO-code in of NONE.",
    "example": "NONE"
  },
  "Alternate 4": {
    "what": "Je vierde mogelijke ETOPS-uitwijkluchthaven.",
    "how": "Vul een ICAO-code in of NONE.",
    "example": "NONE"
  },
  "Alternate 5": {
    "what": "Je vijfde mogelijke ETOPS-uitwijkluchthaven.",
    "how": "Vul een ICAO-code in of NONE.",
    "example": "NONE"
  },
  "Alternate 6": {
    "what": "Je zesde mogelijke ETOPS-uitwijkluchthaven.",
    "how": "Vul een ICAO-code in of NONE.",
    "example": "NONE"
  },
  "Historical weather": {
    "what": "Of je weer uit een eerdere datum wilt gebruiken.",
    "how": "Gebruik Enabled of Disabled; er is geen live weerkoppeling.",
    "example": "Disabled"
  },
  "Latest snapshot": {
    "what": "Verwijzing naar de laatst opgeslagen weersituatie.",
    "how": "Vul een datum of naam in als je zelf een snapshot hebt.",
    "example": "No snapshot on file"
  },
  "Weather source": {
    "what": "Waar de weersinformatie vandaan zou komen.",
    "how": "Vul een bronnaam in; deze website haalt hier nog geen weergegevens op.",
    "example": "Default simulation weather"
  }
};

function ExtraField({label,value,onChange}:{label:string;value:string;onChange:(v:string)=>void}) {
  const help = EXTRA_HELP[label] ?? { what: "Extra instelling voor je simulatievlucht.", how: "Laat de standaardwaarde staan als je niet zeker weet wat je moet invullen.", example: "AUTO" };
  return <div className="flight-field flight-extra-field">
    <label>{label}</label>
    <small className="flight-field-help">{help.what}</small>
    <small className="flight-field-howto"><strong>Invullen:</strong> {help.how}</small>
    <small className="flight-field-example"><strong>Voorbeeld:</strong> {help.example}</small>
    <input value={value} onChange={e=>onChange(e.target.value)} placeholder="AUTO"/>
  </div>;
}
function SummaryLine({label,value}:{label:string;value:string}) { return <div className="flight-summary-line"><span>{label}</span><strong>{value}</strong></div>; }
