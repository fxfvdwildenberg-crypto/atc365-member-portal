import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "ATC365" },
      { name: "description", content: "ATC365 member dashboard." },
      { property: "og:title", content: "ATC365" },
      { property: "og:description", content: "ATC365 member dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <section className="mx-auto max-w-5xl px-4 py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-primary">ATC365 Member Portal</p>
        <h1 className="mt-3 text-4xl font-bold tracking-tight">Welcome to ATC365</h1>
        <p className="mt-3 max-w-xl text-muted-foreground">Your member dashboard. Access your pilot knowledge exam below.</p>
        <div className="mt-8 max-w-md rounded-2xl border border-border bg-card p-6">
          <h2 className="text-xl font-semibold">Pilot Exam</h2>
          <p className="mt-2 text-sm text-muted-foreground">Test your aviation knowledge with 10 randomly selected questions across 10 subjects.</p>
          <Button asChild className="mt-5"><Link to="/exam">Go to exam</Link></Button>
        </div>
      </section>
    </main>
  );
}
