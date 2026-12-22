import { createFileRoute, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Map as MapIcon, Search, ExternalLink, RefreshCw, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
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
 const [airport,setAirport]=useState("all");const [icao,setIcao]=useState("");const [category,setCategory]=useState("all");const [query,setQuery]=useState("");
 const airports=data?.airports??[];
 const categories=useMemo(()=>{const s=new Set<string>();airports.forEach(a=>a.charts.forEach(c=>s.add(c.category)));return Array.from(s).sort((a,b)=>categoryLabel(a).localeCompare(categoryLabel(b)));},[airports]);
 const rows=useMemo(()=>{const q=query.trim().toLowerCase(),code=icao.trim().toUpperCase();const out:{icao:string;airportName:string;chart:{id:string;title:string;category:string;viewLink:string}}[]=[];for(const a of airports){if(airport!=="all"&&a.icao!==airport)continue;if(code&&!a.icao.toUpperCase().includes(code))continue;for(const c of a.charts){if(category!=="all"&&c.category!==category)continue;if(q&&!(`${a.icao} ${a.iata} ${a.name} ${c.id} ${c.title} ${c.category}`.toLowerCase().includes(q)))continue;out.push({icao:a.icao,airportName:a.name,chart:c});}}return out;},[airports,airport,icao,category,query]);
 const grouped=useMemo(()=>{const g=new Map<string,typeof rows>();for(const r of rows){const k=`${r.icao} · ${r.airportName}`;if(!g.has(k))g.set(k,[]);g.get(k)!.push(r);}return Array.from(g.entries()).sort((a,b)=>a[0].localeCompare(b[0]));},[rows]);
 const clear=()=>{setAirport("all");setIcao("");setCategory("all");setQuery("");};const hasFilters=airport!=="all"||!!icao||category!=="all"||!!query;
 return <main className="portal-main space-y-6"><header className="flex flex-wrap items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/15 text-primary"><MapIcon className="h-5 w-5"/></div><div className="min-w-0 flex-1"><h1 className="text-2xl font-bold">Charts</h1><p className="text-sm text-muted-foreground">Airport charts · {rows.length} charts · {airports.length} airports</p></div><Button onClick={()=>void refetch()} variant="outline" size="sm" className="gap-2"><RefreshCw className={`h-3.5 w-3.5 ${isFetching?"animate-spin":""}`}/>Refresh</Button></header>
 <section className="space-y-3 rounded-xl border bg-card p-3"><div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4"><div className="relative min-w-0"><Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/><Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search charts…" className="pl-8" aria-label="Search charts"/></div><Select value={airport} onValueChange={setAirport}><SelectTrigger><SelectValue placeholder="Airport"/></SelectTrigger><SelectContent><SelectItem value="all">All airports</SelectItem>{airports.map(a=><SelectItem key={a.icao} value={a.icao}>{a.name} ({a.icao})</SelectItem>)}</SelectContent></Select><Input value={icao} onChange={e=>setIcao(e.target.value.replace(/[^a-zA-Z]/g,"").slice(0,4))} placeholder="ICAO code (e.g. EHAM)" className="font-mono uppercase" maxLength={4}/><Select value={category} onValueChange={setCategory}><SelectTrigger><SelectValue placeholder="Chart type"/></SelectTrigger><SelectContent><SelectItem value="all">All chart types</SelectItem>{categories.map(v=><SelectItem key={v} value={v}>{categoryLabel(v)}</SelectItem>)}</SelectContent></Select></div><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{rows.length} matching charts</span>{hasFilters&&<Button type="button" variant="ghost" size="sm" onClick={clear} className="h-8 gap-1.5 text-xs"><X className="h-3.5 w-3.5"/>Clear filters</Button>}</div></section>
 {isLoading&&<div className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">Loading charts…</div>}
 {!isLoading&&(isError||data?.ok===false)&&<div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">Charts could not be loaded. Please try refreshing.</div>}
 {!isLoading&&!isError&&data?.ok!==false&&rows.length===0&&<div className="rounded-xl border bg-card p-12 text-center text-sm text-muted-foreground">No charts match your filters. Try changing or clearing your filters.</div>}
 {grouped.map(([key,list])=><section key={key} className="space-y-2"><h2 className="text-sm font-mono uppercase tracking-wider text-muted-foreground">{key}</h2><div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">{list.map(r=><a key={r.icao+r.chart.id} href={r.chart.viewLink} target="_blank" rel="noreferrer" className="group flex min-w-0 items-center gap-3 rounded-xl border bg-card px-3 py-3 transition hover:border-primary/50"><Badge variant="outline" className="shrink-0 font-mono text-[10px]">{categoryLabel(r.chart.category)}</Badge><div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{r.chart.title}</div><div className="truncate text-[10px] font-mono text-muted-foreground">{r.chart.id} · {r.icao}</div></div><ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-primary"/></a>)}</div></section>)}
 </main>;
}
