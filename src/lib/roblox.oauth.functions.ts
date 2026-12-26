import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomToken(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

function getOAuthConfig() {
  const clientId = process.env["ROBLOX_CLIENT_ID"];
  const redirectUri = process.env["ROBLOX_REDIRECT_URI"];
  const clientSecret = process.env["ROBLOX_CLIENT_SECRET"];
  if (!clientId || !redirectUri || !clientSecret) {
    throw new Error("Roblox OAuth is not configured. Ask an ATC365 administrator to add the Roblox OAuth settings in Vercel.");
  }
  return { clientId, redirectUri, clientSecret };
}

export const beginRobloxOAuth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({}).parse(data ?? {}))
  .handler(async ({ context }) => {
    const { clientId, redirectUri } = getOAuthConfig();
    const userId = context.userId as string;
    const state = randomToken(32);
    const verifier = randomToken(64);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    const challenge = base64Url(new Uint8Array(digest));

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;
    const { error } = await admin.from("roblox_oauth_states").insert({
      state,
      user_id: userId,
      code_verifier: verifier,
      expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
    });
    if (error) {
      console.error("[ATC365 Roblox OAuth] Could not store state:", error);
      throw new Error("Could not start Roblox connection. Please try again.");
    }

    const authorize = new URL("https://apis.roblox.com/oauth/v1/authorize");
    authorize.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: "openid profile",
      response_type: "code",
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
    }).toString();

    return { authorizationUrl: authorize.toString() };
  });

export const completeRobloxOAuth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({
    code: z.string().min(1).max(2048),
    state: z.string().min(20).max(256),
  }).parse(data))
  .handler(async ({ data, context }) => {
    const { clientId, redirectUri, clientSecret } = getOAuthConfig();
    const userId = context.userId as string;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const admin = supabaseAdmin as any;

    const { data: oauthState, error: stateError } = await admin
      .from("roblox_oauth_states")
      .select("state,user_id,code_verifier,expires_at")
      .eq("state", data.state)
      .eq("user_id", userId)
      .maybeSingle();
    if (stateError || !oauthState || new Date(oauthState.expires_at).getTime() < Date.now()) {
      throw new Error("Roblox connection expired or could not be verified. Please try connecting again.");
    }

    await admin.from("roblox_oauth_states").delete().eq("state", data.state);

    const tokenResponse = await fetch("https://apis.roblox.com/oauth/v1/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code: data.code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        code_verifier: oauthState.code_verifier,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!tokenResponse.ok) {
      console.error("[ATC365 Roblox OAuth] Token exchange failed:", tokenResponse.status);
      throw new Error("Roblox could not complete the connection. Please try again.");
    }
    const token = await tokenResponse.json() as { access_token?: string };
    if (!token.access_token) throw new Error("Roblox did not return an access token.");

    const userResponse = await fetch("https://apis.roblox.com/oauth/v1/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!userResponse.ok) throw new Error("Your Roblox account information could not be loaded.");
    const robloxUser = await userResponse.json() as {
      sub?: string;
      preferred_username?: string;
      name?: string;
      picture?: string | null;
    };
    const robloxUserId = Number(robloxUser.sub);
    const robloxUsername = robloxUser.preferred_username;
    if (!Number.isSafeInteger(robloxUserId) || robloxUserId <= 0 || !robloxUsername) {
      throw new Error("Roblox returned incomplete account information. Please try again.");
    }

    const { data: profiles, error: lookupError } = await admin
      .from("profiles")
      .select("id,roblox_user_id,roblox_username");
    if (lookupError) throw new Error("ATC365 could not check whether this Roblox account is already linked.");
    const duplicate = (profiles ?? []).find((profile: { id: string; roblox_user_id: number | null; roblox_username: string | null }) =>
      profile.id !== userId &&
      (Number(profile.roblox_user_id) === robloxUserId || profile.roblox_username?.toLowerCase() === robloxUsername.toLowerCase())
    );
    if (duplicate) throw new Error("This Roblox account is already connected to another ATC365 account.");

    const { error: saveError } = await admin.from("profiles")
      .update({ roblox_username: robloxUsername, roblox_user_id: robloxUserId })
      .eq("id", userId);
    if (saveError) {
      console.error("[ATC365 Roblox OAuth] Could not save profile:", saveError);
      throw new Error("Your Roblox account could not be saved. Please try again.");
    }

    return {
      username: robloxUsername,
      displayName: robloxUser.name ?? robloxUsername,
      userId: robloxUserId,
      avatarUrl: robloxUser.picture ?? null,
    };
  });
