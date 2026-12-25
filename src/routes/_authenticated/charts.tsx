import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { getAeronavCharts } from "@/lib/aeronav.functions";
import { supabase } from "@/integrations/supabase/client";

export const Route=createFileRoute("/_authenticated/charts")({
 beforeLoad:async()=>{const {data:auth}=await supabase.auth.getUser();if(!auth.user)throw redirect({to:"/login"});},
 head:()=>({meta:[{title:"Charts — ATC365"},{name:"description",content:"Browse airport charts by airport, ICAO code and chart type."}]}),component:ChartsPage,
});
const CATEGORY_LABELS:Record<string,string>={SID:"SID · Departures",STAR:"STAR · Arrivals",APP:"Approach",ILS:"ILS",GND:"Ground",GROUND:"Ground",TAXI:"Taxi",REF:"Reference"};
function categoryLabel(v:string){return CATEGORY_LABELS[v.toUpperCase()]??v;}
function ChartsPage(){
 const fn=useServerFn(getAeronavCharts);const {data,isLoading,refetch,isFetching,isError}=useQuery({queryKey:["aeronav-charts"],queryFn:()=>fn(),refetchInterval:30*60*1000,staleTime:25*60*1000});
 const customQuery=useQuery({queryKey:["custom-airport-charts"],queryFn:async()=>{const {data,error}=await (supabase as any).from("custom_airport_charts").select("id,icao,iata,airport_name,title,category,url");if(error)throw error;return data??[];},staleTime:60*1000});
 const [airport,setAirport]=useState("all");const [icao,setIcao]=useState("");const [category,setCategory]=useState("all");const [query,setQuery]=useState("");
 const airports=useMemo(()=>{const base=data?.airports??[];const merged=new Map(base.map(a=>[a.icao,{...a,charts:[...a.charts]}]));for(const item of customQuery.data??[]){const airport=merged.get(item.icao)??{icao:item.icao,iata:item.iata??"",name:item.airport_name,charts:[]};airport.charts.push({id:`custom-${item.id}`,title:item.title,category:item.category,link:item.url,viewLink:item.url});merged.set(item.icao,airport);}return Array.from(merged.values());},[data?.airports,customQuery.data]);
 const categories=useMemo(()=>{const s=new Set<string>();airports.forEach(a=>a.charts.forEach(c=>s.add(c.category)));return Array.from(s).sort((a,b)=>categoryLabel(a).localeCompare(categoryLabel(b)));},[airports]);
 const rows=useMemo(()=>{const q=query.trim().toLowerCase(),code=icao.trim().toUpperCase();const out:{icao:string;airportName:string;chart:{id:string;title:string;category:string;viewLink:string}}[]=[];for(const a of airports){if(airport!=="all"&&a.icao!==airport)continue;if(code&&!a.icao.toUpperCase().includes(code))continue;for(const c of a.charts){if(category!=="all"&&c.category!==category)continue;if(q&&!(`${a.icao} ${a.iata} ${a.name} ${c.id} ${c.title} ${c.category}`.toLowerCase().includes(q)))continue;out.push({icao:a.icao,airportName:a.name,chart:c});}}return out;},[airports,airport,icao,category,query]);
 const grouped=useMemo(()=>{const g=new Map<string,typeof rows>();for(const r of rows){const k=`${r.icao} · ${r.airportName}`;if(!g.has(k))g.set(k,[]);g.get(k)!.push(r);}return Array.from(g.entries()).sort((a,b)=>a[0].localeCompare(b[0]));},[rows]);
 const clear=()=>{setAirport("all");setIcao("");setCategory("all");setQuery("");};const hasFilters=airport!=="all"||!!icao||category!=="all"||!!query;
 return <main className="portal-main elibrary-main">
  <section className="elibrary-heading"><h1>Charts</h1><p>Browse airport charts by airport, ICAO code and chart type.</p><p className="elibrary-status">{airports.length} airports · {rows.length} charts</p></section>
  <section className="space-y-3" aria-labelledby="enroute-heading">
   <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="enroute-heading" className="text-lg font-semibold">ENROUTE · PTFS World Map</h2><p className="text-sm text-muted-foreground">AeroNav enroute chart. Pan and zoom inside the chart.</p></div><a className="elibrary-download" href="https://aeronav.space/app" target="_blank" rel="noreferrer">Open full chart</a></div>
   <div className="overflow-hidden rounded-xl border border-border bg-card" style={{height:"min(78vh, 820px)",minHeight:"420px"}}>
    <iframe title="AeroNav PTFS Enroute Chart" src="https://aeronav.space/app" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen className="h-full w-full border-0" />
   </div>
  </section>
  <section className="elibrary-search space-y-3" aria-label="Chart filters">
   <Input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search charts…" aria-label="Search charts"/>
   <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
    <Select value={airport} onValueChange={setAirport}><SelectTrigger><SelectValue placeholder="Airport"/></SelectTrigger><SelectContent><SelectItem value="all">All airports</SelectItem>{airports.map(a=><SelectItem key={a.icao} value={a.icao}>{a.name} ({a.icao})</SelectItem>)}</SelectContent></Select>
    <Input value={icao} onChange={e=>setIcao(e.target.value.replace(/[^a-zA-Z]/g,"").slice(0,4))} placeholder="ICAO code (e.g. IRFD)" aria-label="Filter by ICAO code" maxLength={4}/>
    <Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue placeholder="Chart type"/></SelectTrigger><SelectContent><SelectItem value="all">All chart types</SelectItem>{categories.map(v=><SelectItem key={v} value={v}>{categoryLabel(v)}</SelectItem>)}</SelectContent></Select>
   </div>
   <div className="flex items-center justify-between gap-3"><span className="text-sm text-muted-foreground">{rows.length} matching charts</span>{hasFilters&&<Button type="button" variant="outline" size="sm" onClick={clear}>Clear filters</Button>}</div>
  </section>
  {isLoading||customQuery.isLoading?<p className="elibrary-status">Loading charts…</p>:null}
  {((isError||data?.ok===false)||(customQuery.isError))&&<div className="elibrary-status" role="alert">
    <p>Some charts could not be loaded.</p>
    {isError||data?.ok===false?<p>AeroNav: {data?.error??"The AeroNav request failed. Check the server logs."}</p>:null}
    {customQuery.isError?<p>Custom charts (Supabase): {(customQuery.error as Error)?.message??"Database request failed."}</p>:null}
  </div>}
  {!isLoading&&!customQuery.isLoading&&rows.length===0?<p className="elibrary-status">No charts are currently available. Check the error above, or try refreshing.</p>:
   grouped.map(([key,list])=><section className="space-y-3" key={key}><h2 className="text-lg font-semibold">{key}</h2><div className="elibrary-grid">{list.map(r=><article className="portal-card elibrary-card" key={r.icao+r.chart.id}><div className="elibrary-card-content"><h2>{r.chart.title}</h2><p>{categoryLabel(r.chart.category)} · {r.chart.id}</p><div className="elibrary-card-footer"><span>{r.icao}</span><a className="elibrary-download" href={r.chart.viewLink} target="_blank" rel="noreferrer">Open chart</a></div></div></article>)}</div></section>)
  }
  {!isLoading&&<div className="text-right"><Button variant="outline" size="sm" onClick={()=>void refetch()} disabled={isFetching}>{isFetching?"Refreshing…":"Refresh charts"}</Button></div>}
 </main>;
}
