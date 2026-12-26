import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, CalendarDays, FileText, Plane, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/pilot-dashboard")({
  head: () => ({ meta: [{ title: "Pilot Dashboard — ATC365" }] }),
  component: PilotDashboard,
});

type FlightPlanSummary = {
  id: string;
  created_at: string;
  plan_data: Record<string, any> | null;
};

function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function PilotDashboard() {
  const [latest, setLatest] = useState<FlightPlanSummary | null>(null);
  const [recent, setRecent] = useState<FlightPlanSummary[]>([]);
  const [monthPlans, setMonthPlans] = useState<FlightPlanSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadDashboard() {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) {
        if (active) { setLoadError("Please sign in again to view your flight plans."); setLoading(false); }
        return;
      }
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - 29);
      const [latestResult, recentResult, monthResult] = await Promise.all([
        (supabase as any).from("flightplans").select("id, plan_data, created_at").eq("user_id", auth.user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
        (supabase as any).from("flightplans").select("id, plan_data, created_at").eq("user_id", auth.user.id).order("created_at", { ascending: false }).limit(8),
        (supabase as any).from("flightplans").select("id, plan_data, created_at").eq("user_id", auth.user.id).gte("created_at", start.toISOString()).order("created_at", { ascending: true }).limit(1000),
      ]);
      if (!active) return;
      const failure = latestResult.error || recentResult.error || monthResult.error;
      if (failure) setLoadError("Flight plans could not be loaded. Please try again later.");
      setLatest(latestResult.data ?? null);
      setRecent((recentResult.data ?? []) as FlightPlanSummary[]);
      setMonthPlans((monthResult.data ?? []) as FlightPlanSummary[]);
      setLoading(false);
    }
    void loadDashboard();
    return () => { active = false; };
  }, []);

  const chartDays = useMemo(() => {
    const counts = new Map<string, number>();
    for (const plan of monthPlans) {
      const key = plan.created_at?.slice(0, 10);
      if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const today = new Date();
    return Array.from({ length: 30 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29 + index);
      const key = dateKey(date);
      return { key, label: date.toLocaleDateString(undefined, { day: "numeric", month: "short" }), count: counts.get(key) ?? 0 };
    });
  }, [monthPlans]);
  const maxCount = Math.max(1, ...chartDays.map(day => day.count));
  const latestData = latest?.plan_data ?? {};

  return (
    <main className="portal-main atc365-pilot-dashboard">
      <section className="atc365-subpage-heading">
        <div className="atc365-home-eyebrow">ATC365 · PILOT SERVICES</div>
        <h1>Pilot Dashboard</h1>
        <p>Your flight planning overview.</p>
      </section>

      <section className="pilot-latest-section">
        <div className="pilot-section-heading"><div><span className="pilot-section-kicker">LATEST FLIGHTPLAN</span><h2>Your latest flight</h2></div><Link to="/flightplans" className="pilot-text-link">All flight plans <ArrowRight size={15}/></Link></div>
        {loading ? <div className="pilot-empty-state">Loading your latest flight plan…</div> : latest ? (
          <a href={`/flightplans?id=${encodeURIComponent(latest.id)}`} className="pilot-latest-card">
            <div className="pilot-latest-topline"><span className="pilot-plan-tag"><Plane size={14}/> {latestData.airline || "FLIGHT"}{latestData.number || ""}</span><span>{latestData.date || new Date(latest.created_at).toLocaleDateString()}</span></div>
            <div className="pilot-latest-route"><div><small>DEPARTURE</small><strong>{latestData.departure || "----"}</strong></div><span className="pilot-route-line"/><div><small>ARRIVAL</small><strong>{latestData.arrival || "----"}</strong></div></div>
            <div className="pilot-latest-meta"><span>{latestData.aircraft || "Aircraft not set"}</span><span>{latestData.rules || "IFR"}</span><span>{latestData.level || "Cruise level not set"}</span><span>{latestData.time ? latestData.time + "Z" : "Time not set"}</span></div>
            <span className="pilot-latest-open">Open flight plan <ArrowRight size={15}/></span>
          </a>
        ) : <div className="pilot-empty-state"><FileText size={22}/><strong>No flight plans yet</strong><span>Create your first plan to see it here.</span><Link to="/flightplans">Create a flight plan <ArrowRight size={15}/></Link></div>}
      </section>

      <section className="pilot-overview-grid">
        <div className="pilot-dashboard-panel pilot-recent-panel">
          <div className="pilot-section-heading"><div><span className="pilot-section-kicker">FLIGHT ACTIVITY</span><h2>Recent flight plans</h2></div><span className="pilot-count-label">{recent.length} shown</span></div>
          {loading ? <div className="pilot-empty-state">Loading recent plans…</div> : recent.length ? (
            <div className="pilot-recent-list">{recent.map(item => {
              const data = item.plan_data ?? {};
              return <a key={item.id} href={`/flightplans?id=${encodeURIComponent(item.id)}`} className="pilot-recent-row">
                <span className="pilot-recent-icon"><Plane size={17}/></span>
                <span className="pilot-recent-route"><strong>{data.departure || "----"} <span>→</span> {data.arrival || "----"}</strong><small>{data.airline || ""}{data.number || ""} · {data.aircraft || "Aircraft not set"}</small></span>
                <span className="pilot-recent-date">{new Date(item.created_at).toLocaleDateString()}</span>
                <ArrowRight size={15}/>
              </a>;
            })}</div>
          ) : <div className="pilot-empty-state">Your recent flight plans will appear here.</div>}
        </div>

        <div className="pilot-dashboard-panel pilot-activity-panel">
          <div className="pilot-section-heading"><div><span className="pilot-section-kicker">LAST 30 DAYS</span><h2>Flight plan activity</h2></div><TrendingUp size={19}/></div>
          <div className="pilot-chart-summary"><strong>{monthPlans.length}</strong><span>flight plans created</span></div>
          {loading ? <div className="pilot-empty-state">Loading activity…</div> : (
            <div className="pilot-chart" role="img" aria-label={`Flight plans per day over the last 30 days. ${monthPlans.length} total.`}>
              <div className="pilot-chart-bars">{chartDays.map(day => <div key={day.key} className="pilot-chart-day" title={`${day.label}: ${day.count} flight plans`}><span className="pilot-chart-value">{day.count || ""}</span><div className="pilot-chart-bar-track"><div className="pilot-chart-bar" style={{ height: `${day.count ? Math.max(5, day.count / maxCount * 100) : 0}%` }}/></div></div>)}</div>
              <div className="pilot-chart-axis"><span>{chartDays[0]?.label}</span><span>{chartDays[9]?.label}</span><span>{chartDays[19]?.label}</span><span>{chartDays[29]?.label}</span></div>
            </div>
          )}
          <div className="pilot-chart-footnote"><CalendarDays size={14}/> Daily totals · rolling 30-day period</div>
        </div>
      </section>

      {loadError && <p className="pilot-load-error" role="status">{loadError}</p>}

      <section className="pilot-quick-links">
        <Link to="/charts"><span><Plane size={19}/></span><strong>Charts</strong><small>Airport charts and procedures</small><ArrowRight size={16}/></Link>
        <Link to="/flightplans"><span><FileText size={19}/></span><strong>Flight Plans</strong><small>Create and manage plans</small><ArrowRight size={16}/></Link>
        <Link to="/elibrary"><span><BookOpen size={19}/></span><strong>Documents</strong><small>Manuals and pilot guides</small><ArrowRight size={16}/></Link>
      </section>
    </main>
  );
}
