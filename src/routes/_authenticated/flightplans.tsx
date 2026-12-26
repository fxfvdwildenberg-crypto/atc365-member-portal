import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownUp, Bookmark, Clock3, FileText, Plane, Plus, RotateCcw, RotateCw, Route as RouteIcon, Trash2, ZoomIn, ZoomOut, Maximize2 } from "lucide-react";
import { ATC24_MAP_DATA } from "../../lib/atc24-map-data";
import { supabase } from "@/integrations/supabase/client";
import { FlightPlanPreview } from "./flightplans.preview";

export const Route = createFileRoute("/_authenticated/flightplans")({
  head: () => ({ meta: [{ title: "Flight Planning | ATC365" }, { name: "description", content: "Create and manage ATC365 simulation flight plans." }] }),
  component: FlightPlans,
});

type Plan = { extra: Record<string, string>;
  id: string; airline: string; number: string; departure: string; arrival: string; alternate: string;
  date: string; time: string; aircraft: string; registration: string; rules: string; flightType: string;
  level: string; speed: string; sid: string; route: string; star: string; passengers: string; cargo: string; remarks: string; savedAt: string;
};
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
  const [notice, setNotice] = useState("");
  const navigate = useNavigate();
  useEffect(() => {
    try {
      const editRaw = sessionStorage.getItem("atc365-flightplan-edit");
      if (editRaw) {
        const editPlan = JSON.parse(editRaw) as Plan;
        if (editPlan?.id) setPlan({ ...freshPlan(), ...editPlan, extra: editPlan.extra || {} });
        sessionStorage.removeItem("atc365-flightplan-edit");
      }
    } catch {
      sessionStorage.removeItem("atc365-flightplan-edit");
    }
  }, []);
  useEffect(() => {
    let active = true;
    async function loadSavedPlans() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) { if (active) setSaved([]); return; }
      // Import plans saved by the previous browser-only version into the signed-in account.
      try {
        const legacyRaw = localStorage.getItem("atc365-flightplans-v1");
        if (legacyRaw) {
          const legacyPlans = JSON.parse(legacyRaw) as Plan[];
          if (Array.isArray(legacyPlans) && legacyPlans.length) {
            const rows = legacyPlans.map((item) => {
              const id = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(item.id || "") ? item.id : crypto.randomUUID();
              const migrated = { ...item, id };
              return {
                id, user_id: auth.user.id, airline: item.airline || "", flight_number: item.number || "",
                departure: item.departure || "", arrival: item.arrival || "", alternate: item.alternate || "",
                aircraft: item.aircraft || "", flight_date: item.date || null, departure_time: item.time || "",
                flight_rules: item.rules || "IFR", route: [item.sid, item.route, item.star].filter(Boolean).join(" "),
                plan_data: migrated,
              };
            });
            const { error: importError } = await (supabase as any).from("flightplans").upsert(rows, { onConflict: "id" });
            if (!importError) localStorage.removeItem("atc365-flightplans-v1");
          }
        }
      } catch { /* Keep legacy browser data if it cannot be imported. */ }
      const { data, error } = await (supabase as any).from("flightplans")
        .select("id, plan_data, created_at")
        .eq("user_id", auth.user.id)
        .order("created_at", { ascending: false });
      if (!active) return;
      if (error) { setNotice("Could not load your flightplans from the database."); return; }
      setSaved((data ?? []).map((row: any) => ({ ...row.plan_data, id: row.plan_data?.id || row.id, savedAt: row.plan_data?.savedAt || row.created_at })) as Plan[]);
    }
    void loadSavedPlans();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (tab !== "saved" && tab !== "history") return;
    let active = true;
    async function refreshSavedPlans() {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) {
        if (active) {
          setSaved([]);
          setNotice("Please sign in again to view your saved flightplans.");
        }
        return;
      }
      const { data, error } = await (supabase as any).from("flightplans")
        .select("id, plan_data, created_at")
        .eq("user_id", auth.user.id)
        .order("created_at", { ascending: false });
      if (!active) return;
      if (error) {
        setNotice("Could not load My Flights: " + error.message);
        return;
      }
      setSaved((data ?? []).map((row: any) => ({
        ...row.plan_data,
        id: row.plan_data?.id || row.id,
        savedAt: row.plan_data?.savedAt || row.created_at,
      })) as Plan[]);
    }
    void refreshSavedPlans();
    return () => { active = false; };
  }, [tab]);
  const routeText = useMemo(() => [plan.sid, plan.route, plan.star].filter(Boolean).join(" ").replace(/\s+/g, " ").trim(), [plan.sid, plan.route, plan.star]);
  function set<K extends keyof Plan>(key: K, value: Plan[K]) { setPlan(p => ({ ...p, [key]: value })); setNotice(""); }
  function setExtra(key: string, value: string) { setPlan(p => ({ ...p, extra: { ...(p.extra || {}), [key]: value } })); setNotice(""); }
  async function generate() {
    const dep = plan.departure.trim().toUpperCase(), arr = plan.arrival.trim().toUpperCase();
    const previewPlan = { ...plan, departure: dep, arrival: arr, alternate: plan.alternate.trim().toUpperCase(), airline: plan.airline.trim().toUpperCase(), id: plan.id || crypto.randomUUID(), savedAt: new Date().toISOString() };
    setNotice("Saving flight plan to My Flights…");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) {
        setNotice("Flight plan was not saved: please sign in again.");
        return;
      }
      const { error: saveError } = await (supabase as any).from("flightplans").upsert({
        id: previewPlan.id,
        user_id: auth.user.id,
        airline: previewPlan.airline || "",
        flight_number: previewPlan.number || "",
        departure: previewPlan.departure || "",
        arrival: previewPlan.arrival || "",
        alternate: previewPlan.alternate || "",
        aircraft: previewPlan.aircraft || "",
        flight_date: previewPlan.date || null,
        departure_time: previewPlan.time || "",
        flight_rules: previewPlan.rules || "IFR",
        route: [previewPlan.sid, previewPlan.route, previewPlan.star].filter(Boolean).join(" "),
        plan_data: previewPlan,
        updated_at: new Date().toISOString(),
      }, { onConflict: "id" });
      if (saveError) {
        setNotice("Could not save to My Flights: " + saveError.message);
        return;
      }
      sessionStorage.setItem("atc365-flightplan-preview", JSON.stringify(previewPlan));
      setPlan(previewPlan);
      setNotice("Saved to My Flights. Opening flight plan…");
      window.location.assign(`/flightplans?id=${encodeURIComponent(previewPlan.id)}`);
    } catch (error) {
      setNotice("Could not save flight plan: " + (error instanceof Error ? error.message : "Unknown error"));
    }
  }
  async function remove(id: string) {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setNotice("Please sign in to delete this flight plan."); return; }
    const { error } = await (supabase as any).from("flightplans").delete().eq("id", id).eq("user_id", auth.user.id);
    if (error) { setNotice("Could not delete this flight plan."); return; }
    setSaved(items => items.filter(x => x.id !== id));
    setNotice("Flight plan deleted.");
  }
  function newFlight() { setPlan(freshPlan()); setNotice(""); setTab("new"); }

  // Keep the detail view on the already-working Flight Planning route.
  // This avoids relying on the broken nested/dynamic route matching.
  if (new URLSearchParams(window.location.search).has("id")) return <FlightPlanPreview />;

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
          <PanelHeading icon={<Plane size={17}/>} title="Flight Information" number="01"/>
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
          <PanelHeading icon={<Plane size={17}/>} title="Aircraft Information" number="02"/>
          <div className="flight-form-grid">
            <Field label="Aircraft type" hint="Enter the aircraft ICAO designator manually" value={plan.aircraft} placeholder="A320" onChange={v=>set("aircraft",v.toUpperCase())}/>
            <Field label="Registration" hint="Optional" value={plan.registration} placeholder="PH-AOA" onChange={v=>set("registration",v.toUpperCase())}/>
          </div>
        </section>
        <section className="flight-panel">
          <PanelHeading icon={<FileText size={17}/>} title="Flight Settings" number="03"/>
          <div className="flight-form-grid">
            <div className="flight-field"><label>Flight rules</label><select value={plan.rules} onChange={e=>set("rules",e.target.value)}><option value="IFR">IFR — Instrument Flight Rules</option><option value="VFR">VFR — Visual Flight Rules</option><option value="Y">Y — IFR then VFR</option><option value="Z">Z — VFR then IFR</option></select></div>
            <div className="flight-field"><label>Type of flight</label><select value={plan.flightType} onChange={e=>set("flightType",e.target.value)}><option value="S">S — Scheduled air service</option><option value="N">N — Non-scheduled air transport</option><option value="G">G — General aviation</option><option value="M">M — Military</option><option value="X">X — Other</option></select></div>
            <Field label="Cruise level" value={plan.level} placeholder="FL350" onChange={v=>set("level",v.toUpperCase())}/>
            <Field label="Cruise speed" value={plan.speed} placeholder="N0450" onChange={v=>set("speed",v.toUpperCase())}/>
          </div>
        </section>
        <section className="flight-panel">
          <PanelHeading icon={<RouteIcon size={17}/>} title="Route" number="04"/>
          <div className="flight-form-grid flight-form-grid-single">
            <Field label="SID" hint="Optional" value={plan.sid} placeholder="ANDIK3A" onChange={v=>set("sid",v.toUpperCase())}/>
            <div className="flight-field"><label>Route / Airways / Waypoints</label><textarea rows={4} value={plan.route} onChange={e=>set("route",e.target.value.toUpperCase())} placeholder="ANDIK L980 REDFA DCT LOGAN"/></div>
            <Field label="STAR" hint="Optional" value={plan.star} placeholder="OCK1H" onChange={v=>set("star",v.toUpperCase())}/>
          </div>
          <div className="flight-route-preview"><span>ROUTE PREVIEW</span><p>{routeText || "Your route will appear here…"}</p></div>
        </section>
        <section className="flight-panel">
          <PanelHeading icon={<FileText size={17}/>} title="Additional Information" number="05"/>
          <div className="flight-form-grid">
            <Field label="Passengers" hint="Optional" value={plan.passengers} placeholder="150" onChange={v=>set("passengers",v)}/>
            <div className="flight-field flight-field-full"><label>Remarks</label><textarea rows={3} value={plan.remarks} onChange={e=>set("remarks",e.target.value)} placeholder="Additional information for ATC or your flight…"/></div>
          </div>
        </section>
