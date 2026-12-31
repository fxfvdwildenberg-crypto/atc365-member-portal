import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const startIvaoConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({}).parse(data))
  .handler(async ({ context }) => {
    const clientId = process.env["IVAO_CLIENT_ID"];
    const redirectUri = "https://atc365.vercel.app/auth/ivao/callback";
    if (!clientId) throw new Error("IVAO connection is not configured yet. Please contact an ATC365 administrator.");

    const discoveryResponse = await fetch("https://api.ivao.aero/.well-known/openid-configuration", { cache: "no-store" });
    if (!discoveryResponse.ok) throw new Error("Could not reach IVAO sign-in. Please try again later.");
    const discovery = await discoveryResponse.json() as { authorization_endpoint?: string };
    if (!discovery.authorization_endpoint) throw new Error("IVAO sign-in is currently unavailable.");

    const state = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("external_network_oauth_states").insert({
      state,
      user_id: context.userId as string,
      provider: "ivao",
      code_verifier: null,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    if (error) throw new Error("Could not start IVAO account linking. Please try again.");

    const authorization = new URL(discovery.authorization_endpoint);
    authorization.searchParams.set("response_type", "code");
    authorization.searchParams.set("client_id", clientId);
    authorization.searchParams.set("redirect_uri", redirectUri);
    // Follow IVAO's official server-side OAuth sample.
    authorization.searchParams.set("scope", "profile configuration training");
    authorization.searchParams.set("state", state);
    return { url: authorization.toString() };
  });
