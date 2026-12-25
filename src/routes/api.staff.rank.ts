import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

const rankRoles: Record<string, string> = {
  S1: "1493256521772044470",
  S2: "1585744583122231406",
  S3: "1585744776383172618",
  C1: "1585744853269086389",
  C2: "1585745363166429194",
};

export const Route = createFileRoute("/api/staff/rank")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const bearer = request.headers.get("authorization") ?? "";
        const token = bearer.startsWith("Bearer ") ? bearer.slice(7) : "";
        if (!token) return Response.json({ error: "Sign in again." }, { status: 401 });

        const supabaseUrl = process.env["SUPABASE_URL"];
        const anonKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!supabaseUrl || !anonKey) {
          return Response.json({ error: "Supabase is not configured." }, { status: 503 });
        }

        const userClient = createClient(supabaseUrl, anonKey, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: auth, error: authError } = await userClient.auth.getUser(token);
        if (authError || !auth.user) return Response.json({ error: "Invalid session." }, { status: 401 });
        const { data: staff, error: staffError } = await userClient.rpc("has_staff_access");
        if (staffError || !staff) return Response.json({ error: "Staff access required." }, { status: 403 });

        let payload: { atc_id?: string; rank?: string | null };
        try { payload = await request.json() as typeof payload; }
        catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }

        const atcId = payload.atc_id?.trim().toUpperCase();
        const rank = payload.rank === null ? null : payload.rank;
        if (!atcId || !/^ATC\d{6}$/.test(atcId)) {
          return Response.json({ error: "Enter a valid ATC ID." }, { status: 400 });
        }
        if (rank !== null && (typeof rank !== "string" || !Object.hasOwn(rankRoles, rank))) {
          return Response.json({ error: "Select a valid ATC rank." }, { status: 400 });
        }

        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: member, error: memberError } = await (supabaseAdmin as any)
            .from("profiles")
            .select("id,atc_id,discord_username,discord_id,atc_rank")
            .eq("atc_id", atcId)
            .maybeSingle();
          if (memberError || !member) return Response.json({ error: "ATC365 member not found." }, { status: 404 });

          const { error: updateError } = await (supabaseAdmin as any)
            .from("profiles").update({ atc_rank: rank }).eq("id", member.id);
          if (updateError) {
            console.error("[staff rank] Could not update profile:", updateError);
            return Response.json({ error: "Could not update this member's rank." }, { status: 500 });
          }

          const botToken = process.env["DISCORD_BOT_TOKEN"];
          const guildId = process.env["DISCORD_GUILD_ID"] || "1490740444466909184";
          if (!member.discord_id || !/^\d{17,20}$/.test(member.discord_id)) {
            return Response.json({ success: true, atc_id: member.atc_id, rank, warning: "Website rank updated. This member has no linked Discord account, so no Discord role was changed." });
          }
          if (!botToken) {
            return Response.json({ success: true, atc_id: member.atc_id, rank, warning: "Website rank updated, but Discord role sync is not configured." });
          }

          const baseUrl = `https://discord.com/api/v10/guilds/${guildId}/members/${member.discord_id}/roles`;
          const headers = { Authorization: `Bot ${botToken}` };
          // S1 is the permanent base role for every ATC. Never remove it.
          const baseRoleResponse = await fetch(`${baseUrl}/${rankRoles.S1}`, {
            method: "PUT", headers, cache: "no-store",
          });
          if (!baseRoleResponse.ok) {
            const detail = await baseRoleResponse.text();
            console.error("[staff rank] Discord S1 base role sync failed:", baseRoleResponse.status, detail);
            return Response.json({ success: true, atc_id: member.atc_id, rank, warning: "Website rank updated, but the permanent S1 Discord role could not be assigned. Check the bot's Manage Roles permission and role hierarchy." });
          }

          // A member can hold S1 plus exactly one earned higher rank.
          for (const [oldRank, roleId] of Object.entries(rankRoles)) {
            if (oldRank === "S1") continue;
            const method = rank === oldRank ? "PUT" : "DELETE";
            const response = await fetch(`${baseUrl}/${roleId}`, { method, headers, cache: "no-store" });
            if (!response.ok) {
              const detail = await response.text();
              console.error("[staff rank] Discord role sync failed:", response.status, detail);
              return Response.json({ success: true, atc_id: member.atc_id, rank, warning: "Website rank updated, but Discord roles could not be fully synchronized. Check the bot's Manage Roles permission and role hierarchy." });
            }
          }
          return Response.json({ success: true, atc_id: member.atc_id, rank, discord_username: member.discord_username });
        } catch (error) {
          console.error("[staff rank] Failed:", error);
          return Response.json({ error: "Could not assign this rank." }, { status: 500 });
        }
      },
    },
  },
});
