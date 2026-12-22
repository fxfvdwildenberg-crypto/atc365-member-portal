import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { getMyMemberStats } from "@/lib/member-stats.functions";

export const Route = createFileRoute("/_authenticated/badges")({
  head: () => ({ meta: [{ title: "Badges — ATC365" }, { name: "description", content: "Your ATC365 member badges and milestones." }] }),
  component: BadgesPage,
});

type MemberStats = Awaited<ReturnType<typeof getMyMemberStats>>;

type Badge = {
  name: string;
  description: string;
  icon: string;
  earned: boolean;
  trackingPending?: boolean;
  group: "Membership" | "Flight milestones" | "Excellence";
};

function BadgesPage() {
  const loadStats = useServerFn(getMyMemberStats);
  const [stats, setStats] = useState<MemberStats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void loadStats({ data: {} }).then((result) => {
      if (active) setStats(result);
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load your badges.");
    });
    return () => { active = false; };
  }, [loadStats]);

  if (error) return <main className="portal-main"><section className="rounded-2xl border border-white/15 bg-slate-950/80 p-6"><h1 className="text-2xl font-semibold">Badges</h1><p className="mt-3 text-sm text-red-300">{error}</p></section></main>;
  if (!stats) return <main className="portal-main"><p className="text-white/70">Loading your badges…</p></main>;

  const flightMilestones = [1, 5, 25, 67, 250, 320, 777, 1000];
  const badges: Badge[] = [
    { name: "Verified", description: "Your ATC365 account has been verified by staff.", icon: "✓", earned: stats.verified, group: "Membership" },
    { name: "Staff", description: "A member of the ATC365 staff team.", icon: "✦", earned: Boolean(stats.staffRole), group: "Membership" },
    ...flightMilestones.map((count) => ({
      name: count === 1 ? "First flight" : `${count} flights`,
      description: count === 1 ? "Complete your first recorded ATC365 flight." : `Complete ${count} recorded ATC365 flights.`,
      icon: count === 1 ? "✈" : String(count),
      earned: false,
      trackingPending: true,
      group: "Flight milestones" as const,
    })),
    { name: "First Check", description: "Complete your first ATC365 exam.", icon: "A", earned: stats.completedExams >= 1, group: "Excellence" },
    { name: "ATPL Qualified", description: "Pass the ATC365 ATPL exam.", icon: "★", earned: stats.passedExams >= 1, group: "Excellence" },
    { name: "Perfect Score", description: "Achieve a 100% score on an exam.", icon: "100", earned: stats.bestScore >= 100, group: "Excellence" },
    { name: "Dedicated Learner", description: "Complete five ATC365 exams.", icon: "Ⅴ", earned: stats.completedExams >= 5, group: "Excellence" },
  ];

  const earnedCount = badges.filter((badge) => badge.earned).length;
  const groups = ["Membership", "Flight milestones", "Excellence"] as const;

  return (
    <main className="portal-main">
      <div className="mb-7">
        <p className="portal-eyebrow">Member achievements</p>
        <h1 className="mt-2 text-3xl font-semibold text-white">Badges</h1>
        <p className="mt-2 text-sm text-white/70">Collect badges as you take part in ATC365.</p>
      </div>
      <section className="mb-7 rounded-2xl border border-white/15 bg-slate-950/80 p-6">
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-white/55">Your collection</p>
        <div className="mt-2 flex flex-wrap items-end gap-2"><strong className="text-5xl font-semibold tabular-nums text-white">{earnedCount}</strong><span className="pb-1 text-sm text-white/60">of {badges.length} badges earned</span></div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${earnedCount / badges.length * 100}%` }} /></div>
      </section>
      {groups.map((group) => (
        <section key={group} className="mb-7">
          <h2 className="mb-3 text-xl font-semibold text-white">{group}</h2>
          {group === "Flight milestones" && <p className="mb-3 text-sm text-white/55">Flight badges are prepared, but flight tracking is not connected to the member portal yet. They will unlock automatically once flights are recorded.</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {badges.filter((badge) => badge.group === group).map((badge) => (
              <article key={badge.name} className={badge.earned ? "rounded-xl border border-sky-300/35 bg-sky-950/45 p-4" : "rounded-xl border border-white/10 bg-slate-950/65 p-4"}>
                <div className="flex items-start gap-3">
                  <div className={badge.earned ? "grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-sky-200/40 bg-sky-300/15 text-lg font-bold text-sky-200" : "grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-lg font-bold text-white/45"}>{badge.icon}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-white">{badge.name}</h3><span className={badge.earned ? "text-xs font-semibold text-sky-200" : "text-xs text-white/40"}>{badge.earned ? "Earned" : badge.trackingPending ? "Coming with flight tracking" : "Locked"}</span></div>
                    <p className="mt-1 text-sm text-white/55">{badge.description}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
