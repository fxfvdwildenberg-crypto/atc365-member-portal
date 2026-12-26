import { createFileRoute, Outlet, redirect, Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Home, Plane, Map, FileText, BookOpen, GraduationCap, RadioTower, Award, Shield, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/login" });
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const [openMenu, setOpenMenu] = useState<"profile" | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [staffAllowed, setStaffAllowed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    (supabase as any).rpc("has_staff_access").then(({ data }: { data: unknown }) => {
      if (active) setStaffAllowed(Boolean(data));
    }).catch(() => {
      if (active) setStaffAllowed(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpenMenu(null);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenMenu(null);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function closeMenu() {
    setOpenMenu(null);
  }

  return (
    <div className="portal-shell">
      <header className="portal-nav">
        <nav className="portal-nav-inner">
          <Link to="/home" className="portal-brand" aria-label="ATC365 dashboard">
            <img src="/2_20261220_154729_0001.png" alt="ATC365 logo" />
          </Link>
          <div className="portal-nav-actions" ref={menuRef}>
            <div className="topbar-dropdown">
              <button
                type="button"
                className="profile-menu-trigger"
                aria-label="Open profile menu"
                aria-expanded={openMenu === "profile"}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((current) => current === "profile" ? null : "profile")}
              >
                <AccountAvatar />
              </button>
              {openMenu === "profile" && (
                <div className="topbar-dropdown-menu profile-dropdown-menu" role="menu">
                  <Link role="menuitem" to="/account" onClick={closeMenu}>Edit profile</Link>
                  <Link role="menuitem" to="/badges" onClick={closeMenu}>Badges</Link>
                  {staffAllowed && <Link role="menuitem" to="/admin" onClick={closeMenu}>Staff</Link>}
                  <Link role="menuitem" to="/logout" onClick={closeMenu}>Log out</Link>
                </div>
              )}
            </div>
          </div>
        </nav>
      </header>
      <div className={sidebarCollapsed ? "portal-workspace sidebar-is-collapsed" : "portal-workspace"}>
        <aside className="portal-sidebar" aria-label="Main navigation">
          <div className="portal-sidebar-heading">
            {!sidebarCollapsed && <span>Navigation</span>}
            <button type="button" className="portal-sidebar-toggle" onClick={() => setSidebarCollapsed(value => !value)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>
              {sidebarCollapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}
            </button>
          </div>
          <nav className="portal-sidebar-links">
            <Link to="/home" title="Home" aria-label="Home" className={pathname === "/home" ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><Home size={19}/><span>Home</span></Link>
            <Link to="/pilot-dashboard" title="Pilot Dashboard" aria-label="Pilot Dashboard" className={pathname === "/pilot-dashboard" ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><Plane size={19}/><span>Pilot Dashboard</span></Link>
            <Link to="/charts" title="Charts" aria-label="Charts" className={pathname === "/charts" ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><Map size={19}/><span>Charts</span></Link>
            <Link to="/flightplans" title="Flight Plans" aria-label="Flight Plans" className={pathname === "/flightplans" ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><FileText size={19}/><span>Flight Plans</span></Link>
            <Link to="/elibrary" title="Documents" aria-label="Documents" className={pathname === "/elibrary" ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><BookOpen size={19}/><span>Documents</span></Link>
            <div className="portal-sidebar-divider"/>
            <Link to="/exam" title="Pilot Exam" aria-label="Pilot Exam" className={pathname === "/exam" ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><GraduationCap size={19}/><span>Pilot Exam</span></Link>
            <Link to="/atc-exam" title="ATC Exam" aria-label="ATC Exam" className={pathname === "/atc-exam" ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><RadioTower size={19}/><span>ATC Exam</span></Link>
            <Link to="/play" title="Play" aria-label="Play" className={pathname === "/play" ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><Plane size={19}/><span>Play</span></Link>
            <Link to="/promotions" title="Promotions" aria-label="Promotions" className={pathname === "/promotions" ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><Award size={19}/><span>Promotions</span></Link>
            {staffAllowed && <Link to="/admin" title="Staff" aria-label="Staff" className={pathname.startsWith("/admin") ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><Shield size={19}/><span>Staff</span></Link>}
          </nav>
        </aside>
        <div className="portal-page-content"><Outlet /></div>
      </div>
      <footer className="portal-legal-footer">
        <span>© ATC365 2026</span>
        <Link to="/privacy-policy">Privacy Policy</Link>
        <Link to="/terms-of-use">Terms of Use</Link>
      </footer>
    </div>
  );
}

function AccountAvatar() {
  const [avatar, setAvatar] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadAvatar() {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data } = await supabase.from("profiles").select("avatar_url").eq("id", auth.user.id).maybeSingle();
      if (active) setAvatar(data?.avatar_url ?? null);
    }
    void loadAvatar();
    return () => { active = false; };
  }, []);

  return avatar
    ? <img src={avatar} alt="" className="nav-avatar nav-avatar-large" />
    : <span className="nav-avatar-placeholder" aria-hidden="true">●</span>;
}
