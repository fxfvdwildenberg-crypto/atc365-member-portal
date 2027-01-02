import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";

type Chart = { id: string; chart_scope: "airport" | "enroute"; icao: string | null; airport_name: string | null; iata: string | null; title: string; category: string; url: string; created_at: string };
const AIRPORT_TYPES = ["SID", "STAR", "APP", "ILS", "GND", "TAXI", "REF"];
const ENROUTE_TYPES = ["ENR-LOW", "ENR-HIGH", "AREA", "VFR"];
const TYPE_LABELS: Record<string,string> = { SID:"SID · Departures", STAR:"STAR · Arrivals", APP:"Approach", ILS:"ILS", GND:"Ground", TAXI:"Taxi", REF:"Reference", "ENR-LOW":"Low-level enroute", "ENR-HIGH":"High-level enroute", AREA:"Area chart", VFR:"VFR chart" };

export const Route = createFileRoute("/_authenticated/admin/charts")({ head: () => ({ meta: [{ title: "Manage charts — ATC365" }] }), component: ManageChartsPage });

function ManageChartsPage() {
 const [charts,setCharts]=useState<Chart[]>([]);
 const [scope,setScope]=useState<"airport"|"enroute">("airport");
 const [icao,setIcao]=useState(""),[airport,setAirport]=useState(""),[iata,setIata]=useState(""),[title,setTitle]=useState(""),[category,setCategory]=useState("APP"),[url,setUrl]=useState("");
 const [busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const typeOptions=scope==="airport"?AIRPORT_TYPES:ENROUTE_TYPES;
 const counts=useMemo(()=>({airport:charts.filter(c=>(c.chart_scope??"airport")==="airport").length,enroute:charts.filter(c=>c.chart_scope==="enroute").length}),[charts]);

 async function load(){const {data,error}=await (supabase as any).from("custom_airport_charts").select("*").order("chart_scope").order("icao").order("title");if(error)setMessage(error.message);else setCharts((data??[]) as Chart[]);}
 useEffect(()=>{void load();},[]);
 function changeScope(v:"airport"|"enroute"){setScope(v);setCategory(v==="airport"?"APP":"ENR-LOW");setIcao("");setAirport("");setIata("");}
 async function add(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  const code=icao.trim().toUpperCase();
  let parsed:URL;try{parsed=new URL(url.trim());}catch{setMessage("Enter a valid chart URL.");return;}
  if(scope==="airport"&&(!/^[A-Z]{4}$/.test(code)||!airport.trim())){setMessage("Airport charts need a four-letter ICAO code and airport name.");return;}
  if(!["http:","https:"].includes(parsed.protocol)){setMessage("Only HTTP(S) chart URLs are supported.");return;}
  setBusy(true);setMessage("");
  const record={chart_scope:scope,icao:scope==="airport"?code:null,airport_name:scope==="airport"?airport.trim():null,iata:scope==="airport"?(iata.trim().toUpperCase()||null):null,title:title.trim(),category,url:parsed.toString()};
  const {error}=await (supabase as any).from("custom_airport_charts").insert(record);
  if(error)setMessage(error.message);else{setMessage(scope==="airport"?"Airport chart added to its airport and chart-type list.":"Enroute chart added to its enroute category list.");setIcao("");setAirport("");setIata("");setTitle("");setCategory(scope==="airport"?"APP":"ENR-LOW");setUrl("");await load();}
  setBusy(false);
 }
 async function remove(c:Chart){if(!window.confirm(`Delete "${c.title}"?`))return;const {error}=await (supabase as any).from("custom_airport_charts").delete().eq("id",c.id);setMessage(error?error.message:"Chart deleted.");if(!error)await load();}
 return <main className="portal-main account-main">
  <div className="account-heading"><div><p className="text-sm"><Link to="/admin" className="text-primary">← Staff</Link></p><h1>Manage charts</h1><p>Add charts and assign them to the correct library filters.</p></div></div>
  <section className="account-card">
   <h2>Add chart</h2>
   <form onSubmit={add} className="admin-form">
    <div className="account-field"><label htmlFor="chart-scope">Chart collection</label><Select value={scope} onValueChange={v=>changeScope(v as "airport"|"enroute")}><SelectTrigger id="chart-scope"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="airport">Airport chart</SelectItem><SelectItem value="enroute">Enroute chart</SelectItem></SelectContent></Select></div>
    {scope==="airport"&&<>
     <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="account-field"><label htmlFor="chart-icao">ICAO code</label><Input id="chart-icao" value={icao} onChange={e=>setIcao(e.target.value.replace(/[^a-z]/gi,"").slice(0,4))} placeholder="IRFD" maxLength={4} required /></div>
      <div className="account-field"><label htmlFor="chart-iata">IATA code (optional)</label><Input id="chart-iata" value={iata} onChange={e=>setIata(e.target.value.replace(/[^a-z]/gi,"").slice(0,3))} placeholder="IFD" maxLength={3} /></div>
     </div>
     <div className="account-field"><label htmlFor="chart-airport">Airport name</label><Input id="chart-airport" value={airport} onChange={e=>setAirport(e.target.value)} maxLength={120} required /></div>
    </>}
    <div className="account-field"><label htmlFor="chart-title">Chart title</label><Input id="chart-title" value={title} onChange={e=>setTitle(e.target.value)} placeholder={scope==="airport"?"ILS Runway 25":"Europe high-level enroute"} maxLength={150} required /></div>
    <div className="account-field"><label htmlFor="chart-category">Chart type / filter</label><Select value={category} onValueChange={setCategory}><SelectTrigger id="chart-category"><SelectValue /></SelectTrigger><SelectContent>{typeOptions.map(v=><SelectItem key={v} value={v}>{TYPE_LABELS[v]}</SelectItem>)}</SelectContent></Select></div>
    <div className="account-field"><label htmlFor="chart-url">Chart URL</label><Input id="chart-url" type="url" value={url} onChange={e=>setUrl(e.target.value)} placeholder="https://…" required /></div>
    <Button type="submit" disabled={busy}>{busy?"Adding…":"Add chart"}</Button>
   </form>
  </section>
  <section className="account-card"><h2>Custom charts ({charts.length})</h2><p className="text-sm text-muted-foreground mb-3">{counts.airport} airport · {counts.enroute} enroute</p><div className="admin-list">{charts.map(c=><div className="admin-list-row" key={c.id}><div><strong>{c.title}</strong><p>{c.chart_scope==="enroute"?"Enroute":`${c.icao} · ${c.airport_name}`} · {TYPE_LABELS[c.category]??c.category}</p></div><Button type="button" variant="outline" onClick={()=>void remove(c)}>Delete</Button></div>)}{charts.length===0&&<p>No custom charts added yet.</p>}</div></section>
  {message&&<p role="status" className="account-message">{message}</p>}
 </main>;
}
