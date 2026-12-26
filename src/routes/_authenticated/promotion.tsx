import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

type Rank = "S1" | "S2" | "S3" | "C1" | "C2";
type RequestStatus = "in_review" | "accepted" | "denied";
type PromotionRequest = {
  id: string;
  applicant_id: string;
  target_rank: Exclude<Rank, "S1">;
  youtube_url: string;
  status: RequestStatus;
  submitted_at: string;
  reviewed_at: string | null;
  review_reason: string | null;
  deleted_at: string | null;
  applicant?: { atc_id: string; discord_username: string; atc_rank: Rank | null } | null;
};

const ranks: Rank[] = ["S1", "S2", "S3", "C1", "C2"];
const rankLabel: Record<Rank, string> = { S1: "S1 — Student Controller", S2: "S2 — Controller", S3: "S3 — Senior Controller", C1: "C1 — Supervisor", C2: "C2 — Senior Supervisor" };
const youtubePattern = /^https?:\/\/(www\.)?(youtube\.com\/(watch\?v=|embed\/|live\/|shorts\/)|youtu\.be\/)[A-Za-z0-9_-]{11}([&?][^\s]*)?$/i;

export const Route = createFileRoute("/_authenticated/promotions")({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/login" });
  },
  head: () => ({ meta: [{ title: "ATC Promotions — ATC365" }] }),
  component: PromotionPage,
});

