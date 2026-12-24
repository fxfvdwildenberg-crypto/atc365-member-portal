import { createFileRoute } from "@tanstack/react-router";

type JsonObject = Record<string, unknown>;
function asObject(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}
function textValue(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}
function ratingShort(value: unknown): string | null {
  const rating = asObject(value);
  return textValue(rating.short);
}
function ratingId(value: unknown): number | null {
  const rating = asObject(value);
  const id = rating.id;
  if (typeof id === "number" && Number.isInteger(id)) return id;
  if (typeof id === "string" && /^\d+$/.test(id)) return Number(id);
  return null;
}

export const Route = createFileRoute("/api/vatsim/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const state = url.searchParams.get("state");
        const code = url.searchParams.get("code");
        const providerError = url.searchParams.get("error");
        const appUrl = (process.env["APP_URL"]?.replace(/\/$/, "")) || "https://atc365.vercel.app";
        const done = (status: "success" | "error", message: string) =>
          Response.redirect(new URL(`/account?vatsim=${status}&message=${encodeURIComponent(message)}`, appUrl), 303);

        if (providerError) return done("error", "VATSIM sign-in was cancelled or rejected. Please try again.");
        if (!state || !code) return done("error", "The VATSIM response was incomplete.");

        const clientId = process.env["VATSIM_CLIENT_ID"];
        const clientSecret = process.env["VATSIM_CLIENT_SECRET"];
        const redirectUri = process.env["VATSIM_REDIRECT_URI"] ||
          (process.env["APP_URL"] ? `${process.env["APP_URL"].replace(/\/$/, "")}/api/vatsim/callback` : "https://atc365.vercel.app/api/vatsim/callback");
        if (!clientId || !clientSecret) return done("error", "VATSIM Connect is not configured. Please contact an administrator.");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: oauthState, error: stateError } = await supabaseAdmin
          .from("external_network_oauth_states").select("user_id, expires_at")
          .eq("state", state).eq("provider", "vatsim").maybeSingle();
        if (stateError || !oauthState || new Date(oauthState.expires_at).getTime() < Date.now()) {
          if (oauthState) await supabaseAdmin.from("external_network_oauth_states").delete().eq("state", state);
          return done("error", "This VATSIM link has expired. Please start again.");
        }
        await supabaseAdmin.from("external_network_oauth_states").delete().eq("state", state);

        try {
          const body = new URLSearchParams({
            grant_type: "authorization_code",
            code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
          });
          const tokenResponse = await fetch("https://auth.vatsim.net/oauth/token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
            body,
            cache: "no-store",
          });
          const tokenData = asObject(await tokenResponse.json().catch(() => ({})));
          const accessToken = textValue(tokenData.access_token);
          if (!tokenResponse.ok || !accessToken) {
            console.error("[ATC365 VATSIM] Token exchange rejected:", { status: tokenResponse.status, error: tokenData.error, description: tokenData.error_description });
            throw new Error("VATSIM could not complete account verification. Please check the VATSIM Connect client configuration.");
          }

          const userResponse = await fetch("https://auth.vatsim.net/api/user", {
            headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
            cache: "no-store",
          });
          if (!userResponse.ok) throw new Error("VATSIM sign-in succeeded, but the VATSIM member profile could not be retrieved.");
          const userPayload = asObject(await userResponse.json());
          const data = asObject(userPayload.data);
          const cid = textValue(data.cid);
          if (!cid || !/^\d{1,8}$/.test(cid)) throw new Error("VATSIM did not return a valid CID.");

          const vatsim = asObject(data.vatsim);
          const controllerRatingId = ratingId(vatsim.rating);
          const pilotRatingId = ratingId(vatsim.pilotrating);
          const atcRating = ratingShort(vatsim.rating);
          const pilotRating = ratingShort(vatsim.pilotrating);
          // S1 and higher are operational ATC ratings; OBS is not an ATC qualification.
          const atcExempt = controllerRatingId !== null && controllerRatingId >= 2 && controllerRatingId <= 12;
          const pilotExempt = pilotRatingId !== null && pilotRatingId > 0;
          const personal = asObject(data.personal);
          const username = textValue(personal.name_full) || cid;

          const { error: saveError } = await supabaseAdmin.from("external_network_verifications").upsert({
            user_id: oauthState.user_id,
            provider: "vatsim",
            external_user_id: cid,
            external_username: username,
            pilot_rating: pilotRating,
            atc_rating: atcRating,
            pilot_exempt: pilotExempt,
            atc_exempt: atcExempt,
            verified_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          }, { onConflict: "user_id,provider" });
          if (saveError) throw new Error("Your VATSIM account was verified, but ATC365 could not save the link.");

          const summary = pilotExempt || atcExempt
            ? "VATSIM account linked and ratings verified."
            : "VATSIM account linked. No qualifying pilot or ATC rating was found, so the exams remain required.";
          return done("success", summary);
        } catch (error) {
          console.error("[ATC365 VATSIM] Account linking failed:", error);
          return done("error", error instanceof Error ? error.message : "Could not finish VATSIM account linking.");
        }
      },
    },
  },
});
