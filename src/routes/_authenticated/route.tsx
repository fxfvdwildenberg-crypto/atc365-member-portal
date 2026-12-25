import { createFileRoute, Outlet, redirect, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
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
  const navigate = useNavigate();
  const [openMenu, setOpenMenu] = useState<"exams" | "resources" | "profile" | null>(null);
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

  async function signOut() {
    await supabase.auth.signOut();
    setOpenMenu(null);
    navigate({ to: "/login", replace: true });
  }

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
                className="topbar-menu-trigger"
                aria-expanded={openMenu === "resources"}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((current) => current === "resources" ? null : "resources")}
              >
                Resources <span className={openMenu === "resources" ? "topbar-chevron is-open" : "topbar-chevron"} aria-hidden="true">⌄</span>
              </button>
              {openMenu === "resources" && (
                <div className="topbar-dropdown-menu" role="menu">
                  <Link role="menuitem" to="/charts" onClick={closeMenu}>Charts</Link>
                  <Link role="menuitem" to="/elibrary" onClick={closeMenu}>eLibrary</Link>
                </div>
              )}
            </div>

            <Link to="/flightplans" className="play-nav-link" onClick={closeMenu}>Flight Plans</Link>
            <Link to="/play" className="play-nav-link" onClick={closeMenu}>Play</Link>
            <Link to="/promotion" className="play-nav-link" onClick={closeMenu}>Promotions</Link>

            <div className="topbar-dropdown">
              <button
                type="button"
                className="topbar-menu-trigger"
                aria-expanded={openMenu === "exams"}
                aria-haspopup="menu"
                onClick={() => setOpenMenu((current) => current === "exams" ? null : "exams")}
              >
                Exams <span className={openMenu === "exams" ? "topbar-chevron is-open" : "topbar-chevron"} aria-hidden="true">⌄</span>
              </button>
              {openMenu === "exams" && (
                <div className="topbar-dropdown-menu" role="menu">
                  <Link role="menuitem" to="/exam" onClick={closeMenu}>
                    <span>Pilot Exam</span>
                    <small> Pilot knowledge assessment</small>
                  </Link>
                  <Link role="menuitem" to="/atc-exam" onClick={closeMenu}>
                    <span>ATC Exam</span>
                    <small>Controller knowledge assessment</small>
                  </Link>
                </div>
              )}
            </div>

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
                  <button type="button" role="menuitem" className="topbar-logout-item" onClick={() => void signOut()}>Log-out</button>
                </div>
              )}
            </div>
          </div>
        </nav>
      </header>
      <Outlet />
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
