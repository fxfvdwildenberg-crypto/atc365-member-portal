import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { robloxBioContainsVerificationCode } from "@/lib/roblox-verification";

type RobloxUser = { id: number; name: string; displayName?: string };

function generateRobloxVerificationCode(): string {
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  return String(1000 + ((values[0] ?? 0) % 9000));
}

async function resolveRobloxUser(username: string): Promise<RobloxUser> {
  const response = await fetch("https://users.roblox.com/v1/usernames/users", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: true }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("Roblox could not be reached. Please try again.");
  const result = await response.json() as { data?: RobloxUser[] };
  const user = result.data?.[0];
  if (!user || user.name.toLowerCase() !== username.toLowerCase()) {
    throw new Error("That Roblox username could not be found. Check the spelling and try again.");
  }
  return user;
}

export const getOrCreateRobloxVerificationCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({
    username: z.string().trim().min(3).max(20).regex(/^[A-Za-z0-9_]+$/),
    forceNew: z.boolean().optional().default(false),
  }).parse(data))
  .handler(async ({ data, context }) => {
    const userId = context.userId as string;
    const robloxUser = await resolveRobloxUser(data.username);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile, error } = await supabaseAdmin.from("profiles")
      .select("roblox_verification_code,pending_roblox_username,pending_roblox_user_id")
      .eq("id", userId).maybeSingle();
    if (error || !profile) throw new Error("Your ATC365 profile could not be loaded.");
    if (!data.forceNew && profile.roblox_verification_code &&
        profile.pending_roblox_user_id === robloxUser.id &&
        profile.pending_roblox_username?.toLowerCase() === robloxUser.name.toLowerCase()) {
      return { code: profile.roblox_verification_code, username: robloxUser.name };
    }
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const code = generateRobloxVerificationCode();
      const { data: saved, error: saveError } = await supabaseAdmin.from("profiles")
        .update({ roblox_verification_code: code, pending_roblox_username: robloxUser.name, pending_roblox_user_id: robloxUser.id })
        .eq("id", userId).select("roblox_verification_code").maybeSingle();
      if (!saveError && saved?.roblox_verification_code === code) return { code, username: robloxUser.name };
      if (saveError && saveError.code !== "23505") throw new Error("Your verification code could not be saved. Please try again.");
    }
    throw new Error("A unique verification code could not be generated. Please try again.");
  });

export const verifyAndLinkRoblox = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ username: z.string().trim().min(3).max(20).regex(/^[A-Za-z0-9_]+$/) }).parse(data))
  .handler(async ({ data, context }) => {
    const userId = context.userId as string;
    const robloxUser = await resolveRobloxUser(data.username);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin.from("profiles")
      .select("roblox_verification_code,pending_roblox_username,pending_roblox_user_id")
      .eq("id", userId).maybeSingle();
    if (!profile?.roblox_verification_code || profile.pending_roblox_user_id !== robloxUser.id ||
        profile.pending_roblox_username?.toLowerCase() !== robloxUser.name.toLowerCase()) {
      throw new Error("Generate a verification code for this Roblox username first.");
    }
    const robloxApiKey = process.env["ROBLOX_API_KEY"];
    if (!robloxApiKey) {
      throw new Error("Roblox verification is not configured yet. Please contact an ATC365 administrator.");
    }

    // Roblox removed bios from the public legacy endpoint. Open Cloud returns the
    // user's current About text as `about` when their bio visibility allows it.
    const response = await fetch(`https://apis.roblox.com/cloud/v2/users/${robloxUser.id}`, {
      cache: "no-store",
      headers: { "Accept": "application/json", "x-api-key": robloxApiKey },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error("[ATC365 Roblox] Profile verification returned:", response.status);
      if (response.status === 401 || response.status === 403) {
        throw new Error("Roblox verification is not configured correctly. Please contact an ATC365 administrator.");
      }
      throw new Error("Your Roblox bio could not be checked. Please try again later.");
    }
    const robloxProfile = await response.json() as { about?: string | null };
    if (!robloxBioContainsVerificationCode(robloxProfile.about, profile.roblox_verification_code)) {
      throw new Error("Verification code not found in your Roblox About section. Add the saved 4-digit code, make your bio visible to everyone, and try again.");
    }

    const { data: duplicates, error: lookupError } = await supabaseAdmin.from("profiles")
      .select("id")
      .or(`roblox_user_id.eq.${robloxUser.id},roblox_username.ilike.${robloxUser.name}`)
      .neq("id", userId)
      .limit(1);
    if (lookupError) throw new Error("Roblox account linking is temporarily unavailable.");
    if (duplicates?.length) throw new Error("This Roblox account is already linked to another ATC365 account.");

    const { error: updateError } = await supabaseAdmin.from("profiles")
      .update({
        roblox_username: robloxUser.name,
        roblox_user_id: robloxUser.id,
      })
      .eq("id", userId);
    if (updateError) throw new Error("Your Roblox account could not be saved. Please try again.");
    return { username: robloxUser.name, displayName: robloxUser.displayName ?? robloxUser.name, userId: robloxUser.id,
      avatarUrl: "https://www.roblox.com/headshot-thumbnail/image?userId=" + robloxUser.id + "&width=150&height=150&format=png" };
  });
