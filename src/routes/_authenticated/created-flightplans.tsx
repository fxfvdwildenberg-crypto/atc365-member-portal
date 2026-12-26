import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FileText, Plane, RefreshCw, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/created-flightplans")({
  head: () => ({ meta: [{ title: "Created Flightplans — ATC365" }] }),
  component: CreatedFlightplansPage,
});

type FlightRow = {
  id: string;
  user_id: string;
  plan_data: Record<string, any> | null;
  created_at: string;
};
type Member = { id: string; atc_id: string | null; discord_username: string | null; roblox_username: string | null };

function CreatedFlightplansPage() {
  const [rows, setRows] = useState<FlightRow[]>([]);
  const [members, setMembers] = useState<Record<string, Member>>({});
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: loadError } = await (supabase as any).from("flightplans")
      .select("id,user_id,plan_data,created_at")
      .order("created_at", { ascending: false })
      .limit(500);
    if (loadError) {
      setError(loadError.message?.toLowerCase().includes("permission") || loadError.code === "42501"
        ? "Your account cannot view all members' flightplans yet. The flightplans table needs an ATC read policy."
        : "Flightplans could not be loaded: " + loadError.message);
      setRows([]);
      setLoading(false);
      return;
    }
    const plans = (data ?? []) as FlightRow[];
    setRows(plans);
    const ids = [...new Set(plans.map((plan) => plan.user_id).filter(Boolean))];
    if (ids.length) {
      const { data: profiles } = await (supabase as any).from("profiles")
        .select("id,atc_id,discord_username,roblox_username").in("id", ids);
      const next: Record<string, Member> = {};
      for (const profile of (profiles ?? []) as Member[]) next[profile.id] = profile;
      setMembers(next);
    } else setMembers({});
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((row) => {
      const p = row.plan_data ?? {};
      const member = members[row.user_id];
      return [p.airline, p.number, p.departure, p.arrival, p.aircraft, p.route, p.sid, p.star,
        member?.atc_id, member?.discord_username, member?.roblox_username]
        .some((value) => String(value ?? "").toLowerCase().includes(term));
    });
  }, [rows, members, query]);

  return (
    <main className="portal-main created-flightplans-main">
      <header className="created-flightplans-heading">
        <div>
          <div className="atc365-home-eyebrow">ATC365 · OPERATIONS</div>
          <h1>Created Flightplans</h1>
          <p>Flightplans submitted by members across ATC365.</p>
        </div>
        <button type="button" className="created-flightplans-refresh" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={16}/> {loading ? "Refreshing…" : "Refresh"}
        </button>
      </header>
      <div className="created-flightplans-toolbar">
        <label className="created-flightplans-search">
          <Search size={17}/>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search callsign, route, aircraft or member…"/>
        </label>
        <span className="created-flightplans-count">{filtered.length} of {rows.length} flightplans</span>
      </div>
      {error && <div className="created-flightplans-message" role="alert">{error}</div>}
      {loading ? <div className="created-flightplans-empty">Loading submitted flightplans…</div> :
        filtered.length ? <div className="created-flightplans-list">
          {filtered.map((row) => {
            const p = row.plan_data ?? {};
            const member = members[row.user_id];
            const callsign = [p.airline, p.number].filter(Boolean).join("") || "Flight";
            const owner = member?.discord_username || member?.roblox_username || member?.atc_id || "ATC365 Member";
            return (
              <a className="created-flightplan-row" key={row.id} href={`/flightplans?id=${encodeURIComponent(row.id)}`}>
                <div className="created-flightplan-icon"><Plane size={19}/></div>
                <div className="created-flightplan-main">
                  <div className="created-flightplan-topline"><strong>{callsign}</strong><span>{owner}</span></div>
                  <div className="created-flightplan-route"><strong>{p.departure || "----"}</strong><span>→</span><strong>{p.arrival || "----"}</strong></div>
                  <div className="created-flightplan-meta"><span>{p.aircraft || "Aircraft not specified"}</span><span>{p.rules || "IFR"}</span><span>{p.level || "Level not set"}</span></div>
                </div>
                <div className="created-flightplan-date"><FileText size={14}/>{new Date(row.created_at).toLocaleDateString()}</div>
              </a>
            );
          })}
        </div> : <div className="created-flightplans-empty"><FileText size={28}/><strong>No flightplans found</strong><span>{query ? "Try another search." : "Member-created flightplans will appear here."}</span></div>
      }
    </main>
  );
}
