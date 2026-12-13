import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const signInWithAtcId = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ atcId: z.string().trim().min(1).max(20), password: z.string().min(1).max(200) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { createClient } = await import("@supabase/supabase-js");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("email")
      .eq("atc_id", data.atcId.toUpperCase())
      .maybeSingle();
    if (!profile) return { error: "Wrong ATC365 ID or password." as string, session: null };
    const client = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: res, error } = await client.auth.signInWithPassword({
      email: profile.email,
      password: data.password,
    });
    if (error || !res.session) {
      const msg = error?.message.toLowerCase().includes("confirm")
        ? "Please confirm your email first (check your inbox)."
        : "Wrong ATC365 ID or password.";
      return { error: msg, session: null };
    }
    return {
      error: null,
      session: { access_token: res.session.access_token, refresh_token: res.session.refresh_token },
    };
  });

export const requestAtcIdReminder = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: z.string().trim().email().max(255) }).parse(d))
  .handler(async () => {
    // Sending the ID by email needs the app's email domain to be set up.
    return { ok: true };
  });

export const getNewAccountAtcId = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: p } = await supabaseAdmin
      .from("profiles")
      .select("atc_id")
      .eq("id", data.userId)
      .gte("created_at", since)
      .maybeSingle();
    return { atcId: p?.atc_id ?? null };
  });