function PromotionPage() {
  const [userId, setUserId] = useState("");
  const [rank, setRank] = useState<Rank | null>(null);
  const [video, setVideo] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [ownRequests, setOwnRequests] = useState<PromotionRequest[]>([]);
  const [staffRequests, setStaffRequests] = useState<PromotionRequest[]>([]);
  const [isStaff, setIsStaff] = useState(false);
  const [targetRank, setTargetRank] = useState<Exclude<Rank, "S1">>("S2");
  const [reviewReasons, setReviewReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const nextRank = rank ? ranks[ranks.indexOf(rank) + 1] as Exclude<Rank, "S1"> | undefined : undefined;
  const eligibleTargets = useMemo(() => nextRank ? [nextRank] : [], [nextRank]);

  async function load() {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return;
    setUserId(auth.user.id);
    const [{ data: profile }, { data: staff }, { data: mine }] = await Promise.all([
      (supabase as any).from("profiles").select("atc_rank").eq("id", auth.user.id).maybeSingle(),
      (supabase as any).rpc("has_staff_access"),
      (supabase as any).from("promotion_requests").select("*").eq("applicant_id", auth.user.id).order("submitted_at", { ascending: false }),
    ]);
    const currentRank = (profile?.atc_rank ?? null) as Rank | null;
    setRank(currentRank);
    setTargetRank((currentRank ? ranks[ranks.indexOf(currentRank) + 1] ?? "C2" : "S2") as Exclude<Rank, "S1">);
    setIsStaff(Boolean(staff));
    setOwnRequests((mine ?? []) as PromotionRequest[]);
    if (staff) {
      const { data: all } = await (supabase as any).from("promotion_requests")
        .select("*, applicant:profiles!promotion_requests_applicant_id_fkey(atc_id,discord_username,atc_rank)")
        .order("submitted_at", { ascending: false }).limit(300);
      setStaffRequests((all ?? []) as PromotionRequest[]);
    }
  }

  useEffect(() => { void load(); }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || !nextRank) return;
    if (!youtubePattern.test(video.trim())) { setMessage("Enter a valid YouTube video URL."); return; }
    if (!confirmed) { setMessage("Please confirm that your video is at least 30 minutes long and shows your ATC365 controlling session."); return; }
    setBusy(true); setMessage("");
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) { setBusy(false); setMessage("Your session expired. Please sign in again."); return; }
    const response = await fetch("/api/promotion/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
      body: JSON.stringify({ target_rank: targetRank, youtube_url: video.trim() }),
    });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setBusy(false);
    if (!response.ok) { setMessage(result.error ?? "Could not submit your request."); return; }
    setVideo(""); setConfirmed(false); setMessage("Your 30+ minute video was verified. Your promotion request has been sent for staff review.");
    await load();
  }

  async function withdraw(request: PromotionRequest) {
    setBusy(true); setMessage("");
    const { error } = await (supabase as any).from("promotion_requests")
      .update({ deleted_at: new Date().toISOString() }).eq("id", request.id).eq("status", "in_review");
    setBusy(false);
    setMessage(error ? error.message : "Request withdrawn. Staff can still see its audit history.");
    await load();
  }

  async function review(request: PromotionRequest, decision: "accepted" | "denied") {
    const reason = (reviewReasons[request.id] ?? "").trim();
    if (reason.length < 5) { setMessage("A review reason of at least 5 characters is required."); return; }
    setBusy(true); setMessage("");
    const { error } = await (supabase as any).rpc("review_promotion_request", {
      request_id: request.id, decision, reason,
    });
    if (error) {
      setBusy(false);
      setMessage(error.message);
      return;
    }
    if (decision === "accepted") {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (accessToken) {
        const sync = await fetch("/api/promotion/discord-role", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
          body: JSON.stringify({ request_id: request.id }),
        });
        const syncResult = await sync.json().catch(() => ({})) as { error?: string };
        if (!sync.ok) {
          setMessage("Promotion accepted and website rank updated, but Discord role sync failed: " + (syncResult.error ?? "Unknown error"));
          setBusy(false);
          await load();
          return;
        }
      }
    }
    setBusy(false);
    setMessage(decision === "accepted" ? "Promotion accepted. Website rank and Discord role updated." : "Request denied. The applicant can see your reason.");
    await load();
  }

  async function syncRole(request: PromotionRequest) {
    setBusy(true); setMessage("");
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) { setBusy(false); setMessage("Your session expired. Please sign in again."); return; }
    const response = await fetch("/api/promotion/discord-role", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
      body: JSON.stringify({ request_id: request.id }),
    });
    const result = await response.json().catch(() => ({})) as { error?: string };
    setBusy(false);
    setMessage(response.ok ? "Discord role " + request.target_rank + " synchronized." : (result.error ?? "Discord role sync failed."));
  }

  const visibleStaffRequests = staffRequests.filter((request) => showHistory || !request.deleted_at);
  const statusText: Record<RequestStatus, string> = { in_review: "In review", accepted: "Accepted", denied: "Denied" };

  return (
    <main className="portal-main account-main">
      <div className="account-heading">
        <div><p className="text-sm"><Link to="/home" className="text-primary">← Dashboard</Link></p><h1>ATC Promotions</h1><p>Apply for your next ATC365 controller rank and track your review.</p></div>
        <span className="profile-role-tag">{rank ?? "Not certified"}</span>
      </div>

      <section className="account-card">
        <div className="mb-5"><h2 className="text-xl font-semibold">Your promotion request</h2><p className="account-muted mt-1">Current rank: {rank ? rankLabel[rank] : "Not certified — pass the ATC Exam to earn S1."}</p></div>
        {!rank ? <p className="text-sm text-muted-foreground">Pass the ATC Exam to receive S1 and unlock promotion applications.</p> : nextRank ? (
          <form onSubmit={submit} className="space-y-4">
            <div className="account-field">
              <label htmlFor="promotion-rank">Applying for</label>
              <select id="promotion-rank" className="w-full rounded-md border bg-background px-3 py-2" value={targetRank} onChange={(e) => setTargetRank(e.target.value as Exclude<Rank, "S1">)}>
                {eligibleTargets.map((item) => <option key={item} value={item}>{rankLabel[item]}</option>)}
              </select>
              <p className="account-muted text-xs">Your next rank is {rankLabel[nextRank]}. Higher ranks may be selected only after the previous rank has been awarded.</p>
            </div>
            <div className="account-field">
              <label htmlFor="promotion-video">YouTube video link</label>
              <Input id="promotion-video" type="url" required placeholder="https://www.youtube.com/watch?v=…" value={video} onChange={(e) => setVideo(e.target.value)} />
              <p className="account-muted text-xs">The video must be at least 30 minutes and show you controlling ATC365.</p>
            </div>
            <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" /><span>I confirm this is a video of my ATC365 controlling session and that it is at least 30 minutes long.</span></label>
            <Button type="submit" disabled={busy || !confirmed}>{busy ? "Sending…" : "Send for review"}</Button>
          </form>
        ) : <p className="text-sm text-emerald-300">You currently hold the highest listed ATC rank (C2).</p>}
      </section>

      <section className="account-card mt-6">
        <h2 className="text-xl font-semibold">My requests</h2>
        <div className="mt-4 space-y-3">
          {ownRequests.map((request) => <article key={request.id} className="rounded-lg border border-white/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><strong>{rankLabel[request.target_rank]}</strong><span className="profile-role-tag">{request.deleted_at ? "Withdrawn" : request.deleted_at ? "Withdrawn" : statusText[request.status]}</span></div>
            <p className="account-muted mt-1 text-xs">Submitted {new Date(request.submitted_at).toLocaleString()}</p>
            <a className="account-inline-link mt-2 inline-block" href={request.youtube_url} target="_blank" rel="noreferrer">Open submitted video ↗</a>
            {request.deleted_at && <p className="mt-2 text-xs text-amber-300">Withdrawn on {new Date(request.deleted_at).toLocaleString()}</p>}
            {request.reviewed_at && <p className="mt-3 text-sm"><strong>Staff decision reason:</strong> {request.review_reason}</p>}
            {request.status === "in_review" && !request.deleted_at && <div className="mt-3"><Button type="button" variant="outline" disabled={busy} onClick={() => void withdraw(request)}>Withdraw request</Button></div>}
          </article>)}
          {ownRequests.length === 0 && <p className="account-muted">You have not submitted a promotion request yet.</p>}
        </div>
      </section>

      {isStaff && <section className="account-card mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-semibold">Staff promotion review</h2><p className="account-muted mt-1">Review requests submitted by ATC365 controllers.</p></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showHistory} onChange={(e) => setShowHistory(e.target.checked)} /> Include withdrawn requests</label></div>
        <div className="mt-4 space-y-4">
          {visibleStaffRequests.map((request) => <article key={request.id} className="rounded-lg border border-white/10 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><strong>{request.applicant?.discord_username ?? "Unknown member"}</strong><p className="account-muted text-xs">{request.applicant?.atc_id ?? "No ATC ID"} · Current rank {request.applicant?.atc_rank ?? "Not certified"}</p></div><span className="profile-role-tag">{statusText[request.status]}</span></div>
            <p className="mt-3 text-sm">Applying for: <strong>{request.target_rank}</strong></p>
            <a className="account-inline-link mt-1 inline-block" href={request.youtube_url} target="_blank" rel="noreferrer">Watch YouTube submission ↗</a>
            <p className="account-muted mt-2 text-xs">Submitted: {new Date(request.submitted_at).toLocaleString()}</p>
            {request.deleted_at && <p className="mt-2 text-xs text-amber-300">Withdrawn by applicant: {new Date(request.deleted_at).toLocaleString()}</p>}
            {request.reviewed_at && <p className="mt-2 text-sm"><strong>Review reason:</strong> {request.review_reason}<span className="account-muted block text-xs">Reviewed {new Date(request.reviewed_at).toLocaleString()}</span></p>}
            {request.status === "accepted" && !request.deleted_at && <div className="mt-3"><Button type="button" variant="outline" disabled={busy} onClick={() => void syncRole(request)}>Retry Discord role sync</Button></div>}
            {request.status === "in_review" && !request.deleted_at && <div className="mt-4 space-y-2">
              <label className="account-field"><span>Decision reason (required)</span><textarea className="w-full rounded-md border bg-background px-3 py-2" rows={3} minLength={5} placeholder="Explain why this request is accepted or denied…" value={reviewReasons[request.id] ?? ""} onChange={(e) => setReviewReasons((current) => ({ ...current, [request.id]: e.target.value }))} /></label>
              <div className="flex flex-wrap gap-2"><Button type="button" disabled={busy} onClick={() => void review(request, "accepted")}>Accept promotion</Button><Button type="button" variant="destructive" disabled={busy} onClick={() => void review(request, "denied")}>Deny request</Button></div>
            </div>}
          </article>)}
          {visibleStaffRequests.length === 0 && <p className="account-muted">No promotion requests to display.</p>}
        </div>
      </section>}
      {message && <p role="status" className="account-message mt-4">{message}</p>}
    </main>
  );
}
