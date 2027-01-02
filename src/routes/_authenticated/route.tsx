import { createFileRoute, Outlet, redirect, Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Plane, Map, FileText, BookOpen, Award, PanelLeftClose, PanelLeftOpen, RadioTower, Home, GraduationCap, ChevronDown, Building2, UserRoundCog, Globe2, CheckCircle2 } from "lucide-react";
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
  const [flightPlanningOpen, setFlightPlanningOpen] = useState(pathname === "/flightplans" || pathname === "/charts");
  const [airlinesOpen, setAirlinesOpen] = useState(pathname.startsWith("/partners"));
  const [staffAllowed, setStaffAllowed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pathname === "/flightplans" || pathname === "/charts") setFlightPlanningOpen(true);
    if (pathname.startsWith("/partners")) setAirlinesOpen(true);
  }, [pathname]);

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

  function closeMenu() { setOpenMenu(null); }
  const active = (path: string) => pathname === path ? "portal-sidebar-link is-active" : "portal-sidebar-link";

  return (
    <div className="portal-shell atc365-navigation-shell">
      <header className="portal-nav">
        <nav className="portal-nav-inner">
          <span className="portal-nav-spacer" />
          <div className="portal-nav-actions" ref={menuRef}>
            <div className="topbar-dropdown">
              <button type="button" className="profile-menu-trigger" aria-label="Open profile menu"
                aria-expanded={openMenu === "profile"} aria-haspopup="menu"
                onClick={() => setOpenMenu(current => current === "profile" ? null : "profile")}>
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
        <aside className="portal-sidebar atc365-sidebar" aria-label="Main navigation">
          <div className="atc365-sidebar-brand">
            <Link to="/home" aria-label="ATC365 Dashboard">
              <img src="/2_20261220_154729_0001.png" alt="ATC365" />
            </Link>
            <button type="button" className="portal-sidebar-toggle" onClick={() => setSidebarCollapsed(value => !value)}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>
              {sidebarCollapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}
            </button>
          </div>

          <nav className="portal-sidebar-links">
            <Link to="/home" title="Dashboard" aria-label="Dashboard" className={active("/home")} onClick={closeMenu}>
              <Home size={18}/><span>Dashboard</span>
            </Link>

            <div className="atc365-nav-section">Fly and Control</div>
            <div className="atc365-nav-group">
              <button type="button" className={flightPlanningOpen ? "portal-sidebar-link atc365-nav-parent is-expanded" : "portal-sidebar-link atc365-nav-parent"}
                aria-expanded={flightPlanningOpen} onClick={() => setFlightPlanningOpen(value => !value)}>
                <Plane size={18}/><span>Flightplanning</span><ChevronDown size={15} className="atc365-nav-chevron"/>
              </button>
              {flightPlanningOpen && <div className="atc365-nav-children">
                <Link to="/flightplans" className={active("/flightplans")} onClick={closeMenu}><FileText size={16}/><span>File a flightplan</span></Link>
                <Link to="/charts" className={active("/charts")} onClick={closeMenu}><Map size={16}/><span>Airport charts</span></Link>
              </div>}
            </div>
            <Link to="/aip" title="ATC365 AIP" aria-label="ATC365 AIP" className={active("/aip")} onClick={closeMenu}>
              <Globe2 size={18}/><span>ATC365 AIP</span>
            </Link>
            <div className="atc365-nav-group">
              <button type="button" className={airlinesOpen ? "portal-sidebar-link atc365-nav-parent is-expanded" : "portal-sidebar-link atc365-nav-parent"}
                aria-expanded={airlinesOpen} onClick={() => setAirlinesOpen(value => !value)}>
                <Building2 size={18}/><span>Virtual airlines</span><ChevronDown size={15} className="atc365-nav-chevron"/>
              </button>
              {airlinesOpen && <div className="atc365-nav-children">
                <Link to="/partners" className={active("/partners")} onClick={closeMenu}><Globe2 size={16}/><span>Partner list</span></Link>
                <Link to="/partners/apply" className={active("/partners/apply")} onClick={closeMenu}><FileText size={16}/><span>Apply to be a partner</span></Link>
              </div>}
            </div>

            <div className="atc365-nav-section">Member Help</div>
            <Link to="/account#roblox" className="portal-sidebar-link" onClick={closeMenu}><UserRoundCog size={18}/><span>Change Roblox account</span></Link>
            <Link to="/account#discord" className="portal-sidebar-link" onClick={closeMenu}><UserRoundCog size={18}/><span>Change Discord account</span></Link>
            <Link to="/account#external" className="portal-sidebar-link" onClick={closeMenu}><Globe2 size={18}/><span>Change External organisation account</span></Link>
            <Link to="/account#country" className="portal-sidebar-link" onClick={closeMenu}><Globe2 size={18}/><span>Change country</span></Link>
            <Link to="/account" className={active("/account")} onClick={closeMenu}><UserRoundCog size={18}/><span>Change profile information</span></Link>

            <div className="atc365-nav-section">Learn</div>
            <Link to="/elibrary" className={active("/elibrary")} onClick={closeMenu}><BookOpen size={18}/><span>Documents</span></Link>
            <Link to="/exams" className={active("/exams")} onClick={closeMenu}><GraduationCap size={18}/><span>Exams</span></Link>
            <Link to="/completed-exams" className={active("/completed-exams")} onClick={closeMenu}><CheckCircle2 size={18}/><span>Completed exams</span></Link>

            {staffAllowed && <>
              <div className="atc365-nav-section">Staff</div>
              <Link to="/admin" className={pathname.startsWith("/admin") ? "portal-sidebar-link is-active" : "portal-sidebar-link"} onClick={closeMenu}><Award size={18}/><span>Staff panel</span></Link>
            </>}
          </nav>
        </aside>

        <div className="portal-page-content"><Outlet /></div>
      </div>
      <footer className="portal-legal-footer">
        <span>© ATC365 2027</span>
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
