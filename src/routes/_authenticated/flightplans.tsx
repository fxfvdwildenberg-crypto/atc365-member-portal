import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";

export const Route = createFileRoute("/_authenticated/flightplans")({
  head: () => ({ meta: [{ title: "Dispatch | ATC365" }, { name: "description", content: "Flight dispatch" }] }),
  component: FlightPlans,
});

type Plan = {
  id: string; airline: string; number: string; departure: string; arrival: string; alternate: string;
  date: string; time: string; aircraft: string; registration: string; rules: string; flightType: string;
  level: string; speed: string; sid: string; route: string; star: string; passengers: string; cargo: string; remarks: string; savedAt: string;
};
const KEY = "atc365-flightplans-v1";
const freshPlan = (): Plan => ({
  id: "", airline: "", number: "", departure: "", arrival: "", alternate: "AUTO",
  date: new Date().toISOString().slice(0, 10), time: "12:00", aircraft: "A320", registration: "",
  rules: "IFR", flightType: "S", level: "FL350", speed: "N0450", sid: "", route: "", star: "",
  passengers: "", cargo: "", remarks: "", savedAt: "",
});
function FlightPlans() {
  const [plan, setPlan] = useState<Plan>(freshPlan);
  const [saved, setSaved] = useState<Plan[]>([]);
  const [tab, setTab] = useState<"new" | "edit" | "saved" | "briefing">("new");
  const [generated, setGenerated] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => { try { const raw = localStorage.getItem(KEY); if (raw) setSaved(JSON.parse(raw) as Plan[]); } catch { setSaved([]); } }, []);
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { setNotice("Unable to save in this browser."); } }, [saved]);
  const routeText = useMemo(() => [plan.sid, plan.route, plan.star].filter(Boolean).join(" ").replace(/\\s+/g, " ").trim(), [plan.sid, plan.route, plan.star]);
  function set<K extends keyof Plan>(key: K, value: Plan[K]) { setPlan(p => ({ ...p, [key]: value })); setGenerated(false); setNotice(""); }
  function newFlight() { setPlan(freshPlan()); setGenerated(false); setNotice(""); setTab("new"); }
  function generate() {
    const dep = plan.departure.trim().toUpperCase(), arr = plan.arrival.trim().toUpperCase();
    if (!/^[A-Z]{4}$/.test(dep) || !/^[A-Z]{4}$/.test(arr)) { setNotice("Enter four-letter ICAO airport codes."); return; }
    if (dep === arr) { setNotice("Departure and destination must be different."); return; }
    setPlan(p => ({ ...p, departure: dep, arrival: arr, alternate: p.alternate.toUpperCase(), airline: p.airline.toUpperCase() }));
    setGenerated(true); setTab("briefing"); setNotice("");
  }
  function save() {
    const item = { ...plan, id: plan.id || (crypto.randomUUID?.() ?? String(Date.now())), savedAt: new Date().toISOString() };
    setSaved(items => [item, ...items.filter(x => x.id !== item.id)]); setPlan(item); setNotice("Flight saved."); setTab("saved");
  }
  function load(item: Plan) { setPlan(item); setGenerated(false); setTab("new"); setNotice(""); }
  function remove(id: string) { setSaved(items => items.filter(x => x.id !== id)); }
  const routePoints = routeText.split(/\\s+/).filter(Boolean).slice(0, 12);
  return <main className="portal-main flight-planner-page sb-page">
    <aside className="sb-sidebar">
      <div className="sb-brand">SimBrief<span>ATC365 DISPATCH</span></div>
      <nav className="sb-side-nav">
        <button className={tab==="new"?"selected":""} onClick={newFlight}>New Flight</button>
        <button className={tab==="edit"?"selected":""} onClick={()=>setTab("edit")}>Edit Flight</button>
        <button className={tab==="briefing"?"selected":""} onClick={()=>generated&&setTab("briefing")}>View Flight Plan</button>
        <button className={tab==="saved"?"selected":""} onClick={()=>setTab("saved")}>Saved Flights <span>{saved.length}</span></button>
        <div className="sb-nav-divider"/>
        <button onClick={newFlight}>Dashboard</button>
        <button onClick={()=>setTab("saved")}>Saved Airframes</button>
        <button onClick={()=>setNotice("Aircraft database is not connected.")}>Database</button>
        <button onClick={()=>setNotice("Flight planning guide is not available.")}>User Guide</button>
      </nav>
      <div className="sb-sidebar-footer"><span>ATC365 DISPATCH</span><span>Simulation use only</span></div>
    </aside>
    <section className="sb-app">
      <header className="sb-topbar"><div>DISPATCH SYSTEM <span>/</span> {tab==="new"?"NEW FLIGHT":tab==="edit"?"EDIT FLIGHT":tab==="saved"?"SAVED FLIGHTS":"FLIGHT PLAN"}</div><div className="sb-topbar-right"><span className="sb-cycle"><i/> AIRAC DATABASE</span><span>UTC</span></div></header>
      {notice && <div className="sb-notice">{notice}</div>}
      {(tab==="new"||tab==="edit") && <div className="sb-dispatch-layout">
        <div className="sb-form-column">
          <div className="sb-actionbar">
            <button className="sb-primary" onClick={generate}>Generate Flight</button>
            <button onClick={newFlight}>New Flight</button>
            <button onClick={save}>Save Flight</button>
            <button onClick={()=>{setPlan(freshPlan());setGenerated(false);}}>Reset</button>
          </div>
          <section className="sb-section">
            <SectionTitle title="Flight Info"/>
            <div className="sb-fields sb-flight-fields">
              <Field label="Airline ICAO" value={plan.airline} placeholder="KLM" maxLength={3} onChange={v=>set("airline",v.toUpperCase())}/>
              <Field label="Flight Number" value={plan.number} placeholder="1000" onChange={v=>set("number",v)}/>
              <Field label="Depart" value={plan.departure} placeholder="EHAM" maxLength={4} onChange={v=>set("departure",v.toUpperCase())}/>
              <Field label="Arrive" value={plan.arrival} placeholder="EGLL" maxLength={4} onChange={v=>set("arrival",v.toUpperCase())}/>
              <Field label="Alternate" value={plan.alternate} placeholder="AUTO" maxLength={4} onChange={v=>set("alternate",v.toUpperCase())}/>
              <Field label="Departure Date" value={plan.date} type="date" onChange={v=>set("date",v)}/>
              <Field label="Departure Time (UTC)" value={plan.time} type="time" onChange={v=>set("time",v)}/>
            </div>
          </section>
          <section className="sb-section">
            <SectionTitle title="Aircraft Info"/>
            <div className="sb-fields sb-aircraft-fields">
              <SelectField label="Aircraft Type" value={plan.aircraft} onChange={v=>set("aircraft",v)} options={[["A320","A320 - A320-200"],["A20N","A20N - A320neo"],["A321","A321 - A321-200"],["A332","A332 - A330-200"],["A359","A359 - A350-900"],["B738","B738 - 737-800"],["B38M","B38M - 737 MAX 8"],["B77W","B77W - 777-300ER"],["B789","B789 - 787-9"],["E190","E190 - E190"],["C172","C172 - Cessna 172"]]}/>
              <Field label="Registration" value={plan.registration} placeholder="PH-AOA" onChange={v=>set("registration",v.toUpperCase())}/>
              <Field label="Cruise Level" value={plan.level} placeholder="FL350" onChange={v=>set("level",v.toUpperCase())}/>
              <Field label="Cruise Speed" value={plan.speed} placeholder="N0450" onChange={v=>set("speed",v.toUpperCase())}/>
            </div>
          </section>
          <section className="sb-section">
            <SectionTitle title="Selections"/>
            <div className="sb-fields sb-selection-fields">
              <SelectField label="OFP Layout" value="LIDO" onChange={()=>{}} options={[["LIDO","LIDO"],["SWA","SWA"],["ICAO","ICAO"]]}/>
              <SelectField label="Units" value="KG" onChange={()=>{}} options={[["KG","Kilograms"],["LBS","Pounds"]]}/>
              <SelectField label="Flight Rules" value={plan.rules} onChange={v=>set("rules",v)} options={[["IFR","IFR"],["VFR","VFR"],["Y","Y - IFR then VFR"],["Z","Z - VFR then IFR"]]}/>
              <SelectField label="Type of Flight" value={plan.flightType} onChange={v=>set("flightType",v)} options={[["S","S - Scheduled"],["N","N - Non-scheduled"],["G","G - General aviation"],["M","M - Military"],["X","X - Other"]]}/>
              <Field label="Passengers" value={plan.passengers} placeholder="AUTO" onChange={v=>set("passengers",v)}/>
              <Field label="Cargo (kg)" value={plan.cargo} placeholder="AUTO" onChange={v=>set("cargo",v)}/>
            </div>
          </section>
          <section className="sb-section">
            <SectionTitle title="Optional Entries"/>
            <div className="sb-fields sb-selection-fields">
              <Field label="SID" value={plan.sid} placeholder="AUTO" onChange={v=>set("sid",v.toUpperCase())}/>
              <Field label="STAR" value={plan.star} placeholder="AUTO" onChange={v=>set("star",v.toUpperCase())}/>
              <div className="sb-field sb-wide"><label>Route</label><textarea rows={3} value={plan.route} onChange={e=>set("route",e.target.value.toUpperCase())} placeholder="Enter route, airways and waypoints"/></div>
              <div className="sb-field sb-wide"><label>Remarks</label><textarea rows={2} value={plan.remarks} onChange={e=>set("remarks",e.target.value)} placeholder="Optional remarks"/></div>
            </div>
          </section>
          <div className="sb-bottom-actions"><button className="sb-primary" onClick={generate}>Generate Flight</button><button onClick={save}>Save Flight</button></div>
        </div>
        <div className="sb-map-column">
          <div className="sb-map-toolbar"><span>ROUTE MAP</span><span>WORLD</span><span>+</span><span>−</span></div>
          <div className="sb-map">
            <div className="sb-map-grid"/>
            <svg viewBox="0 0 900 640" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Flight route overview">
              <defs><pattern id="sb-dots" width="38" height="38" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#c7d5d9"/></pattern></defs>
              <rect width="900" height="640" fill="url(#sb-dots)"/>
              <g fill="#e5e8df" stroke="#c8d0c8" strokeWidth="2">
                <path d="M75 100 L130 65 190 75 225 112 210 160 170 180 145 225 110 210 90 165Z M225 240 L270 250 295 295 280 350 255 400 225 370 210 310Z M390 90 L465 60 540 82 565 130 525 170 470 160 435 190 395 155Z M445 220 L510 200 560 240 545 300 500 345 465 310 430 265Z M565 90 L650 55 755 80 810 130 790 185 720 200 675 170 620 180 590 140Z M650 270 L720 250 775 290 755 350 700 370 660 330Z M740 420 L800 405 830 440 800 475 750 465Z"/>
              </g>
              <g fill="none" stroke="#9eafb3" strokeWidth="1" opacity=".8"><path d="M0 160H900 M0 320H900 M0 480H900 M225 0V640 M450 0V640 M675 0V640"/></g>
              <path d="M220 360 Q380 160 650 230" fill="none" stroke="#1b78aa" strokeWidth="4" strokeDasharray="9 7"/>
              <path d="M220 360 Q380 160 650 230" fill="none" stroke="#fff" strokeWidth="1.2" strokeDasharray="9 7"/>
              <g fill="#fff" stroke="#1b78aa" strokeWidth="4"><circle cx="220" cy="360" r="8"/><circle cx="650" cy="230" r="8"/></g>
              <g fill="#26353b" fontFamily="Arial,sans-serif" fontSize="18" fontWeight="700"><text x="190" y="390">{plan.departure||"ORIGIN"}</text><text x="665" y="220">{plan.arrival||"DEST"}</text></g>
              <g fill="#60747a" fontFamily="Arial,sans-serif" fontSize="14"><text x="70" y="40">NORTH AMERICA</text><text x="420" y="40">EUROPE</text><text x="610" y="390">ASIA</text><text x="280" y="540">SOUTH AMERICA</text><text x="530" y="570">AFRICA</text></g>
            </svg>
            <div className="sb-map-legend"><span><i/> Planned route</span><span>{plan.departure||"----"} — {plan.arrival||"----"}</span></div>
          </div>
          <section className="sb-route-card"><div className="sb-route-card-head"><strong>Route</strong><span>{routePoints.length} FIXES</span></div><div className="sb-route-string">{routeText||"No route entered"}</div><div className="sb-route-details"><div><small>DEPARTURE</small><strong>{plan.departure||"----"}</strong></div><div><small>DESTINATION</small><strong>{plan.arrival||"----"}</strong></div><div><small>ALTERNATE</small><strong>{plan.alternate||"----"}</strong></div></div></section>
        </div>
      </div>}
      {tab==="briefing" && <div className="sb-briefing"><div className="sb-actionbar"><button onClick={()=>setTab("new")}>Edit Flight</button><button onClick={()=>window.print()}>Print OFP</button><button onClick={save}>Save Flight</button><button onClick={newFlight}>New Flight</button></div><div className="sb-ofp"><div className="sb-ofp-title"><div><small>ATC365 DISPATCH RELEASE</small><h1>{plan.airline}{plan.number} <span>OPERATIONAL FLIGHT PLAN</span></h1></div><strong>SIMULATION</strong></div><div className="sb-ofp-route"><div><small>FROM</small><b>{plan.departure}</b></div><div><small>TO</small><b>{plan.arrival}</b></div><div><small>ALTERNATE</small><b>{plan.alternate||"----"}</b></div></div><div className="sb-ofp-grid"><Data label="AIRCRAFT" value={plan.aircraft}/><Data label="REGISTRATION" value={plan.registration||"----"}/><Data label="FLIGHT RULES" value={plan.rules}/><Data label="TYPE" value={plan.flightType}/><Data label="CRUISE LEVEL" value={plan.level}/><Data label="CRUISE SPEED" value={plan.speed}/><Data label="DATE" value={plan.date}/><Data label="DEPARTURE (UTC)" value={plan.time}/><Data label="PASSENGERS" value={plan.passengers||"----"}/><Data label="CARGO" value={plan.cargo||"----"}/></div><div className="sb-ofp-block"><small>ROUTE</small><p>{routeText||"NO ROUTE ENTERED"}</p></div>{plan.remarks&&<div className="sb-ofp-block"><small>REMARKS</small><p>{plan.remarks}</p></div>}<div className="sb-ofp-foot">ATC365 SIMULATION FLIGHT PLAN — NOT FOR REAL-WORLD OPERATION OR FILING</div></div></div>}
      {tab==="saved" && <div className="sb-saved"><div className="sb-saved-head"><h1>Saved Flights</h1><button className="sb-primary" onClick={newFlight}>New Flight</button></div>{saved.length===0?<p className="sb-empty">No saved flights.</p>:saved.map(item=><div className="sb-saved-row" key={item.id}><div><strong>{item.departure} — {item.arrival}</strong><span>{item.airline}{item.number} · {item.aircraft} · {item.date} {item.time}Z</span></div><button onClick={()=>load(item)}>Open</button><button onClick={()=>remove(item.id)}>Delete</button></div>)}</div>}
    </section>
  </main>;
}
function SectionTitle({title}:{title:string}) { return <div className="sb-section-title">{title}</div>; }
function Field({label,value,onChange,placeholder,type="text",maxLength}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;type?:string;maxLength?:number}) { return <div className="sb-field"><label>{label}</label><input type={type} value={value} placeholder={placeholder} maxLength={maxLength} onChange={e=>onChange(e.target.value)}/></div>; }
function SelectField({label,value,onChange,options}:{label:string;value:string;onChange:(v:string)=>void;options:string[][]}) { return <div className="sb-field"><label>{label}</label><select value={value} onChange={e=>onChange(e.target.value)}>{options.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></div>; }
function Data({label,value}:{label:string;value:string}) { return <div className="sb-data"><small>{label}</small><strong>{value}</strong></div>; }
