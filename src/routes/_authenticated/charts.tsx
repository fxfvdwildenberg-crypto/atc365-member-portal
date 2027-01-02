import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getAeronavCharts } from "@/lib/aeronav.functions";
import { supabase } from "@/integrations/supabase/client";
import { Map as MapIcon, Plane, Search, FileText, ExternalLink, ChevronRight } from "lucide-react";

export const Route=createFileRoute("/_authenticated/charts")({
 beforeLoad:async()=>{const {data:auth}=await supabase.auth.getUser();if(!auth.user)throw redirect({to:"/login"});},
 head:()=>({meta:[{title:"Charts — ATC365"},{name:"description",content:"Browse and preview airport and enroute charts."}]}),component:ChartsPage,
});
type ChartItem={id:string;title:string;category:string;viewLink:string};
type AirportItem={icao:string;iata:string;name:string;charts:ChartItem[]};
const CATEGORY_LABELS:Record<string,string>={SID:"SID · Departures",STAR:"STAR · Arrivals",APP:"Approach",ILS:"ILS",GND:"Ground",GROUND:"Ground",TAXI:"Taxi",REF:"Reference",ENROUTE:"Enroute","ENR-LOW":"Low-level enroute","ENR-HIGH":"High-level enroute",AREA:"Area chart",VFR:"VFR chart"};
function categoryLabel(v:string){return CATEGORY_LABELS[v.toUpperCase()]??v;}
function ChartsPage(){
 const fn=useServerFn(getAeronavCharts);
 const {data,isLoading,refetch,isFetching,isError}=useQuery({queryKey:["aeronav-charts"],queryFn:()=>fn(),refetchInterval:30*60*1000,staleTime:25*60*1000});
 const customQuery=useQuery({queryKey:["custom-airport-charts"],queryFn:async()=>{const {data,error}=await (supabase as any).from("custom_airport_charts").select("id,chart_scope,icao,iata,airport_name,title,category,url");if(error)throw error;return data??[];},staleTime:60*1000});
 const [mode,setMode]=useState<"airport"|"enroute"|null>(null);
 const [airportCode,setAirportCode]=useState("");
 const [airportSearch,setAirportSearch]=useState("");
 const [type,setType]=useState("");
 const [selectedId,setSelectedId]=useState("");
 const [chartSearch,setChartSearch]=useState("");
 const airports=useMemo(()=>{
  const base=data?.airports??[];
  const merged=new Map<string,AirportItem>(base.map(a=>[a.icao,{...a,charts:a.charts.map(c=>({id:c.id,title:c.title,category:c.category,viewLink:c.viewLink}))}]));
  for(const item of customQuery.data??[]){
   const current=merged.get(item.icao)??{icao:item.icao,iata:item.iata??"",name:item.airport_name,charts:[]};
   current.charts.push({id:`custom-${item.id}`,title:item.title,category:item.category,viewLink:item.url});
   merged.set(item.icao,current);
  }
  return Array.from(merged.values()).sort((a,b)=>a.name.localeCompare(b.name));
 },[data?.airports,customQuery.data]);
 const selectedAirport=airports.find(a=>a.icao===airportCode);\n const enrouteTypes=Array.from(new Set((customQuery.data??[]).filter((c:any)=>c.chart_scope==="enroute").map((c:any)=>c.category))).sort((a:string,b:string)=>categoryLabel(a).localeCompare(categoryLabel(b)));\n const enrouteCharts=(customQuery.data??[]).filter((c:any)=>c.chart_scope==="enroute"&&c.category===type&&`${c.title} ${c.category}`.toLowerCase().includes(chartSearch.toLowerCase()));\n const selectedEnrouteChart=enrouteCharts.find((c:any)=>String(c.id)===selectedId)??enrouteCharts[0];
 const filteredAirports=airports.filter(a=>`${a.name} ${a.icao} ${a.iata}`.toLowerCase().includes(airportSearch.toLowerCase()));
 const types=useMemo(()=>Array.from(new Set((selectedAirport?.charts??[]).map(c=>c.category))).sort((a,b)=>categoryLabel(a).localeCompare(categoryLabel(b))),[selectedAirport]);
 const charts=useMemo(()=> (selectedAirport?.charts??[]).filter(c=>c.category===type&&`${c.title} ${c.id} ${c.category}`.toLowerCase().includes(chartSearch.toLowerCase())),[selectedAirport,type,chartSearch]);
 const selectedChart=charts.find(c=>c.id===selectedId)??charts[0];
 useEffect(()=>{setSelectedId("");setChartSearch("");},[airportCode,type]);
 const reset=()=>{setMode(null);setAirportCode("");setAirportSearch("");setType("");setSelectedId("");setChartSearch("");};
 return <main className="portal-main atc365-subpage">
  <section className="atc365-subpage-heading">
   <div className="atc365-home-eyebrow">ATC365 · FLIGHT DOCUMENTS</div>
   <h1>Charts</h1>
   <p>Find an airport or enroute chart and preview it without leaving the library.</p>
   <p className="text-sm text-muted-foreground mt-2">{airports.length} airports · {airports.reduce((n,a)=>n+a.charts.length,0)} airport charts</p>
  </section>
  <section className="portal-card p-5 space-y-5">
   <div>
    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">1 · Select chart category</p>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
     <button type="button" onClick={()=>{setMode("airport");setAirportCode("");setType("");setSelectedId("");setChartSearch("");}} className={`rounded-xl border p-4 text-left transition-colors ${mode==="airport"?"border-primary bg-primary/10":"border-border hover:bg-muted/60"}`}>
      <span className="flex items-center gap-3"><Plane size={22}/><span><strong className="block">Airport charts</strong><span className="text-sm text-muted-foreground">SIDs, STARs, approaches, ground and more</span></span></span>
     </button>
     <button type="button" onClick={()=>{setMode("enroute");setAirportCode("");setType("");setSelectedId("");setChartSearch("");}} className={`rounded-xl border p-4 text-left transition-colors ${mode==="enroute"?"border-primary bg-primary/10":"border-border hover:bg-muted/60"}`}>
      <span className="flex items-center gap-3"><MapIcon size={22}/><span><strong className="block">Enroute charts</strong><span className="text-sm text-muted-foreground">Route and airspace charts</span></span></span>
     </button>
    </div>
   </div>
   {mode==="airport"&&<>
    <div className="border-t pt-4">
     <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">2 · Select airport</p>
     <div className="relative mb-3"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"/><Input className="pl-9" value={airportSearch} onChange={e=>setAirportSearch(e.target.value)} placeholder="Search airport name or ICAO (e.g. IRFD)"/></div>
     <div className="max-h-52 overflow-y-auto rounded-lg border divide-y">
      {isLoading||customQuery.isLoading?<p className="p-3 text-sm text-muted-foreground">Loading airports…</p>:filteredAirports.slice(0,100).map(a=><button type="button" key={a.icao} onClick={()=>{setAirportCode(a.icao);setType("");}} className={`flex w-full items-center justify-between gap-3 p-3 text-left hover:bg-muted/60 ${airportCode===a.icao?"bg-primary/10":""}`}><span><strong className="block text-sm">{a.name}</strong><span className="text-xs text-muted-foreground">{a.icao}{a.iata?` · ${a.iata}`:""}</span></span><ChevronRight size={16}/></button>)}
      {!isLoading&&filteredAirports.length===0&&<p className="p-3 text-sm text-muted-foreground">No airports found.</p>}
     </div>
    </div>
    {selectedAirport&&<div className="border-t pt-4">
     <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">3 · Select chart type</p>
     <div className="flex flex-wrap gap-2">{types.map(v=><Button key={v} type="button" size="sm" variant={type===v?"default":"outline"} onClick={()=>setType(v)}>{categoryLabel(v)}</Button>)}{types.length===0&&<p className="text-sm text-muted-foreground">No chart types are available for this airport.</p>}</div>
    </div>}
   </>}
   {mode==="enroute"&&<div className="border-t pt-4"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">2 · Select enroute chart type</p><div className="flex flex-wrap gap-2">{enrouteTypes.map(v=><Button key={v} type="button" size="sm" variant={type===v?"default":"outline"} onClick={()=>{setType(v);setSelectedId("");setChartSearch("");}}>{categoryLabel(v)}</Button>)}{enrouteTypes.length===0&&<p className="text-sm text-muted-foreground">No enroute charts have been added yet.</p>}</div></div>}
  </section>
  {mode==="enroute"&&type&&<section className="grid grid-cols-1 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.8fr)] gap-4 items-start">
   <div className="portal-card p-4 min-w-0">
    <div className="mb-3"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">3 · Enroute charts</p><h2 className="font-semibold text-lg mt-1">{categoryLabel(type)}</h2></div>
    <div className="relative mb-3"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"/><Input className="pl-9" value={chartSearch} onChange={e=>setChartSearch(e.target.value)} placeholder="Search enroute charts…"/></div>
    <div className="space-y-1 max-h-[65vh] overflow-y-auto">{enrouteCharts.map((c:any)=><button key={c.id} type="button" onClick={()=>setSelectedId(String(c.id))} className={`w-full rounded-lg p-3 text-left flex gap-3 items-start transition-colors ${String(selectedEnrouteChart?.id)===String(c.id)?"bg-primary/10 border border-primary/30":"hover:bg-muted/60 border border-transparent"}`}><FileText size={17} className="mt-0.5 shrink-0"/><span className="min-w-0"><strong className="block text-sm break-words">{c.title}</strong><span className="text-xs text-muted-foreground">{categoryLabel(c.category)}</span></span></button>)}{enrouteCharts.length===0&&<p className="text-sm text-muted-foreground p-3">No enroute charts match this filter.</p>}</div>
   </div>
   <div className="portal-card p-4 min-w-0">
    <div className="flex items-center justify-between gap-3 mb-3"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">4 · Chart preview</p><h2 className="font-semibold truncate">{selectedEnrouteChart?.title??"Select a chart"}</h2></div>{selectedEnrouteChart&&<a href={selectedEnrouteChart.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-sm underline">Open original <ExternalLink size={13}/></a>}</div>
    {selectedEnrouteChart?<iframe key={selectedEnrouteChart.id} src={selectedEnrouteChart.url.replace(/\\/view(?:\\?.*)?$/,"/preview")} title={selectedEnrouteChart.title} className="w-full rounded-lg border bg-white" style={{height:"min(78vh,900px)",minHeight:"520px"}} allow="fullscreen"/>:<div className="flex min-h-[520px] items-center justify-center rounded-lg border bg-muted/30 text-sm text-muted-foreground">Choose an enroute chart from the list to preview it here.</div>}
    {selectedEnrouteChart&&<p className="text-xs text-muted-foreground mt-2">If the source does not allow embedded previews, use “Open original”.</p>}
   </div>
  </section>}
  {mode==="airport"&&selectedAirport&&type&&<section className="grid grid-cols-1 xl:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.8fr)] gap-4 items-start">
   <div className="portal-card p-4 min-w-0">
    <div className="mb-3"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">4 · Charts</p><h2 className="font-semibold text-lg mt-1">{selectedAirport.name}</h2><p className="text-sm text-muted-foreground">{selectedAirport.icao} · {categoryLabel(type)}</p></div>
    <div className="relative mb-3"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"/><Input className="pl-9" value={chartSearch} onChange={e=>setChartSearch(e.target.value)} placeholder="Search this chart list…"/></div>
    <div className="space-y-1 max-h-[65vh] overflow-y-auto">
     {charts.map(c=><button key={c.id} type="button" onClick={()=>setSelectedId(c.id)} className={`w-full rounded-lg p-3 text-left flex gap-3 items-start transition-colors ${(selectedChart?.id===c.id)?"bg-primary/10 border border-primary/30":"hover:bg-muted/60 border border-transparent"}`}><FileText size={17} className="mt-0.5 shrink-0"/><span className="min-w-0"><strong className="block text-sm break-words">{c.title}</strong><span className="text-xs text-muted-foreground">{c.id}</span></span></button>)}
     {charts.length===0&&<p className="text-sm text-muted-foreground p-3">No charts match this type.</p>}
    </div>
   </div>
   <div className="portal-card p-4 min-w-0">
    <div className="flex items-center justify-between gap-3 mb-3"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">5 · Chart preview</p><h2 className="font-semibold truncate">{selectedChart?.title??"Select a chart"}</h2></div>{selectedChart&&<a href={selectedChart.viewLink} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-sm underline">Open original <ExternalLink size={13}/></a>}</div>
    {selectedChart?<iframe key={selectedChart.id} src={selectedChart.viewLink.replace(/\/view(?:\?.*)?$/,"/preview")} title={selectedChart.title} className="w-full rounded-lg border bg-white" style={{height:"min(78vh,900px)",minHeight:"520px"}} allow="fullscreen" />:<div className="flex min-h-[520px] items-center justify-center rounded-lg border bg-muted/30 text-sm text-muted-foreground">Choose a chart from the list to preview it here.</div>}
    {selectedChart&&<p className="text-xs text-muted-foreground mt-2">If the source does not allow embedded previews, use “Open original”.</p>}
   </div>
  </section>}
  <div className="flex justify-end gap-2">{mode&&<Button type="button" variant="outline" onClick={reset}>Start over</Button>}<Button type="button" variant="outline" onClick={()=>void refetch()} disabled={isFetching}>{isFetching?"Refreshing…":"Refresh charts"}</Button></div>
  {(isError||data?.ok===false||customQuery.isError)&&<div className="portal-card p-4 text-sm" role="alert"><p>Some charts could not be loaded.</p>{(isError||data?.ok===false)&&<p>AeroNav: {data?.error??"The AeroNav request failed."}</p>}{customQuery.isError&&<p>Custom charts: {(customQuery.error as Error)?.message??"Database request failed."}</p>}</div>}
 </main>;
}
