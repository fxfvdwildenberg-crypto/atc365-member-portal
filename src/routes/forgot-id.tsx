import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { requestAtcIdReminder } from "@/lib/atc-auth.functions";
import { AuthShell } from "@/components/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/forgot-id")({
  head: () => ({
    meta: [
      { title: "Forgot your ID — ATC365" },
      { name: "description", content: "Get your ATC365 ID sent to your email." },
      { property: "og:title", content: "Forgot your ID — ATC365" },
      { property: "og:description", content: "Get your ATC365 ID sent to your email." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ForgotId,
});

function ForgotId() {
  const send = useServerFn(requestAtcIdReminder);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    setBusy(true);
    try {
      await send({ data: { email } });
      setSent(true);
    } catch (err) {
      console.error("ATC365 ID reminder request failed:", err);
      setError("We couldn't process your request. Please try again in a moment.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title="Forgot your ID?" subtitle="Enter the email you signed up with and we'll send your ATC365 ID.">
      {sent ? (
        <p className="text-sm text-muted-foreground">If an account uses that email, your ATC365 ID is on its way.</p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input id="email" name="email" type="email" required />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy}>{busy ? "Sending…" : "Send my ID"}</Button>
        </form>
      )}
      <p className="mt-4 text-center text-sm"><Link to="/login" className="text-primary hover:underline">Back to login</Link></p>
    </AuthShell>
  );
}
