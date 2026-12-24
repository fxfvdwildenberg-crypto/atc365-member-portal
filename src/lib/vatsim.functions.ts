import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const startVatsimConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({}).parse(data))
  .handler(async ({ context }) => {
    const clientId = process.env["VATSIM_CLIENT_ID"];
    const redirectUri = process.env["VATSIM_REDIRECT_URI"] ||
      (process.env["APP_URL"] ? `${process.env["APP_URL"].replace(/\/$/, "")}/api/vatsim/callback` : "https://atc365.vercel.app/api/vatsim/callback");
    if (!clientId) throw new Error("VATSIM Connect is not configured yet. Please contact an ATC365 administrator.");

    const state = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("external_network_oauth_states").insert({
      state,
      user_id: context.userId as string,
      provider: "vatsim",
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    if (error) throw new Error("Could not start VATSIM account linking. Please try again.");

    const connectBaseUrl = process.env["VATSIM_CONNECT_BASE_URL"] || "https://auth.vatsim.net";
    if (!["https://auth.vatsim.net", "https://auth-dev.vatsim.net"].includes(connectBaseUrl)) {
      throw new Error("VATSIM_CONNECT_BASE_URL must be https://auth.vatsim.net or https://auth-dev.vatsim.net.");
    }
    const authorization = new URL("/oauth/authorize", connectBaseUrl);
    authorization.searchParams.set("response_type", "code");
    authorization.searchParams.set("client_id", clientId);
    authorization.searchParams.set("redirect_uri", redirectUri);
    authorization.searchParams.set("scope", "vatsim_details");
    authorization.searchParams.set("state", state);
    return { url: authorization.toString() };
  });
