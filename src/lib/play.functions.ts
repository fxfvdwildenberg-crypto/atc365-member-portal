import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { syncDiscordExamRoles } from "@/lib/discord-exam-roles";

async function signTicket(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)),
  );
  return Array.from(signature, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const createPlayTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({}).parse(data ?? {}))
  .handler(async ({ context }) => {
    const userId = context.userId as string;
    const botToken = process.env["DISCORD_BOT_TOKEN"];
    const ticketSecret = process.env["PLAY_TICKET_SECRET"];

    if (!botToken || !ticketSecret) {
      throw new Error("Play access is not configured. Please contact an administrator.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Re-check current Discord roles on every Play access attempt and persist any role-based exam exemptions.
    const discordRoles = await syncDiscordExamRoles(userId);
    if (!discordRoles.isPilot && !discordRoles.isAtc) {
      throw new Error("You need the ATC365 Pilot or ATC role to access Play.");
    }

    const [{ data: passedExam, error: examError }, { data: profile, error: profileError }] =
      await Promise.all([
        supabaseAdmin
          .from("exam_attempts")
          .select("id")
          .eq("user_id", userId)
          .eq("passed", true)
          .limit(1)
          .maybeSingle(),
        supabaseAdmin
          .from("profiles")
          .select("discord_id")
          .eq("id", userId)
          .maybeSingle(),
      ]);

    if (examError || profileError) {
      console.error("[ATC365 play] Could not verify eligibility:", examError ?? profileError);
      throw new Error("Your Play eligibility could not be checked. Please try again.");
    }
    if (!passedExam) {
      throw new Error("You need to pass the ATPL exam before you can play.");
    }
    if (!profile?.discord_id) {
      throw new Error("Your Discord account is not linked to ATC365.");
    }

    const expires = Math.floor(Date.now() / 1000) + 90;
    const payload = `${userId}.${expires}`;
    const signature = await signTicket(payload, ticketSecret);
    return { ticket: `${payload}.${signature}` };
  });
