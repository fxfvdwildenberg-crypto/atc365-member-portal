import {createFileRoute,Link,redirect} from "@tanstack/react-router";
import {useEffect,useState} from "react";
import {supabase} from "@/integrations/supabase/client";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Textarea} from "@/components/ui/textarea";
import {ImagePlus,Trash2,ExternalLink} from "lucide-react";

export const Route=createFileRoute("/_authenticated/admin/partners")({
  beforeLoad:async()=>{
    const {data}=await supabase.auth.getUser();
    if(!data.user) throw redirect({to:"/login"});
    const {data:ok}=await (supabase as any).rpc("has_staff_access");
    if(!ok) throw redirect({to:"/home"});
  },
  component:ReviewPartners
});

function ReviewPartners(){
  const [rows,R]=useState<any[]>([]);
  const [msg,M]=useState("");
  const [busy,B]=useState(false);
  const [name,N]=useState("");
  const [icao,I]=useState("");
  const [website,W]=useState("");
  const [discord,D]=useState("");
  const [description,S]=useState("");
  const [image,Img]=useState<File|null>(null);
  const [preview,P]=useState("");
  const [refreshKey,Refresh]=useState(0);

  async function load(){
    const {data,error}=await (supabase as any).from("virtual_airline_partners").select("*").order("created_at",{ascending:false});
    if(error) M(error.message); else R(data??[]);
  }
  useEffect(()=>{void load()},[refreshKey]);

  function chooseImage(file?:File){
    if(!file){Img(null);P("");return}
    if(!["image/png","image/jpeg","image/webp","image/gif"].includes(file.type)){M("Choose a PNG, JPG, WEBP or GIF image.");return}
    if(file.size>5*1024*1024){M("Image must be 5 MB or smaller.");return}
    Img(file);P(URL.createObjectURL(file));M("");
  }

  async function addPartner(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault();M("");
    if(website.trim()){try{new URL(website.trim())}catch{M("Enter a valid website URL.");return}}
    if(discord.trim()){try{new URL(discord.trim())}catch{M("Enter a valid Discord URL.");return}}
    B(true);
    try{
      const {data:auth}=await supabase.auth.getUser();
      if(!auth.user) throw new Error("Please sign in again.");
      let logo_url:string|null=null;
      if(image){
        const ext=image.name.split(".").pop()?.toLowerCase()||"png";
        const path=`${Date.now()}-${crypto.randomUUID()}.${ext}`;
        const {error:uploadError}=await supabase.storage.from("partner-images").upload(path,image,{contentType:image.type,cacheControl:"3600",upsert:false});
        if(uploadError) throw uploadError;
        logo_url=supabase.storage.from("partner-images").getPublicUrl(path).data.publicUrl;
      }
      const {error}=await (supabase as any).from("virtual_airline_partners").insert({
        name:name.trim(),icao:icao.trim().toUpperCase()||null,
        website_url:website.trim()||null,discord_url:discord.trim()||null,
        description:description.trim(),logo_url,status:"approved",
        applicant_id:null,reviewed_by:auth.user.id,reviewed_at:new Date().toISOString()
      });
      if(error) throw error;
      M("Partner added and published.");
      N("");I("");W("");D("");S("");Img(null);P("");
      Refresh(v=>v+1);
    }catch(err:any){M(err?.message||"Could not add partner.");}
    finally{B(false);}
  }

  async function review(id:string,status:"approved"|"rejected"){
    const {data:auth}=await supabase.auth.getUser();
    const {error}=await (supabase as any).from("virtual_airline_partners").update({status,reviewed_by:auth.user?.id,reviewed_at:new Date().toISOString()}).eq("id",id);
    M(error?error.message:"Application "+status+".");if(!error)Refresh(v=>v+1);
  }
  async function remove(id:string){
    if(!confirm("Delete this partner/application?"))return;
    const {error}=await (supabase as any).from("virtual_airline_partners").delete().eq("id",id);
    M(error?error.message:"Partner deleted.");if(!error)Refresh(v=>v+1);
  }

  return <main className="portal-main account-main">
    <div className="account-heading"><div><Link to="/admin" className="text-sm underline">← Staff</Link><h1>Partner management</h1><p>Add and publish partners directly, or review submitted applications.</p></div></div>

    <section className="account-card mb-6">
      <div className="flex items-center gap-2 mb-2"><ImagePlus size={20}/><h2 className="text-lg font-semibold">Add a partner manually</h2></div>
      <p className="text-sm text-muted-foreground mb-4">This adds the partner directly to the public partner list. No application is required.</p>
      <form onSubmit={addPartner} className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm space-y-2">Partner name<Input value={name} onChange={e=>N(e.target.value)} maxLength={150} required placeholder="Virtual airline name"/></label>
          <label className="block text-sm space-y-2">ICAO code (optional)<Input value={icao} onChange={e=>I(e.target.value)} maxLength={4} placeholder="ABC"/></label>
          <label className="block text-sm space-y-2">Website URL (optional)<Input type="url" value={website} onChange={e=>W(e.target.value)} placeholder="https://example.com"/></label>
          <label className="block text-sm space-y-2">Discord invite URL (optional)<Input type="url" value={discord} onChange={e=>D(e.target.value)} placeholder="https://discord.gg/..."/></label>
        </div>
        <label className="block text-sm space-y-2">Description<Textarea value={description} onChange={e=>S(e.target.value)} maxLength={1000} rows={4} placeholder="Short description of this partner..."/></label>
        <div className="space-y-2">
          <label className="block text-sm font-medium">Partner image (shown above the name)</label>
          {preview?<div className="relative max-w-2xl overflow-hidden rounded-lg border"><img src={preview} alt="Partner image preview" className="h-44 w-full object-cover"/><button type="button" onClick={()=>chooseImage()} className="absolute right-2 top-2 rounded bg-white px-3 py-1 text-sm text-slate-800 shadow">Remove image</button></div>:<label className="flex min-h-28 max-w-2xl cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-5 text-sm text-muted-foreground hover:bg-slate-50"><ImagePlus size={24}/><span>Choose an image (PNG, JPG, WEBP or GIF · max 5 MB)</span><input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" onChange={e=>chooseImage(e.target.files?.[0])}/></label>}
        </div>
        <Button type="submit" disabled={busy}>{busy?"Adding partner…":"Add and publish partner"}</Button>
      </form>
    </section>

    <div className="flex items-center justify-between gap-3 mb-3"><h2 className="text-lg font-semibold">Existing partners and applications</h2><Button type="button" variant="outline" onClick={()=>Refresh(v=>v+1)}>Refresh</Button></div>
    {rows.length?rows.map(p=><article key={p.id} className="account-card mb-3 overflow-hidden">
      {p.logo_url&&<img src={p.logo_url} alt={p.name+" image"} className="mb-4 h-40 w-full rounded-md object-cover"/>}
      <div className="flex flex-wrap justify-between gap-3"><div className="min-w-0"><h3 className="font-semibold">{p.name}</h3><p className="text-xs text-muted-foreground">{p.icao||"No ICAO"} · {p.status} · {new Date(p.created_at).toLocaleDateString()}</p>{p.description&&<p className="text-sm mt-3">{p.description}</p>}<div className="flex flex-wrap gap-3 text-xs mt-2">{p.website_url&&<a className="underline" href={p.website_url} target="_blank" rel="noreferrer">Website <ExternalLink size={11} className="inline"/></a>}{p.discord_url&&<a className="underline" href={p.discord_url} target="_blank" rel="noreferrer">Discord <ExternalLink size={11} className="inline"/></a>}</div></div>
      <div className="flex flex-wrap gap-2 items-start">{p.status==="pending"&&<><Button type="button" onClick={()=>void review(p.id,"approved")}>Approve</Button><Button type="button" variant="outline" onClick={()=>void review(p.id,"rejected")}>Reject</Button></>}{p.status==="rejected"&&<Button type="button" onClick={()=>void review(p.id,"approved")}>Publish</Button>}<Button type="button" variant="outline" onClick={()=>void remove(p.id)}><Trash2 size={14} className="mr-1"/>Delete</Button></div></div>
    </article>):<div className="account-card">No partners or applications yet.</div>}
    {msg&&<p role="status" className="account-message mt-4">{msg}</p>}
  </main>;
}
