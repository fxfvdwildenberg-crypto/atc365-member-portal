import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const ATC365_ROLE_ID = "1491459844685824051";
const DISCORD_GUILD_ID = "1490740444466909184";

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

    const memberResponse = await fetch(
      `https://discord.com/api/v10/guilds/${DISCORD_GUILD_ID}/members/${encodeURIComponent(profile.discord_id)}`,
      { headers: { Authorization: `Bot ${botToken}` } },
    );

    if (memberResponse.status === 404) {
      throw new Error("You must be a member of the ATC365 Discord server and have the ATC365 role.");
    }
    if (!memberResponse.ok) {
      console.error("[ATC365 play] Discord membership check failed:", memberResponse.status);
      throw new Error("Your ATC365 role could not be verified. Please try again.");
    }

    const member = await memberResponse.json() as { roles?: string[] };
    if (!member.roles?.includes(ATC365_ROLE_ID)) {
      throw new Error("You need the ATC365 Discord role to access Play.");
    }

    const expires = Math.floor(Date.now() / 1000) + 90;
    const payload = `${userId}.${expires}`;
    const signature = await signTicket(payload, ticketSecret);
    return { ticket: `${payload}.${signature}` };
  });
