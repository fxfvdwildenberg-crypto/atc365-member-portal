import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const rankRoles: Record<string, string> = {
  S1: "1493256521772044470",
  S2: "1585744583122231406",
  S3: "1585744776383172618",
  C1: "1585744853269086389",
  C2: "1585745363166429194",
};

export const Route = createFileRoute("/api/promotion/discord-role")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const bearer = request.headers.get("authorization") ?? "";
        const token = bearer.startsWith("Bearer ") ? bearer.slice(7) : "";
        if (!token) return Response.json({ error: "Sign in again." }, { status: 401 });
        const supabaseUrl = process.env["SUPABASE_URL"];
        const anonKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
        const botToken = process.env["DISCORD_BOT_TOKEN"];
        const guildId = process.env["DISCORD_GUILD_ID"] || "1490740444466909184";
        if (!supabaseUrl || !anonKey || !botToken) {
          console.error("[promotion role sync] Missing Supabase or DISCORD_BOT_TOKEN configuration.");
          return Response.json({ error: "Discord role sync is not configured." }, { status: 503 });
        }

        const userClient = createClient(supabaseUrl, anonKey, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: auth, error: authError } = await userClient.auth.getUser(token);
        if (authError || !auth.user) return Response.json({ error: "Invalid session." }, { status: 401 });
        const { data: staff, error: staffError } = await userClient.rpc("has_staff_access");
        if (staffError || !staff) return Response.json({ error: "Staff access required." }, { status: 403 });

        let payload: { request_id?: string };
        try { payload = await request.json() as typeof payload; }
        catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }
        const requestId = payload.request_id;
        if (!requestId || !/^[0-9a-f-]{36}$/i.test(requestId)) return Response.json({ error: "Invalid promotion request ID." }, { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: promotion, error: promotionError } = await (supabaseAdmin as any)
          .from("promotion_requests").select("id,status,target_rank,applicant_id")
          .eq("id", requestId).maybeSingle();
        if (promotionError || !promotion) return Response.json({ error: "Promotion request not found." }, { status: 404 });
        if (promotion.status !== "accepted") return Response.json({ error: "Only accepted promotions can sync Discord roles." }, { status: 409 });
        const { data: profile, error: profileError } = await (supabaseAdmin as any)
          .from("profiles").select("discord_id,discord_username,atc_rank").eq("id", promotion.applicant_id).maybeSingle();
        if (profileError || !profile?.discord_id || !/^\d{17,20}$/.test(profile.discord_id)) {
          return Response.json({ error: "This member has no valid linked Discord account. Ask them to relink Discord." }, { status: 409 });
        }

        if (profile.atc_rank !== promotion.target_rank) {
          return Response.json({ error: "This is not the member's current rank. Sync the latest accepted promotion instead." }, { status: 409 });
        }

        const targetRole = rankRoles[promotion.target_rank];
        if (!targetRole) return Response.json({ error: "The accepted rank has no configured Discord role." }, { status: 500 });

        try {
          const discordUrl = `https://discord.com/api/v10/guilds/${guildId}/members/${profile.discord_id}`;
          const headers = { Authorization: `Bot ${botToken}`, "Content-Type": "application/json" };
          const memberResponse = await fetch(discordUrl, { headers, cache: "no-store" });
          if (!memberResponse.ok) {
            const detail = await memberResponse.text();
            console.error("[promotion role sync] Could not read guild member:", memberResponse.status, detail);
            return Response.json({ error: "Could not find this Discord member in the ATC365 server. Check that their Discord account is linked." }, { status: 502 });
          }
          const member = await memberResponse.json() as { roles?: string[] };
          const allRankRoles = new Set(Object.values(rankRoles));
          const retainedRoles = (member.roles ?? []).filter((role) => !allRankRoles.has(role));
          const desiredRoles = [...retainedRoles, targetRole];
          const updateResponse = await fetch(discordUrl, {
            method: "PATCH", headers, body: JSON.stringify({ roles: desiredRoles }), cache: "no-store",
          });
          if (!updateResponse.ok) {
            const detail = await updateResponse.text();
            console.error("[promotion role sync] Discord rejected role update:", updateResponse.status, detail);
            return Response.json({ error: "Discord rejected the role update. Check that the bot has Manage Roles and is above all ATC rank roles." }, { status: 502 });
          }
          return Response.json({ success: true, rank: promotion.target_rank, discord_username: profile.discord_username });
        } catch (error) {
          console.error("[promotion role sync] Failed:", error);
          return Response.json({ error: "Could not contact Discord to update this member's rank role." }, { status: 502 });
        }
      },
    },
  },
});
