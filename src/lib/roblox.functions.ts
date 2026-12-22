import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { randomInt } from "node:crypto";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type RobloxUser = { id: number; name: string; displayName?: string };
type RobloxFriendsResponse = { data?: RobloxUser[]; nextPageCursor?: string | null };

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
      const code = String(randomInt(1000, 10000));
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
    const profileUrl = new URL("https://users.roblox.com/v1/users/" + robloxUser.id);
    // Avoid a stale cached profile response after the user edits their Roblox About section.
    profileUrl.searchParams.set("_atc365", String(Date.now()));
    const response = await fetch(profileUrl, {
      cache: "no-store",
      headers: { "Accept": "application/json", "Cache-Control": "no-cache", "Pragma": "no-cache" },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error("Roblox profile description could not be checked. Please try again later.");
    const description = await response.json() as { description?: string };
    if (!description.description?.includes(profile.roblox_verification_code)) {
      throw new Error("Verification code not found in your Roblox About section. Add the saved 4-digit code and try again.");
    }
    const { data: profiles, error: lookupError } = await supabaseAdmin.from("profiles").select("id,roblox_username,roblox_user_id");
    if (lookupError) throw new Error("Roblox account linking is temporarily unavailable.");
    const duplicate = (profiles ?? []).find((item) => item.id !== userId &&
      (item.roblox_user_id === robloxUser.id || item.roblox_username?.toLowerCase() === robloxUser.name.toLowerCase()));
    if (duplicate) throw new Error("This Roblox account is already linked to another ATC365 account.");
    const { error: updateError } = await supabaseAdmin.from("profiles")
      .update({ roblox_username: robloxUser.name, roblox_user_id: robloxUser.id }).eq("id", userId);
    if (updateError) throw new Error("Your Roblox account could not be saved. Please try again.");
    return { username: robloxUser.name, displayName: robloxUser.displayName ?? robloxUser.name, userId: robloxUser.id,
      avatarUrl: "https://www.roblox.com/headshot-thumbnail/image?userId=" + robloxUser.id + "&width=150&height=150&format=png" };
  });
export const getMyRobloxAtc365Friends = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({}).parse(data ?? {}))
  .handler(async ({ context }) => {
    const userId = context.userId as string;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("roblox_username,roblox_user_id")
      .eq("id", userId)
      .maybeSingle();
    if (profileError || !profile?.roblox_username) {
      return { connected: false as const, friends: [] as Array<{ atcId: string; discordUsername: string; displayName: string | null; robloxUsername: string }> };
    }

    const robloxUserId = profile.roblox_user_id ?? (await resolveRobloxUser(profile.roblox_username)).id;
    if (!profile.roblox_user_id) {
      const { error: idSaveError } = await supabaseAdmin
        .from("profiles")
        .update({ roblox_user_id: robloxUserId })
        .eq("id", userId);
      if (idSaveError) throw new Error("Your Roblox account ID could not be saved. Please relink your Roblox account.");
    }
    const robloxApiKey = process.env.ROBLOX_API_KEY;
    if (!robloxApiKey) {
      throw new Error("Roblox API is not configured yet. Please contact an ATC365 administrator.");
    }

    // Roblox now requires authentication for friends-list requests.
    // Use the supported API-key-authenticated friends/find endpoint.
    const allRobloxFriends: RobloxUser[] = [];
    let cursor: string | null = null;
    for (let page = 0; page < 10; page += 1) {
      const friendsUrl = new URL(`https://friends.roblox.com/v1/users/${robloxUserId}/friends/find`);
      friendsUrl.searchParams.set("limit", "100");
      if (cursor) friendsUrl.searchParams.set("cursor", cursor);

      const friendsResponse = await fetch(friendsUrl, {
        headers: { "x-api-key": robloxApiKey },
        signal: AbortSignal.timeout(15_000),
      });
      if (!friendsResponse.ok) {
        console.error("[ATC365 Roblox] Friends API returned:", friendsResponse.status);
        throw new Error("Roblox friends could not be loaded. Check the API key permissions in Vercel.");
      }

      const friendsPayload = await friendsResponse.json() as RobloxFriendsResponse;
      allRobloxFriends.push(...(friendsPayload.data ?? []));
      cursor = friendsPayload.nextPageCursor ?? null;
      if (!cursor) break;
    }

    const friendNames = new Set(allRobloxFriends.map((friend) => friend.name.toLowerCase()));
    if (friendNames.size === 0) return { connected: true as const, friends: [] };

    const { data: members, error: membersError } = await supabaseAdmin
      .from("profiles")
      .select("atc_id,discord_username,display_name,roblox_username")
      .not("roblox_username", "is", null);
    if (membersError) throw new Error("ATC365 member matches could not be loaded.");

    const friends = (members ?? [])
      .filter((member) => member.roblox_username && friendNames.has(member.roblox_username.toLowerCase()))
      .map((member) => ({
        atcId: member.atc_id,
        discordUsername: member.discord_username,
        displayName: member.display_name,
        robloxUsername: member.roblox_username,
      }))
      .sort((a, b) => a.robloxUsername.localeCompare(b.robloxUsername));

    return { connected: true as const, friends };
  });
