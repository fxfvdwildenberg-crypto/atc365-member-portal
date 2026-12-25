import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type Rank = "S1" | "S2" | "S3" | "C1" | "C2";
type Member = { id: string; atc_id: string; discord_username: string; atc_rank: Rank | null };
const ranks: { value: Rank | ""; label: string }[] = [
  { value: "", label: "No rank" },
  { value: "S1", label: "S1 — Student Controller" },
  { value: "S2", label: "S2 — Controller" },
  { value: "S3", label: "S3 — Senior Controller" },
  { value: "C1", label: "C1 — Supervisor" },
  { value: "C2", label: "C2 — Senior Supervisor" },
];

export const Route = createFileRoute("/_authenticated/admin/ranks")({
  beforeLoad: async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw redirect({ to: "/login" });
    const { data, error } = await (supabase as any).rpc("has_staff_access");
    if (error || !data) throw redirect({ to: "/home" });
  },
  head: () => ({ meta: [{ title: "Assign ATC ranks — ATC365" }] }),
  component: RankManagementPage,
});

function RankManagementPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [query, setQuery] = useState("");
  const [selectedRanks, setSelectedRanks] = useState<Record<string, Rank | "">>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data, error } = await (supabase as any).from("profiles")
      .select("id,atc_id,discord_username,atc_rank")
      .order("atc_id").limit(1000);
    if (error) setMessage("Could not load members: " + error.message);
    else setMembers((data ?? []) as Member[]);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  const filtered = useMemo(() => members.filter((member) =>
    `${member.atc_id} ${member.discord_username ?? ""}`.toLowerCase().includes(query.toLowerCase().trim())
  ), [members, query]);

  async function assign(member: Member) {
    const rank = selectedRanks[member.id] ?? member.atc_rank ?? "";
    if (rank === (member.atc_rank ?? "")) {
      setMessage("Choose a different rank first.");
      return;
    }
    setBusyId(member.id);
    setMessage("");
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setBusyId(null);
      setMessage("Your session expired. Please sign in again.");
      return;
    }
    try {
      const response = await fetch("/api/staff/rank", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ atc_id: member.atc_id, rank: rank || null }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string; warning?: string; rank?: Rank | null };
      if (!response.ok) {
        setMessage(result.error ?? "Could not assign this rank.");
      } else {
        setMessage(result.warning ?? `${member.atc_id} now has ${result.rank ?? "no ATC rank"}.`);
        await load();
        setSelectedRanks((current) => { const next = { ...current }; delete next[member.id]; return next; });
      }
    } catch {
      setMessage("Could not contact the server. Please try again.");
    }
    setBusyId(null);
  }

  return <main className="portal-main account-main">
    <div className="account-heading">
      <div><p className="text-sm"><Link to="/admin" className="text-primary">← Staff</Link></p><h1>Assign ATC ranks</h1><p>Give or change a member's ATC rank directly. No promotion application is required.</p></div>
    </div>
    <section className="account-card">
      <div className="mb-4"><h2 className="text-xl font-semibold">Member rank management</h2><p className="account-muted mt-1">This changes the rank shown on the member's profile and attempts to synchronize their Discord rank role.</p></div>
      <input className="w-full rounded-md border bg-background px-3 py-2" placeholder="Search ATC ID or Discord username…" value={query} onChange={(event) => setQuery(event.target.value)} />
      <div className="admin-list mt-4">
        {filtered.map((member) => {
          const selected = selectedRanks[member.id] ?? member.atc_rank ?? "";
          return <div className="admin-list-row gap-3" key={member.id}>
            <div className="min-w-0 flex-1"><strong>{member.discord_username || "Unknown member"}</strong><p>{member.atc_id} · Current rank: {member.atc_rank ?? "None"}</p></div>
            <div className="flex flex-wrap items-center gap-2">
              <select aria-label={`New rank for ${member.atc_id}`} className="rounded-md border bg-background px-3 py-2" value={selected} onChange={(event) => setSelectedRanks((current) => ({ ...current, [member.id]: event.target.value as Rank | "" }))}>
                {ranks.map((rank) => <option key={rank.value || "none"} value={rank.value}>{rank.label}</option>)}
              </select>
              <Button type="button" disabled={busyId !== null || selected === (member.atc_rank ?? "")} onClick={() => void assign(member)}>{busyId === member.id ? "Saving…" : "Assign rank"}</Button>
            </div>
          </div>;
        })}
        {!loading && filtered.length === 0 && <p className="account-muted">{query ? "No members match that search." : "No members found."}</p>}
        {loading && <p className="account-muted">Loading members…</p>}
      </div>
    </section>
    {message && <p role="status" className="account-message mt-4">{message}</p>}
  </main>;
}
