import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

function isValidYoutubeVideoUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    if (host === "youtu.be") return /^[A-Za-z0-9_-]{11}$/.test(url.pathname.slice(1));
    if (!["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) return false;
    if (url.pathname === "/watch") return /^[A-Za-z0-9_-]{11}$/.test(url.searchParams.get("v") ?? "");
    return /^\/(embed|live|shorts)\/[A-Za-z0-9_-]{11}$/.test(url.pathname);
  } catch {
    return false;
  }
}

export const Route = createFileRoute("/api/promotion/submit")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const bearer = request.headers.get("authorization") ?? "";
        const token = bearer.startsWith("Bearer ") ? bearer.slice(7) : "";
        if (!token) return Response.json({ error: "Please sign in again." }, { status: 401 });
        const supabaseUrl = process.env["SUPABASE_URL"];
        const anonKey = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!supabaseUrl || !anonKey) {
          console.error("[promotion submit] Missing SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY.");
          return Response.json({ error: "Promotion submissions are not configured yet." }, { status: 503 });
        }

        const client = createClient(supabaseUrl, anonKey, {
          global: { headers: { Authorization: `Bearer ${token}` } },
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const { data: auth, error: authError } = await client.auth.getUser(token);
        if (authError || !auth.user) return Response.json({ error: "Your session is invalid. Sign in again." }, { status: 401 });

        let payload: { target_rank?: string; youtube_url?: string };
        try { payload = await request.json() as typeof payload; }
        catch { return Response.json({ error: "Invalid request body." }, { status: 400 }); }
        const targetRank = payload.target_rank;
        const youtubeUrl = typeof payload.youtube_url === "string" ? payload.youtube_url.trim() : "";
        if (!["S2", "S3", "C1", "C2"].includes(targetRank ?? "") || !youtubeUrl || youtubeUrl.length > 500) {
          return Response.json({ error: "Choose a valid rank and provide a YouTube video URL." }, { status: 400 });
        }
        if (!isValidYoutubeVideoUrl(youtubeUrl)) {
          return Response.json({ error: "Enter a valid YouTube video, live replay or unlisted video URL." }, { status: 400 });
        }

        const { data: profile, error: profileError } = await client.from("profiles").select("atc_rank").eq("id", auth.user.id).maybeSingle();
        const nextRank: Record<string, string> = { S1: "S2", S2: "S3", S3: "C1", C1: "C2" };
        if (profileError || !profile || nextRank[profile.atc_rank] !== targetRank) {
          return Response.json({ error: "You can only apply for the next rank after your current rank." }, { status: 403 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await (supabaseAdmin as any).from("promotion_requests").insert({
          applicant_id: auth.user.id,
          target_rank: targetRank,
          youtube_url: youtubeUrl,
        }).select("id").single();
        if (error) {
          if (error.code === "23505") return Response.json({ error: "You already have a promotion request awaiting review." }, { status: 409 });
          console.error("[promotion submit] Database error:", error);
          return Response.json({ error: error.message }, { status: 400 });
        }
        return Response.json({ success: true, id: data.id });
      },
    },
  },
});
