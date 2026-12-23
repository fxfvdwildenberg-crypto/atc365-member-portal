import { createFileRoute } from "@tanstack/react-router";

type JsonObject = Record<string, unknown>;
function asObject(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}
function textValue(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return null;
}
function numericRating(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value);
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const object = value as JsonObject;
    for (const key of ["id", "ratingId", "rating_id", "value"]) {
      const result = numericRating(object[key]);
      if (result !== null) return result;
    }
  }
  return null;
}
function findRatingId(root: unknown, kind: "pilot" | "atc"): number | null {
  const visited = new Set<object>();
  const walk = (value: unknown, path: string[] = [], depth = 0): number | null => {
    if (depth > 8 || value == null || typeof value !== "object" || visited.has(value as object)) return null;
    visited.add(value as object);
    if (Array.isArray(value)) {
      for (const child of value) {
        const found = walk(child, path, depth + 1);
        if (found !== null) return found;
      }
      return null;
    }
    const object = value as JsonObject;
    for (const [key, child] of Object.entries(object)) {
      const normalized = key.toLowerCase().replace(/[^a-z]/g, "");
      const isKind = kind === "pilot"
        ? normalized.includes("pilot") || normalized.includes("flight")
        : normalized.includes("atc") || normalized.includes("controller");
      const ratingContext = [...path, normalized].some((part) => part.includes("rating") || part === "pilot" || part === "atc" || part === "controller" || part === "flight");
      if (isKind && (normalized.includes("rating") || normalized === kind || normalized === "flight" || normalized === "controller")) {
        const direct = numericRating(child);
        if (direct !== null) return direct;
      }
      if (ratingContext || isKind) {
        if (["id", "ratingid", "rating_id", "value"].includes(key.toLowerCase())) {
          const direct = numericRating(child);
          if (direct !== null) return direct;
        }
      }
      const found = walk(child, [...path, normalized], depth + 1);
      if (found !== null) return found;
    }
    return null;
  };
  return walk(root);
}

const PILOT_RATINGS: Record<number, string> = {
  2: "FS1", 3: "FS2", 4: "FS3", 5: "PP", 6: "SPP", 7: "CP", 8: "ATP", 9: "SFI", 10: "CFI",
};
const ATC_RATINGS: Record<number, string> = {
  2: "AS1", 3: "AS2", 4: "AS3", 5: "ADC", 6: "APC", 7: "ACC", 8: "SEC", 9: "SAI", 10: "CAI",
};

