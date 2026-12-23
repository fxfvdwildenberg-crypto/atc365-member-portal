import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const startIvaoConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({}).parse(data))
  .handler(async ({ context }) => {
    const clientId = process.env["IVAO_CLIENT_ID"];
    const redirectUri = process.env["IVAO_REDIRECT_URI"] ||
      (process.env["APP_URL"] ? `${(process.env["APP_URL"].endsWith("/") ? process.env["APP_URL"].slice(0, -1) : process.env["APP_URL"])}/api/ivao/callback` : "https://atc365.vercel.app/api/ivao/callback");
    if (!clientId) throw new Error("IVAO connection is not configured yet. Please contact an ATC365 administrator.");

    const discoveryResponse = await fetch("https://api.ivao.aero/.well-known/openid-configuration", { cache: "no-store" });
    if (!discoveryResponse.ok) throw new Error("Could not reach IVAO sign-in. Please try again later.");
    const discovery = await discoveryResponse.json() as { authorization_endpoint?: string };
    if (!discovery.authorization_endpoint) throw new Error("IVAO sign-in is currently unavailable.");

    const state = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
    const verifierBytes = crypto.getRandomValues(new Uint8Array(48));
    const verifier = btoa(String.fromCharCode(...verifierBytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
    const challengeBytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    const challenge = btoa(String.fromCharCode(...challengeBytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("external_network_oauth_states").insert({
      state,
      user_id: context.userId as string,
      provider: "ivao",
      code_verifier: verifier,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    if (error) throw new Error("Could not start IVAO account linking. Please try again.");

    const authorization = new URL(discovery.authorization_endpoint);
    authorization.searchParams.set("response_type", "code");
    authorization.searchParams.set("client_id", clientId);
    authorization.searchParams.set("redirect_uri", redirectUri);
    authorization.searchParams.set("scope", "openid profile training");
    authorization.searchParams.set("state", state);
    authorization.searchParams.set("code_challenge", challenge);
    authorization.searchParams.set("code_challenge_method", "S256");
    return { url: authorization.toString() };
  });
