import { createFileRoute, redirect, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin/add")({
  beforeLoad: async () => { const {data:auth}=await supabase.auth.getUser(); if(!auth.user) throw redirect({to:"/login"}); const {data:staff}=await (supabase as any).from("staff_access").select("role").eq("user_id",auth.user.id).maybeSingle(); if(staff?.role!=="owner") throw redirect({to:"/admin"}); },
  head:()=>({meta:[{title:"Add staff — ATC365"}]}), component:AddStaffPage,
});
function AddStaffPage(){
 const [role,setRole]=useState(""); const [atcId,setAtcId]=useState(""); const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
 useEffect(()=>{void (async()=>{const {data:auth}=await supabase.auth.getUser();if(auth.user){const {data}=await (supabase as any).from("staff_access").select("role").eq("user_id",auth.user.id).maybeSingle();setRole(data?.role??"");}})();},[]);
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setBusy(true);setMessage("");const {data:auth}=await supabase.auth.getUser();if(!auth.user){setMessage("Please sign in again.");setBusy(false);return;}const {data:member}=await (supabase as any).from("profiles").select("id").eq("atc_id",atcId.trim().toUpperCase()).maybeSingle();if(!member){setMessage("No member found with that ATC365 ID.");setBusy(false);return;}if(member.id===auth.user.id){setMessage("You cannot add yourself as staff. Your existing role is kept unchanged.");setBusy(false);return;}const {error}=await (supabase as any).from("staff_access").upsert({user_id:member.id,role:"admin"});setMessage(error?error.message:"Admin access granted.");if(!error)setAtcId("");setBusy(false);}
 return <main className="portal-main account-main"><div className="account-heading"><div><p className="text-sm"><Link to="/admin" className="text-primary">← Staff</Link></p><h1>Add staff</h1><p>Grant admin access to an existing member.</p></div><span className="profile-role-tag">{role.toUpperCase()}</span></div><section className="account-card"><form onSubmit={submit} className="admin-inline-form"><Input value={atcId} onChange={e=>setAtcId(e.target.value)} placeholder="ATC123456" required/><Button type="submit" disabled={busy}>{busy?"Adding…":"Add admin"}</Button></form>{message&&<p role="status" className="account-message mt-4">{message}</p>}</section></main>;
}