import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

function getYoutubeVideoId(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.hostname === "youtu.be") return url.pathname.slice(1).match(/^[A-Za-z0-9_-]{11}$/)?.[0] ?? null;
    if (url.hostname !== "youtube.com" && url.hostname !== "www.youtube.com" && url.hostname !== "m.youtube.com") return null;
    if (url.pathname === "/watch") return url.searchParams.get("v")?.match(/^[A-Za-z0-9_-]{11}$/)?.[0] ?? null;
    const match = url.pathname.match(/^\/(embed|live|shorts)\/([A-Za-z0-9_-]{11})$/);
    return match?.[2] ?? null;
  } catch { return null; }
}

function durationSeconds(duration: string): number | null {
  const match = duration.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return null;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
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
        const youtubeKey = process.env["YOUTUBE_API_KEY"];
        if (!supabaseUrl || !anonKey || !youtubeKey) {
          console.error("[promotion submit] Missing SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY or YOUTUBE_API_KEY.");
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
        const videoId = getYoutubeVideoId(youtubeUrl);
        if (!videoId) return Response.json({ error: "Enter a valid YouTube video, live replay or unlisted video URL." }, { status: 400 });
        const { data: profile, error: profileError } = await client.from("profiles").select("atc_rank").eq("id", auth.user.id).maybeSingle();
        const nextRank: Record<string, string> = { S1: "S2", S2: "S3", S3: "C1", C1: "C2" };
        if (profileError || !profile || nextRank[profile.atc_rank] !== targetRank) {
          return Response.json({ error: "You can only apply for the next rank after your current rank." }, { status: 403 });
        }

        try {
          const apiUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
          apiUrl.search = new URLSearchParams({ part: "contentDetails,status", id: videoId, key: youtubeKey }).toString();
          const response = await fetch(apiUrl, { cache: "no-store" });
          const result = await response.json() as { items?: Array<{ contentDetails?: { duration?: string }; status?: { privacyStatus?: string } }>; error?: { message?: string } };
          if (!response.ok) {
            console.error("[promotion submit] YouTube API error:", result.error?.message ?? response.status);
            return Response.json({ error: "YouTube could not verify this video right now. Please try again later." }, { status: 502 });
          }
          const video = result.items?.[0];
          if (!video) return Response.json({ error: "The YouTube video was not found or is unavailable." }, { status: 400 });
          const seconds = durationSeconds(video.contentDetails?.duration ?? "");
          if (seconds === null || seconds < 1800) return Response.json({ error: "Your video must be at least 30 minutes long." }, { status: 400 });
          if (video.status?.privacyStatus === "private") return Response.json({ error: "The video must be unlisted or public so staff can watch it." }, { status: 400 });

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
        } catch (error) {
          console.error("[promotion submit] Failed:", error);
          return Response.json({ error: "Could not verify the YouTube video. Please try again." }, { status: 502 });
        }
      },
    },
  },
});
