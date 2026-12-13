import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getNewAccountAtcId } from "@/lib/atc-auth.functions";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign up — ATC365" },
      { name: "description", content: "Create your ATC365 account and get your ATC365 ID." },
      { property: "og:title", content: "Sign up — ATC365" },
      { property: "og:description", content: "Create your ATC365 account and get your ATC365 ID." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SignUp,
});

const schema = z.object({
  discord: z.string().trim().min(2, "Enter your Discord username").max(64),
  roblox: z.string().trim().min(3, "Enter your Roblox username").max(64),
  country: z.string().trim().min(2, "Enter your country").max(64),
  email: z.string().trim().email("Enter a valid email").max(255),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

function SignUp() {
  const getId = useServerFn(getNewAccountAtcId);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [atcId, setAtcId] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const parsed = schema.safeParse(Object.fromEntries(f));
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? "Check the form");
    setBusy(true);
    const v = parsed.data;
    const { data, error } = await supabase.auth.signUp({
      email: v.email,
      password: v.password,
      options: {
        emailRedirectTo: `${window.location.origin}/login`,
        data: { discord_username: v.discord, roblox_username: v.roblox, country: v.country },
      },
    });
    if (error || !data.user) {
      setBusy(false);
      return setError(error?.message ?? "Could not create account");
    }
    const r = await getId({ data: { userId: data.user.id } });
    setAtcId(r.atcId);
    setDone(true);
    setBusy(false);
  }

  if (done)
    return (
      <AuthShell title="Account created" subtitle="Confirm your email, then log in with your ATC365 ID.">
        {atcId && (
          <div className="mb-4 rounded-lg bg-muted p-4 text-center">
            <p className="text-xs text-muted-foreground">Your ATC365 ID</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-primary">{atcId}</p>
          </div>
        )}
        <p className="text-sm text-muted-foreground">Write your ID down — you'll need it to log in. We've sent a confirmation link to your email.</p>
        <Button asChild className="mt-4 w-full"><Link to="/login">Go to login</Link></Button>
      </AuthShell>
    );

  return (
    <AuthShell title="Create your account" subtitle="Join ATC365 and get your personal ATC365 ID.">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field id="discord" label="Discord username" />
        <Field id="roblox" label="Roblox username" />
        <Field id="country" label="Country" />
        <Field id="email" label="Email address" type="email" />
        <Field id="password" label="Password" type="password" />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={busy}>{busy ? "Creating…" : "Sign up"}</Button>
        <p className="text-center text-sm text-muted-foreground">
          Already have an account? <Link to="/login" className="text-primary hover:underline">Log in</Link>
        </p>
      </form>
    </AuthShell>
  );
}

function Field({ id, label, type = "text" }: { id: string; label: string; type?: string }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} type={type} required />
    </div>
  );
}
