import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type Member = { id: string; atc_id: string; discord_username: string; verified: boolean };
export const Route = createFileRoute("/_authenticated/admin/verify")({
  beforeLoad: async () => { const { data: auth } = await supabase.auth.getUser(); if (!auth.user) throw redirect({ to: "/login" }); const { data } = await (supabase as any).rpc("has_staff_access"); if (!data) throw redirect({ to: "/home" }); },
  head: () => ({ meta: [{ title: "Verify members — ATC365" }] }),
  component: VerifyPage,
});
function VerifyPage() {
  const [members,setMembers]=useState<Member[]>([]); const [query,setQuery]=useState(""); const [message,setMessage]=useState("");
  async function load(){ const {data}=await (supabase as any).from("profiles").select("id,atc_id,discord_username,verified").order("atc_id").limit(500); setMembers((data??[]) as Member[]); }
  useEffect(()=>{void load();},[]);
  async function toggle(m:Member){const {error}=await (supabase as any).from("profiles").update({verified:!m.verified}).eq("id",m.id);setMessage(error?error.message:(m.verified?"Verification removed.":"Member verified."));await load();}
  const filtered=members.filter(m=>`${m.atc_id} ${m.discord_username}`.toLowerCase().includes(query.toLowerCase()));
  return <main className="portal-main account-main"><div className="account-heading"><div><p className="text-sm"><Link to="/admin" className="text-primary">← Staff</Link></p><h1>Verify members</h1><p>Manage member verification status.</p></div></div>
    <section className="account-card"><input className="w-full rounded-md border bg-background px-3 py-2" placeholder="Search ATC ID or Discord username…" value={query} onChange={e=>setQuery(e.target.value)}/>
    <div className="admin-list mt-4">{filtered.map(m=><div className="admin-list-row" key={m.id}><div><strong>{m.discord_username||"Unknown member"}</strong><p>{m.atc_id}</p></div><Button type="button" variant={m.verified?"outline":"default"} onClick={()=>void toggle(m)}>{m.verified?"Remove verified":"Verify member"}</Button></div>)}{filtered.length===0&&<p>No members found.</p>}</div></section>
    {message&&<p role="status" className="account-message">{message}</p>}</main>;
}