import {createFileRoute,Link} from "@tanstack/react-router";
import {useEffect,useState} from "react";
import {Building2,ExternalLink} from "lucide-react";
import {supabase} from "@/integrations/supabase/client";

export const Route=createFileRoute("/_authenticated/partners")({component:Partners});

function Partners(){
  const [rows,setRows]=useState<any[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  useEffect(()=>{
    let live=true;
    (async()=>{
      const {data,error}=await (supabase as any).from("virtual_airline_partners").select("*").order("created_at",{ascending:false});
      if(!live)return;
      if(error)setError(error.message);else setRows(data??[]);
      setLoading(false);
    })();
    return()=>{live=false};
  },[]);
  const approved=rows.filter(p=>p.status==="approved");
  const pending=rows.filter(p=>p.status==="pending");
  return <main className="portal-main atc365-subpage">
    <section className="atc365-subpage-heading">
      <div className="atc365-home-eyebrow">ATC365 · VIRTUAL AIRLINES</div>
      <h1>Partner list</h1>
      <p>Official ATC365 virtual airline partners.</p>
      <Link to="/partners/apply" className="underline text-sm">Apply to be a partner →</Link>
    </section>
    {loading?<p>Loading partners…</p>:error?<p role="alert">{error}</p>:approved.length?
      <section className="flex flex-col gap-4 w-full">
        {approved.map(p=><article key={p.id} className="portal-card w-full overflow-hidden p-0">
          {p.logo_url?<img src={p.logo_url} alt={p.name+" partner image"} loading="lazy" className="h-56 w-full object-cover"/>:<div className="flex h-20 w-full items-center justify-center bg-slate-100 text-slate-500"><Building2 size={30}/></div>}
          <div className="p-5">
            <h2 className="font-semibold text-lg">{p.name}</h2>
            {p.icao&&<p className="text-xs text-muted-foreground mt-1">{p.icao}</p>}
            {p.description&&<p className="text-sm mt-3">{p.description}</p>}
            <div className="flex flex-wrap gap-4 mt-4">
              {p.website_url&&<a href={p.website_url} target="_blank" rel="noreferrer" className="underline text-sm">Website <ExternalLink size={12} className="inline"/></a>}
              {p.discord_url&&<a href={p.discord_url} target="_blank" rel="noreferrer" className="underline text-sm">Discord <ExternalLink size={12} className="inline"/></a>}
            </div>
          </div>
        </article>)}
      </section>
      :!loading&&!error?<div className="portal-card p-6">No approved partners have been published yet.</div>:null}
    {pending.length>0&&<section className="portal-card p-5 mt-5"><h2 className="font-semibold">Your pending applications</h2>{pending.map(p=><p key={p.id} className="text-sm mt-2">{p.name} · Pending review</p>)}</section>}
  </main>;
}
