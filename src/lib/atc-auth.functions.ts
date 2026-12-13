import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

async function sendAtc365TemplateEmail(args: {
  to: string;
  templateId: string | undefined;
  name: string;
  atcId: string;
}) {
  const apiKey = process.env["RESEND_API_KEY"];
  const from = process.env["RESEND_FROM_EMAIL"];

  if (!apiKey || !from || !args.templateId) {
    console.error("[ATC365 email] Missing RESEND_API_KEY, RESEND_FROM_EMAIL, or template ID.");
    return false;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [args.to],
        template: {
          id: args.templateId,
          variables: {
            NAME: args.name,
            ATC_ID: args.atcId,
          },
        },
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      console.error("[ATC365 email] Resend rejected the email:", response.status, details);
      return false;
    }

    return true;
  } catch (error) {
    console.error("[ATC365 email] Could not contact Resend:", error);
    return false;
  }
}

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
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const normalizedEmail = data.email.toLowerCase();
    const { data: profile, error } = await supabaseAdmin
      .from("profiles")
      .select("email, atc_id, discord_username")
      .eq("email", normalizedEmail)
      .maybeSingle();

    if (error) {
      console.error("[ATC365 email] Could not look up the account for an ID reminder:", error);
      return { ok: true };
    }

    // Always return the same response, whether or not an account exists.
    // The destination is taken from the saved profile, never from an arbitrary client value.
    if (profile) {
      await sendAtc365TemplateEmail({
        to: profile.email,
        templateId: process.env["RESEND_FORGOT_ID_TEMPLATE_ID"],
        name: profile.discord_username,
        atcId: profile.atc_id,
      });
    }

    return { ok: true };
  });

export const getNewAccountAtcId = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    const { data: p, error } = await supabaseAdmin
      .from("profiles")
      .select("atc_id, email, discord_username")
      .eq("id", data.userId)
      .gte("created_at", since)
      .maybeSingle();

    if (error || !p) {
      if (error) console.error("[ATC365 email] Could not retrieve the new account profile:", error);
      return { atcId: null, emailSent: false };
    }

    const emailSent = await sendAtc365TemplateEmail({
      to: p.email,
      templateId: process.env["RESEND_WELCOME_TEMPLATE_ID"],
      name: p.discord_username,
      atcId: p.atc_id,
    });

    return { atcId: p.atc_id, emailSent };
  });
