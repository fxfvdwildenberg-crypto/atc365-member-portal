import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowDownUp, Bookmark, Clock3, FileText, Plane, Plus, Printer, Route as RouteIcon, Trash2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/flightplans")({
  head: () => ({ meta: [{ title: "Flight Planning | ATC365" }, { name: "description", content: "Create and manage ATC365 simulation flight plans." }] }),
  component: FlightPlans,
});

type Plan = {
  id: string; airline: string; number: string; departure: string; arrival: string; alternate: string;
  date: string; time: string; aircraft: string; registration: string; rules: string; flightType: string;
  level: string; speed: string; sid: string; route: string; star: string; passengers: string; cargo: string; remarks: string; savedAt: string;
};
const KEY = "atc365-flightplans-v1";
const freshPlan = (): Plan => ({
  id: "", airline: "", number: "", departure: "", arrival: "", alternate: "",
  date: new Date().toISOString().slice(0, 10), time: "12:00", aircraft: "A320", registration: "",
  rules: "IFR", flightType: "S", level: "FL350", speed: "N0450", sid: "", route: "", star: "",
  passengers: "", cargo: "", remarks: "", savedAt: "",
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
        <div className="flight-submit-row"><button className="flight-secondary-button" onClick={save}><Bookmark size={16}/> Save flight</button><button className="flight-generate-button" onClick={generate}><FileText size={17}/> Generate Flight Plan <span>→</span></button></div>
      </div>
      <aside className="flight-side-column">
        <section className="flight-panel flight-chart-panel">
          <div className="flight-side-title"><span>ENROUTE CHART</span><span className="flight-status-pill">CHART 01</span></div>
          <a className="flight-chart-open" href="/ATC24_Enroute_Chart_1.pdf_20261225_231712_0002.png" target="_blank" rel="noreferrer" aria-label="Open enroute chart in a new tab">
            <img src="/ATC24_Enroute_Chart_1.pdf_20261225_231712_0002.png" alt="ATC24 Enroute Chart 1" />
          </a>
          <p className="flight-chart-caption">Enroute chart · Select the chart to open it at full size.</p>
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

function PanelHeading({icon,title,subtitle,number}:{icon:React.ReactNode;title:string;subtitle:string;number?:string}) {
  return <div className="flight-panel-heading"><div className="flight-section-icon">{icon}</div><div><h2>{title}</h2><p>{subtitle}</p></div>{number&&<span className="flight-section-number">{number}</span>}</div>;
}
function Field({label,value,onChange,placeholder,hint,maxLength,type="text"}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;hint?:string;maxLength?:number;type?:string}) {
  return <div className="flight-field"><label>{label}{hint&&<span>{hint}</span>}</label><input type={type} value={value} placeholder={placeholder} maxLength={maxLength} onChange={e=>onChange(e.target.value)}/></div>;
}
function SummaryLine({label,value}:{label:string;value:string}) { return <div className="flight-summary-line"><span>{label}</span><strong>{value}</strong></div>; }
