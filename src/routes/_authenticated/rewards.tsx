import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { getMyMemberStats } from "@/lib/member-stats.functions";

export const Route = createFileRoute("/_authenticated/rewards")({
  head: () => ({ meta: [{ title: "Rewards — ATC365" }, { name: "description", content: "Your ATC365 points, achievements and rewards." }] }),
  component: RewardsPage,
});

type MemberStats = Awaited<ReturnType<typeof getMyMemberStats>>;

const REWARDS = [
  { name: "Bronze Wings", points: 125, description: "Your first steps towards becoming an ATC365 pilot.", mark: "Ⅰ" },
  { name: "Silver Wings", points: 250, description: "A growing record of learning and achievement.", mark: "Ⅱ" },
  { name: "Gold Wings", points: 500, description: "A milestone for dedicated ATC365 members.", mark: "Ⅲ" },
];

function RewardsPage() {
  const loadStats = useServerFn(getMyMemberStats);
  const [stats, setStats] = useState<MemberStats | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    void loadStats({ data: {} }).then((result) => {
      if (active) setStats(result);
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not load your rewards.");
    });
    return () => { active = false; };
  }, [loadStats]);

  if (error) return <main className="portal-main"><section className="rounded-2xl border border-white/15 bg-slate-950/80 p-6"><h1 className="text-2xl font-semibold">Rewards</h1><p className="mt-3 text-sm text-red-300">{error}</p></section></main>;
  if (!stats) return <main className="portal-main"><p className="text-white/70">Loading your rewards…</p></main>;

  const achievements = [
    { name: "First Check", description: "Complete your first ATPL exam.", earned: stats.completedExams >= 1, points: 25 },
    { name: "ATPL Qualified", description: "Pass the ATC365 ATPL exam.", earned: stats.passedExams >= 1, points: 100 },
    { name: "Dedicated Learner", description: "Complete five ATPL exam attempts.", earned: stats.completedExams >= 5, points: 75 },
    { name: "Verified Member", description: "Get your ATC365 profile verified by staff.", earned: stats.verified, points: 50 },
  ];

  return (
    <main className="portal-main">
      <div className="mb-7">
        <p className="portal-eyebrow">Member programme</p>
        <h1 className="mt-2 text-3xl font-semibold text-white">Rewards</h1>
        <p className="mt-2 text-sm text-white/70">Earn points through learning and achievements on ATC365.</p>
      </div>
      <section className="mb-6 rounded-2xl border border-white/15 bg-slate-950/80 p-6">
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-white/55">Your balance</p>
        <div className="mt-2 flex flex-wrap items-end gap-2"><strong className="text-5xl font-semibold tabular-nums text-white">{stats.points}</strong><span className="pb-1 text-sm text-white/60">points</span></div>
        <p className="mt-3 text-sm text-white/65">Points are calculated automatically from completed exams, passed exams and profile verification.</p>
      </section>
      <section className="mb-7">
        <h2 className="mb-3 text-xl font-semibold text-white">Achievements</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {achievements.map((item) => (
            <article key={item.name} className="rounded-xl border border-white/15 bg-slate-950/75 p-4">
              <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold text-white">{item.name}</h3><p className="mt-1 text-sm text-white/60">{item.description}</p></div><span className={item.earned ? "rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-semibold text-emerald-300" : "rounded-full bg-white/10 px-2.5 py-1 text-xs text-white/50"}>{item.earned ? "Earned" : "Locked"}</span></div>
              <p className="mt-4 text-sm font-medium text-amber-200">+{item.points} points</p>
            </article>
          ))}
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-semibold text-white">Member rewards</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {REWARDS.map((reward) => {
            const unlocked = stats.points >= reward.points;
            return <article key={reward.name} className="rounded-xl border border-white/15 bg-slate-950/75 p-4">
              <div className="mb-3 grid h-11 w-11 place-items-center rounded-full border border-amber-200/30 bg-amber-200/10 text-lg font-semibold text-amber-200">{reward.mark}</div>
              <h3 className="font-semibold text-white">{reward.name}</h3>
              <p className="mt-1 min-h-10 text-sm text-white/60">{reward.description}</p>
              <p className="mt-4 text-sm text-white/75">{reward.points} points</p>
              <p className={unlocked ? "mt-2 text-xs font-semibold text-emerald-300" : "mt-2 text-xs text-white/45"}>{unlocked ? "Unlocked" : `${reward.points - stats.points} points to unlock`}</p>
            </article>;
          })}
        </div>
      </section>
    </main>
  );
}
