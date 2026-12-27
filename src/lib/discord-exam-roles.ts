const PILOT_ROLE_ID = "1491459844685824051";
const ATC_ROLE_ID = "1493256521772044470";
const GUILD_ID = "1490740444466909184";

export type DiscordExamRoles = {
  isPilot: boolean;
  isAtc: boolean;
};

export async function syncDiscordExamRoles(userId: string): Promise<DiscordExamRoles> {
  const botToken = process.env["DISCORD_BOT_TOKEN"];
  if (!botToken) throw new Error("Discord role verification is not configured. Please contact an administrator.");

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: profile, error: profileError } = await supabaseAdmin
    .from("profiles")
    .select("discord_id")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) throw new Error("Your linked Discord account could not be checked.");
  if (!profile?.discord_id) return { isPilot: false, isAtc: false };

  const response = await fetch(
    `https://discord.com/api/v10/guilds/${GUILD_ID}/members/${encodeURIComponent(profile.discord_id)}`,
    { headers: { Authorization: `Bot ${botToken}` } },
  );

  if (response.status === 404) return { isPilot: false, isAtc: false };
  if (!response.ok) {
    console.error("[ATC365 roles] Discord role lookup failed:", response.status, (await response.text()).slice(0, 500));
    throw new Error("Your Discord roles could not be verified. Please try again.");
  }

  const member = await response.json() as { roles?: string[] };
  const roles = member.roles ?? [];
  const isPilot = roles.includes(PILOT_ROLE_ID);
  const isAtc = roles.includes(ATC_ROLE_ID);

  const now = new Date().toISOString();
  const ensurePassed = async (examType: "pilot" | "atc") => {
    const { data: existing, error: lookupError } = await supabaseAdmin
      .from("exam_attempts")
      .select("id")
      .eq("user_id", userId)
      .eq("exam_type", examType)
      .eq("passed", true)
      .not("submitted_at", "is", null)
      .limit(1)
      .maybeSingle();

    if (lookupError) throw new Error(`Your ${examType} exam exemption could not be checked.`);
    if (existing) return;

    const { error: insertError } = await supabaseAdmin.from("exam_attempts").insert({
      user_id: userId,
      exam_type: examType,
      expires_at: now,
      question_count: 30,
      pass_mark: 80,
      score: 100,
      passed: true,
      submitted_at: now,
    });
    if (insertError) {
      console.error("[ATC365 roles] Could not save role-based exam pass:", examType, insertError);
      throw new Error(`Your ${examType} role-based exam pass could not be saved.`);
    }
  };

  if (isPilot || isAtc) await ensurePassed("pilot");
  if (isAtc) await ensurePassed("atc");

  return { isPilot, isAtc };
}
