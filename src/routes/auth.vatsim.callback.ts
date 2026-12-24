import { createFileRoute } from "@tanstack/react-router";

type JsonObject = Record<string, unknown>;
function asObject(value: unknown): JsonObject {
  return value && typeof value === "object" ? value as JsonObject : {};
}
function textValue(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}
function vatsimBaseUrl() {
  return process.env["VATSIM_ENV"] === "sandbox"
    ? "https://auth-dev.vatsim.net"
    : "https://auth.vatsim.net";
}

export const Route = createFileRoute("/auth/vatsim/callback")({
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

        if (providerError) return done("error", "VATSIM sign-in was cancelled.");
        if (!state || !code) return done("error", "The VATSIM response was incomplete.");

        const clientId = process.env["VATSIM_CLIENT_ID"];
        const clientSecret = process.env["VATSIM_CLIENT_SECRET"];
        const redirectUri = process.env["VATSIM_REDIRECT_URI"] ||
          (process.env["APP_URL"]
            ? `${process.env["APP_URL"].replace(/\/$/, "")}/auth/vatsim/callback`
            : "https://atc365.vercel.app/auth/vatsim/callback");

        if (!clientId || !clientSecret) {
          return done("error", "VATSIM Connect is not configured in the website environment. Please contact an ATC365 administrator.");
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: oauthState, error: stateError } = await supabaseAdmin
          .from("external_network_oauth_states")
          .select("user_id, expires_at")
          .eq("state", state)
          .eq("provider", "vatsim")
          .maybeSingle();

        if (stateError || !oauthState || new Date(oauthState.expires_at).getTime() < Date.now()) {
          if (oauthState) {
            await supabaseAdmin.from("external_network_oauth_states").delete().eq("state", state);
          }
          return done("error", "This VATSIM link has expired. Please start again.");
        }

        // Consume the one-time state before exchanging the authorization code.
        await supabaseAdmin.from("external_network_oauth_states").delete().eq("state", state);

        try {
          const tokenBody = new URLSearchParams({
            grant_type: "authorization_code",
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: redirectUri,
            code,
          });
          const tokenResponse = await fetch(new URL("/oauth/token", vatsimBaseUrl()), {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              Accept: "application/json",
            },
            body: tokenBody,
            cache: "no-store",
          });
          const tokenData = asObject(await tokenResponse.json().catch(() => ({})));
          const accessToken = textValue(tokenData.access_token);
          if (!tokenResponse.ok || !accessToken) {
            throw new Error("VATSIM could not verify this sign-in. Check the OAuth client and redirect URL.");
          }

          const profileResponse = await fetch(new URL("/api/user", vatsimBaseUrl()), {
            headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
            cache: "no-store",
          });
          if (!profileResponse.ok) {
            throw new Error("VATSIM sign-in worked, but ATC365 could not read your VATSIM profile.");
          }

          const payload = asObject(await profileResponse.json());
          const profile = asObject(payload.data ?? payload);
          const vatsim = asObject(profile.vatsim);
          const controllerRating = asObject(vatsim.rating);
          const pilotRating = asObject(vatsim.pilotrating);
          const cid = textValue(profile.cid);
          if (!cid || !/^\d{3,10}$/.test(cid)) {
            throw new Error("VATSIM did not return a valid CID.");
          }

          const controllerCode = textValue(controllerRating.short)?.toUpperCase() ?? null;
          const pilotCode = textValue(pilotRating.short)?.toUpperCase() ?? null;
          const username = textValue(asObject(profile.personal).name_full) || cid;

          // PPL and all higher VATSIM pilot ratings qualify.
          const pilotExempt = ["PPL", "IR", "CMEL", "ATPL", "FI", "FE"].includes(pilotCode ?? "");
          // S1 and all higher controller ratings qualify.
          const atcExempt = ["S1", "S2", "S3", "C1", "C2", "C3", "I1", "I2", "I3", "SUP", "ADM"].includes(controllerCode ?? "");

          const now = new Date();
          const { error: saveError } = await supabaseAdmin
            .from("external_network_verifications")
            .upsert({
              user_id: oauthState.user_id,
              provider: "vatsim",
              external_user_id: cid,
              external_username: username,
              pilot_rating: pilotCode,
              atc_rating: controllerCode,
              pilot_exempt: pilotExempt,
              atc_exempt: atcExempt,
              verified_at: now.toISOString(),
              expires_at: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString(),
              updated_at: now.toISOString(),
            }, { onConflict: "user_id,provider" });

          if (saveError) {
            throw new Error("Your VATSIM account was verified, but ATC365 could not save the link.");
          }

          const summary = pilotExempt || atcExempt
            ? `VATSIM account linked. Pilot: ${pilotCode ?? "none"}; ATC: ${controllerCode ?? "none"}.`
            : "VATSIM account linked, but no qualifying PPL or S1 rating was found. The exams remain required.";
          return done("success", summary);
        } catch (error) {
          console.error("[ATC365 VATSIM] Account linking failed:", error);
          return done("error", error instanceof Error ? error.message : "Could not finish VATSIM account linking.");
        }
      },
    },
  },
});
