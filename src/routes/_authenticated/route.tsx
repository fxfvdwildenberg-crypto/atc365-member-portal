import { createFileRoute, Outlet, redirect, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route=createFileRoute("/_authenticated")({ssr:false,beforeLoad:async()=>{const {data,error}=await supabase.auth.getUser();if(error||!data.user)throw redirect({to:"/login"});},component:AuthenticatedLayout});

function AuthenticatedLayout(){
  const [resourcesOpen,setResourcesOpen]=useState(false);
  return <div className="portal-shell">
    <header className="portal-nav">
      <nav className="portal-nav-inner">
        <Link to="/home" className="portal-brand" aria-label="ATC365 dashboard"><img src="/2_20261220_154729_0001.png" alt="ATC365 logo"/></Link>
        <div className="portal-nav-actions">
          <div className="resources-nav">
            <button type="button" className="elibrary-nav-link resources-trigger" aria-expanded={resourcesOpen} aria-controls="resources-menu" onClick={()=>setResourcesOpen(open=>!open)}>
              Resources <span className={resourcesOpen?"resources-chevron is-open":"resources-chevron"} aria-hidden="true">⌄</span>
            </button>
            <div id="resources-menu" className={resourcesOpen?"resources-menu is-open":"resources-menu"} aria-hidden={!resourcesOpen}>
              <Link to="/charts" onClick={()=>setResourcesOpen(false)}>Charts</Link>
              <Link to="/elibrary" onClick={()=>setResourcesOpen(false)}>eLibrary</Link>
            </div>
          </div>
          <Link to="/play" className="elibrary-nav-link play-nav-link">Play</Link>
          <Link to="/atc-exam" className="elibrary-nav-link">ATC Exam</Link>
          <Link to="/badges" className="elibrary-nav-link">Badges</Link>
          <StaffAdminLink/>
          <Link to="/account" className="account-avatar-link" aria-label="Your account"><AccountAvatar/></Link>
        </div>
      </nav>
    </header>
    <Outlet/>
  </div>;
}
function AccountAvatar(){const [avatar,setAvatar]=useState<string|null>(null);useEffect(()=>{let active=true;async function load(){const {data:auth}=await supabase.auth.getUser();if(!auth.user)return;const {data}=await supabase.from("profiles").select("avatar_url").eq("id",auth.user.id).maybeSingle();if(active)setAvatar(data?.avatar_url??null);}void load();return()=>{active=false;};},[]);return avatar?<img src={avatar} alt="" className="nav-avatar nav-avatar-large"/>:<span className="nav-avatar-placeholder" aria-hidden="true">●</span>;}
function StaffAdminLink(){const [allowed,setAllowed]=useState(false);useEffect(()=>{let active=true;(supabase as any).rpc("has_staff_access").then(({data}:any)=>{if(active)setAllowed(Boolean(data));});return()=>{active=false;};},[]);return allowed?<Link to="/admin" className="staff-admin-nav-link">Staff</Link>:null;}
