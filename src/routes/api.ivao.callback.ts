import { createFileRoute } from "@tanstack/react-router";

type JsonObject = Record<string, unknown>;
function asObject(value: unknown): JsonObject { return value && typeof value === "object" ? value as JsonObject : {}; }
function textValue(...values: unknown[]): string | null {
  for (const value of values) if (typeof value === "string" && value.trim()) return value.trim();
  return null;
}
function findIvaoVid(value: unknown, depth = 0): string | null {
  if (depth > 6 || value == null) return null;
  if (Array.isArray(value)) {
    for (const item of value) { const found = findIvaoVid(item, depth + 1); if (found) return found; }
    return null;
  }
  if (typeof value !== "object") return null;
  const object = value as JsonObject;
  for (const key of ["vid", "userId", "userID", "user_id", "id", "sub"]) {
    const candidate = object[key];
    const normalized = typeof candidate === "number" && Number.isSafeInteger(candidate) && candidate > 0
      ? String(candidate)
      : typeof candidate === "string" ? candidate.trim() : "";
    // Accept up to 40 Unicode letters, numbers, marks, symbols (including emoji),
    // or punctuation characters in the external identifier.
    if (/^[\p{L}\p{M}\p{N}\p{S}\p{P}]{1,40}$/u.test(normalized)) return normalized;
  }
  for (const child of Object.values(object)) {
    if (child && typeof child === "object") { const found = findIvaoVid(child, depth + 1); if (found) return found; }
  }
  return null;
}
function collectRatingCodes(value: unknown): string[] {
  const found: string[] = [];
  const visit = (item: unknown, depth = 0) => {
    if (depth > 5 || item == null) return;
    if (Array.isArray(item)) { for (const child of item) visit(child, depth + 1); return; }
    if (typeof item !== "object") return;
    const object = item as JsonObject;
    for (const key of ["code", "rating", "ratingCode", "shortName", "name", "label"]) {
      const candidate = object[key];
      if (typeof candidate === "string" && /^[A-Z0-9]{2,6}$/i.test(candidate.trim())) found.push(candidate.trim().toUpperCase());
    }
    for (const [key, child] of Object.entries(object)) if (Array.isArray(child) || (child && typeof child === "object")) visit(child, depth + 1);
  };
  visit(value);
  return [...new Set(found)];
}


const IVAO_ATC365_ROLE_IDS = {
  S1: "1493256521772044470",
  S2: "1585744583122231406",
  S3: "1585744776383172618",
  C1: "1585744853269086389",
  C2: "1585745363166429194",
  PILOT: "1491459844685824051",
} as const;

function rolesForIvaoRatings(codes: string[]): string[] {
  const roles = new Set<string>();
  if (codes.includes("AS3")) {
    roles.add(IVAO_ATC365_ROLE_IDS.S1);
    roles.add(IVAO_ATC365_ROLE_IDS.S2);
  }
  if (codes.includes("ADC")) {
    roles.add(IVAO_ATC365_ROLE_IDS.S1);
    roles.add(IVAO_ATC365_ROLE_IDS.S3);
  }
  if (codes.includes("APC")) {
    roles.add(IVAO_ATC365_ROLE_IDS.S1);
    roles.add(IVAO_ATC365_ROLE_IDS.C1);
  }
  if (codes.includes("ACC") || codes.includes("SEC")) {
    roles.add(IVAO_ATC365_ROLE_IDS.S1);
    roles.add(IVAO_ATC365_ROLE_IDS.C2);
  }
  if (["AS2", "AS3", "ADC", "APC", "ACC", "SEC"].some((rating) => codes.includes(rating))) {
    roles.add(IVAO_ATC365_ROLE_IDS.PILOT);
  }
  return [...roles];
}

