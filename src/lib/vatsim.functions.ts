import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function vatsimBaseUrl() {
  return process.env["VATSIM_ENV"] === "sandbox"
    ? "https://auth-dev.vatsim.net"
    : "https://auth.vatsim.net";
}

export const startVatsimConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({}).parse(data ?? {}))
  .handler(async ({ context }) => {
    const clientId = process.env["VATSIM_CLIENT_ID"];
    const redirectUri = process.env["VATSIM_REDIRECT_URI"] ||
      (process.env["APP_URL"]
        ? `${process.env["APP_URL"].replace(/\/$/, "")}/auth/vatsim/callback`
        : "https://atc365.vercel.app/auth/vatsim/callback");

    if (!clientId) {
      throw new Error("VATSIM Connect is not configured in the website environment. Please contact an ATC365 administrator.");
    }

    const state = Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("external_network_oauth_states").insert({
      state,
      user_id: context.userId as string,
      provider: "vatsim",
      code_verifier: null,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    if (error) throw new Error("Could not start VATSIM account linking. Please try again.");

    const authorization = new URL("/oauth/authorize", vatsimBaseUrl());
    authorization.searchParams.set("response_type", "code");
    authorization.searchParams.set("client_id", clientId);
    authorization.searchParams.set("redirect_uri", redirectUri);
    authorization.searchParams.set("scope", "full_name vatsim_details");
    authorization.searchParams.set("state", state);

    return { url: authorization.toString() };
  });