<details className="flight-advanced-section" open>
<summary><span>Aircraft Details</span></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="atcCallsign" label="ATC callsign" value={plan.extra?.["atcCallsign"] ?? "KLM123"} onChange={v=>setExtra("atcCallsign",v)} /><ExtraField key="finNumber" label="Fin number" value={plan.extra?.["finNumber"] ?? "999"} onChange={v=>setExtra("finNumber",v)} onGenerate={()=>setExtra("finNumber",String(Math.floor(100+Math.random()*900)))}/><ExtraField key="selcal" label="SELCAL" value={plan.extra?.["selcal"] ?? "AB-CD"} onChange={v=>setExtra("selcal",v)} onGenerate={()=>{const a="ABCDEFGHJKLMPRS".split("");const p=[];while(p.length<4){const x=a[Math.floor(Math.random()*a.length)];if(!p.includes(x))p.push(x);}setExtra("selcal",p.slice(0,2).join("")+"-"+p.slice(2).join(""));}}/><ExtraField key="modeS" label="Mode-S code" value={plan.extra?.["modeS"] ?? "A1B2C3"} onChange={v=>setExtra("modeS",v)} onGenerate={()=>setExtra("modeS",Array.from({length:6},()=> "0123456789ABCDEF"[Math.floor(Math.random()*16)]).join(""))}/><ExtraField key="transponder" label="Transponder" value={plan.extra?.["transponder"] ?? "LB1"} onChange={v=>setExtra("transponder",["A","C","S","L","LB1","LB2"][Math.floor(Math.random()*6)])}/></div>
</details>
<details className="flight-advanced-section">
<summary><span>Selections</span></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="taxiTime" label="Taxi time (minutes)" value={plan.extra?.["taxiTime"] ?? "20"} onChange={v=>setExtra("taxiTime",v)} /><ExtraField key="taxiOutIn" label="Taxi out / in" value={plan.extra?.["taxiOutIn"] ?? "8"} onChange={v=>setExtra("taxiOutIn",v)} /><ExtraField key="scheduledBlock" label="Scheduled block time" value={plan.extra?.["scheduledBlock"] ?? "00:00"} onChange={v=>setExtra("scheduledBlock",v)} /><ExtraField key="departureRunway" label="Departure runway" value={plan.extra?.["departureRunway"] ?? "AUTO"} onChange={v=>setExtra("departureRunway",v)} /><ExtraField key="arrivalRunway" label="Arrival runway" value={plan.extra?.["arrivalRunway"] ?? "AUTO"} onChange={v=>setExtra("arrivalRunway",v)} /><ExtraField key="altitude" label="Altitude (feet)" value={plan.extra?.["altitude"] ?? "AUTO"} onChange={v=>setExtra("altitude",v)} /><ExtraField key="alternateCount" label="Number of alternates" value={plan.extra?.["alternateCount"] ?? "1"} onChange={v=>setExtra("alternateCount",v)} /><ExtraField key="detailedNavlog" label="Detailed navlog" value={plan.extra?.["detailedNavlog"] ?? "Enabled"} onChange={v=>setExtra("detailedNavlog",v)} /><ExtraField key="includeNotams" label="Include NOTAMs" value={plan.extra?.["includeNotams"] ?? "Enabled"} onChange={v=>setExtra("includeNotams",v)} /><ExtraField key="firNotams" label="FIR NOTAMs" value={plan.extra?.["firNotams"] ?? "Enabled"} onChange={v=>setExtra("firNotams",v)} /></div>
</details>
<details className="flight-advanced-section">
<summary><span>Text Entries</span></summary>
<div className="flight-form-grid flight-advanced-grid"><ExtraField key="pilotId" label="Pilot ID" value={plan.extra?.["pilotId"] ?? ""} onChange={v=>setExtra("pilotId",v)} /><ExtraField key="captain" label="Captain name" value={plan.extra?.["captain"] ?? ""} onChange={v=>setExtra("captain",v)} /><ExtraField key="firstOfficer" label="First officer name (optional)" value={plan.extra?.["firstOfficer"] ?? ""} onChange={v=>setExtra("firstOfficer",v)} /><ExtraField key="dispatcherRemarks" label="Dispatcher remarks" value={plan.extra?.["dispatcherRemarks"] ?? "Separate remarks with new lines"} onChange={v=>setExtra("dispatcherRemarks",v)} /></div>
</details>
        <div className="flight-submit-row"><button type="button" className="flight-generate-button" onClick={generate}><FileText size={17}/> Generate Flight Plan <span>→</span></button></div>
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
        </section>
      </aside>

    </div>}
    {(tab==="saved"||tab==="history") && <section className="flight-panel flight-saved-panel"><PanelHeading icon={tab==="saved"?<Bookmark size={17}/>:<Clock3 size={17}/>} title={tab==="saved"?"My Flights":"Flight History"}/>
      {saved.length===0?<div className="flight-empty-state"><Plane size={28}/><h3>No saved flights yet</h3><p>Generated flight plans are saved automatically and will appear here.</p><button className="flight-secondary-button" onClick={newFlight}><Plus size={16}/> Create a flight</button></div>:<div className="flight-saved-list">{saved.map(item=><article className="flight-saved-item" key={item.id}><div className="flight-saved-route"><strong>{item.departure}</strong><ArrowDownUp size={16}/><strong>{item.arrival}</strong><span>{item.airline}{item.number}</span></div><div className="flight-saved-meta"><span>{item.aircraft}</span><span>{item.date} · {item.time}Z</span><span>{item.rules}</span>{tab==="history"&&<span>Saved {new Date(item.savedAt).toLocaleString()}</span>}</div><div className="flight-saved-actions"><a className="flight-secondary-button flight-open-link" href={`/flightplans?id=${encodeURIComponent(item.id)}`}>{tab==="history"?"Reuse plan":"Open"}</a>{tab==="saved"&&<button className="flight-icon-button" aria-label="Delete saved flight" onClick={()=>remove(item.id)}><Trash2 size={16}/></button>}</div></article>)}</div>}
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

function PanelHeading({icon,title,number}:{icon:React.ReactNode;title:string;number?:string}) {
  return <div className="flight-panel-heading"><div className="flight-section-icon">{icon}</div><div><h2>{title}</h2></div>{number&&<span className="flight-section-number">{number}</span>}</div>;
}
function Field({label,value,onChange,placeholder,hint,maxLength,type="text"}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;hint?:string;maxLength?:number;type?:string}) {
  return <div className="flight-field"><label>{label}{hint&&<span>{hint}</span>}</label><input type={type} value={value} placeholder={placeholder} maxLength={maxLength} onChange={e=>onChange(e.target.value)}/></div>;
}



function ExtraField({label,value,onChange,onGenerate}:{label:string;value:string;onChange:(v:string)=>void;onGenerate?:()=>void}) {
  return <div className="flight-field flight-extra-field">
    <div className="flight-extra-label-row"><label>{label}</label>{onGenerate && <button type="button" className="flight-random-button" onClick={onGenerate}>Generate random</button>}</div>
    <input value={value} onChange={e=>onChange(e.target.value)} placeholder="AUTO"/>
  </div>;
}