async function assignIvaoAtc365Roles(userId: string, codes: string[]): Promise<void> {
  const roleIds = rolesForIvaoRatings(codes);
  if (!roleIds.length) return;
  const botToken = process.env["DISCORD_BOT_TOKEN"];
  const guildId = process.env["DISCORD_GUILD_ID"] || "1490740444466909184";
  if (!botToken) {
    console.error("[ATC365 IVAO] DISCORD_BOT_TOKEN is missing; IVAO roles could not be assigned.");
    return;
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: profile, error } = await supabaseAdmin.from("profiles").select("discord_id").eq("id", userId).maybeSingle();
  if (error || !profile?.discord_id) {
    console.error("[ATC365 IVAO] Could not find linked Discord ID for role assignment:", error);
    return;
  }
  for (const roleId of roleIds) {
    const response = await fetch(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(profile.discord_id)}/roles/${encodeURIComponent(roleId)}`,
      { method: "PUT", headers: { Authorization: `Bot ${botToken}`, "Content-Length": "0" } },
    );
    if (!response.ok) {
      console.error("[ATC365 IVAO] Discord role assignment failed:", roleId, response.status, (await response.text()).slice(0, 400));
    }
  }
}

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

        if (providerError) return done("error", "IVAO sign-in was cancelled.");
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
            grant_type: "authorization_code", code, client_id: clientId, client_secret: clientSecret,
            redirect_uri: redirectUri, code_verifier: oauthState.code_verifier || "",
          });
          const tokenResponse = await fetch(discovery.token_endpoint, {
            method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body,
            cache: "no-store",
          });
          const tokenData = asObject(await tokenResponse.json().catch(() => ({})));
          const accessToken = textValue(tokenData.access_token);
          if (!tokenResponse.ok || !accessToken) throw new Error("IVAO could not verify this sign-in. Check the OAuth app redirect URL and credentials.");

          const headers: Record<string, string> = { Authorization: `Bearer ${accessToken}`, Accept: "application/json" };
          if (apiKey) headers.apiKey = apiKey;

          // Prefer the OIDC userinfo endpoint for the authenticated identity. IVAO's
          // Core API profile is also queried for display name and compatibility.
          let userInfo: unknown = null;
          if (discovery.userinfo_endpoint) {
            const userInfoResponse = await fetch(discovery.userinfo_endpoint, { headers, cache: "no-store" });
            if (userInfoResponse.ok) userInfo = await userInfoResponse.json().catch(() => null);
          }
          const profileResponse = await fetch("https://api.ivao.aero/v2/users/me", { headers, cache: "no-store" });
          const profilePayload: unknown = profileResponse.ok ? await profileResponse.json().catch(() => ({})) : {};
          const profileRoot = asObject(profilePayload);
          const profile = asObject(profileRoot.user ?? profileRoot.data ?? profileRoot.profile ?? profileRoot);
          const vid = findIvaoVid(userInfo) ?? findIvaoVid(profilePayload);
          if (!vid) {
            console.error("[ATC365 IVAO] Could not find a VID in the authenticated user response.", {
              userInfoKeys: Object.keys(asObject(userInfo)),
              profileKeys: Object.keys(profileRoot),
            });
            throw new Error("IVAO sign-in completed, but IVAO did not provide a readable VID. Please try again later.");
          }

          let ratingPayload: unknown = [];
          const ratingsResponse = await fetch(`https://api.ivao.aero/v2/training/ratings/user/${encodeURIComponent(vid)}`, { headers, cache: "no-store" });
          if (ratingsResponse.ok) ratingPayload = await ratingsResponse.json();
          const codes = collectRatingCodes(ratingPayload);
          const pilotCodes = codes.filter((rating) => /^(PP|SPP|CP|ATP|SFI|CFI)$/.test(rating));
          const atcCodes = codes.filter((rating) => /^(AS2|AS3|ADC|APC|ACC|SEC)$/.test(rating));
          const pilotRating = pilotCodes.join(", ") || null;
          const atcRating = atcCodes.join(", ") || null;
          const pilotExempt = pilotCodes.length > 0;
          const atcExempt = atcCodes.length > 0;
          const username = textValue(profile.name, profile.username, profile.callsign) || vid;

          const { error: saveError } = await supabaseAdmin.from("external_network_verifications").upsert({
            user_id: oauthState.user_id, provider: "ivao", external_user_id: vid, external_username: username,
            pilot_rating: pilotRating, atc_rating: atcRating, pilot_exempt: pilotExempt, atc_exempt: atcExempt,
            verified_at: new Date().toISOString(), expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
            updated_at: new Date().toISOString(),
          }, { onConflict: "user_id,provider" });
          if (saveError) throw new Error("Your IVAO account was verified, but ATC365 could not save the link.");
          await assignIvaoAtc365Roles(oauthState.user_id, atcCodes);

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
