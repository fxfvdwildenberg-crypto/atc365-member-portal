import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { signInWithAtcId } from "@/lib/atc-auth.functions";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in — ATC365" },
      { name: "description", content: "Log in to ATC365 with your ATC365 ID." },
      { property: "og:title", content: "Log in — ATC365" },
      { property: "og:description", content: "Log in to ATC365 with your ATC365 ID." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Login,
});

function Login() {
  const signIn = useServerFn(signInWithAtcId);
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const atcId = String(f.get("atcId") ?? "");
    const password = String(f.get("password") ?? "");
    if (!atcId || !password) return setError("Fill in your ATC365 ID and password");
    setBusy(true);
    const r = await signIn({ data: { atcId, password } });
    if (r.error || !r.session) {
      setBusy(false);
      return setError(r.error ?? "Could not log in");
    }
    await supabase.auth.setSession(r.session);
    navigate({ to: "/home", replace: true });
  }

  return (
    <AuthShell title="Log in" subtitle="Use your ATC365 ID and password.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="atcId">ATC365 ID</Label>
          <Input id="atcId" name="atcId" placeholder="ATC123456" className="font-mono uppercase" required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" required />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Logging in…" : "Log in"}</Button>
        <div className="flex items-center justify-between gap-3 text-sm">
          <Link to="/forgot-password" className="text-primary hover:underline">Forgot password?</Link>
          <Link to="/forgot-id" className="text-muted-foreground hover:text-primary hover:underline">Forgot your ID?</Link>
        </div>
        <p className="text-center text-sm text-muted-foreground">
          New here? <Link to="/" className="text-primary hover:underline">Sign up</Link>
        </p>
      </form>
    </AuthShell>
  );
}