export const Route = createFileRoute("/api/ivao/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const state = url.searchParams.get("state");
        const code = url.searchParams.get("code");
        const providerError = url.searchParams.get("error");
        const appUrl = (process.env["APP_URL"]?.endsWith("/") ? process.env["APP_URL"].slice(0, -1) : process.env["APP_URL"]) || "https://atc365.vercel.app";
        const done = (status: "success" | "error", message: string) =>
          Response.redirect(new URL(`/account?ivao=${status}&message=${encodeURIComponent(message)}`, appUrl), 303);

        if (providerError) return done("error", "IVAO sign-in was cancelled or rejected. Please try again.");
        if (!state || !code) return done("error", "The IVAO response was incomplete.");

        const clientId = process.env["IVAO_CLIENT_ID"];
        const clientSecret = process.env["IVAO_CLIENT_SECRET"];
        const apiKey = process.env["IVAO_API_KEY"];
        const redirectUri = process.env["IVAO_REDIRECT_URI"] ||
          (process.env["APP_URL"] ? `${(process.env["APP_URL"].endsWith("/") ? process.env["APP_URL"].slice(0, -1) : process.env["APP_URL"])}/api/ivao/callback` : "https://atc365.vercel.app/api/ivao/callback");
        if (!clientId || !clientSecret) return done("error", "IVAO linking is not configured. Please contact an administrator.");

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: oauthState, error: stateError } = await supabaseAdmin
          .from("external_network_oauth_states").select("user_id, code_verifier, expires_at")
          .eq("state", state).eq("provider", "ivao").maybeSingle();
        if (stateError || !oauthState || new Date(oauthState.expires_at).getTime() < Date.now()) {
          if (oauthState) await supabaseAdmin.from("external_network_oauth_states").delete().eq("state", state);
          return done("error", "This IVAO link has expired. Please start again.");
        }
        await supabaseAdmin.from("external_network_oauth_states").delete().eq("state", state);

        try {
          const discoveryResponse = await fetch("https://api.ivao.aero/.well-known/openid-configuration", { cache: "no-store" });
          if (!discoveryResponse.ok) throw new Error("Could not load IVAO OAuth configuration.");
          const discovery = await discoveryResponse.json() as { token_endpoint?: string; userinfo_endpoint?: string };
          if (!discovery.token_endpoint) throw new Error("IVAO token endpoint is missing.");

          const body = new URLSearchParams({
            grant_type: "authorization_code",
            code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
            code_verifier: oauthState.code_verifier || "",
          });
          const tokenResponse = await fetch(discovery.token_endpoint, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
            body,
            cache: "no-store",
          });
          const tokenData = asObject(await tokenResponse.json().catch(() => ({})));
          const accessToken = textValue(tokenData.access_token);
          if (!tokenResponse.ok || !accessToken) {
            console.error("[ATC365 IVAO] Token exchange rejected:", { status: tokenResponse.status, error: tokenData.error, description: tokenData.error_description });
            throw new Error("IVAO could not complete account verification. Please check the OAuth app configuration.");
          }

          if (!discovery.userinfo_endpoint) throw new Error("IVAO user profile endpoint is missing.");
          const userInfoResponse = await fetch(discovery.userinfo_endpoint, {
            headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
            cache: "no-store",
          });
          if (!userInfoResponse.ok) throw new Error("IVAO sign-in succeeded, but the IVAO account ID could not be retrieved.");
          const userInfo = asObject(await userInfoResponse.json());
          const vid = textValue(userInfo.vid, userInfo.id, userInfo.sub);
          if (!vid || !/^\d+$/.test(vid)) throw new Error("IVAO did not return a valid numeric VID.");

          // IVAO's Core API exposes public user ratings on GET /v2/users/{vid}.
          // The API key authenticates ATC365 as an application; no training API scope is required.
          const profileHeaders: Record<string, string> = { Accept: "application/json" };
          if (apiKey) profileHeaders.apiKey = apiKey;
          else profileHeaders.Authorization = `Bearer ${accessToken}`;
          const profileResponse = await fetch(`https://api.ivao.aero/v2/users/${encodeURIComponent(vid)}`, {
            headers: profileHeaders,
            cache: "no-store",
          });
          if (!profileResponse.ok) {
            const responseText = (await profileResponse.text()).slice(0, 300);
            console.error("[ATC365 IVAO] Core user lookup failed:", { status: profileResponse.status, response: responseText });
            throw new Error("IVAO account was identified, but its public ratings could not be retrieved. Check the IVAO API Key.");
          }
          const profilePayload = asObject(await profileResponse.json());
          const profile = asObject(profilePayload.user ?? profilePayload.data ?? profilePayload);
          const pilotRatingId = findRatingId(profile, "pilot");
          const atcRatingId = findRatingId(profile, "atc");
          const pilotRating = pilotRatingId === null ? null : PILOT_RATINGS[pilotRatingId] ?? null;
          const atcRating = atcRatingId === null ? null : ATC_RATINGS[atcRatingId] ?? null;

          // Only earned operational ratings grant exemptions; basic/student ratings do not.
          const pilotExempt = pilotRatingId !== null && pilotRatingId >= 5 && pilotRatingId <= 8;
          const atcExempt = atcRatingId !== null && atcRatingId >= 2 && atcRatingId <= 8;
          const username = textValue(profile.name, profile.username, profile.callsign, userInfo.name, userInfo.preferred_username) || vid;

          const { error: saveError } = await supabaseAdmin.from("external_network_verifications").upsert({
            user_id: oauthState.user_id,
            provider: "ivao",
            external_user_id: vid,
            external_username: username,
            pilot_rating: pilotRating,
            atc_rating: atcRating,
            pilot_exempt: pilotExempt,
            atc_exempt: atcExempt,
            verified_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          }, { onConflict: "user_id,provider" });
          if (saveError) throw new Error("Your IVAO account was verified, but ATC365 could not save the link.");

          const summary = pilotExempt || atcExempt
            ? "IVAO account linked and ratings verified."
            : "IVAO account linked. No qualifying pilot or ATC rating was found, so the exams remain required.";
          return done("success", summary);
        } catch (error) {
          console.error("[ATC365 IVAO] Account linking failed:", error);
          return done("error", error instanceof Error ? error.message : "Could not finish IVAO account linking.");
        }
      },
    },
  },
});
