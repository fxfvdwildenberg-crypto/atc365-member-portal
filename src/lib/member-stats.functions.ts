import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { syncDiscordExamRoles } from "@/lib/discord-exam-roles";

const emptySchema = z.object({});

export const getMyMemberStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => emptySchema.parse(data ?? {}))
  .handler(async ({ context }) => {
    const userId = context.userId as string;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Sync role-based exam exemptions as soon as the authenticated member dashboard loads.
    try {
      await syncDiscordExamRoles(userId);
    } catch (error) {
      console.error("[ATC365 stats] Discord role sync will be retried on exam or Play access:", error);
    }

    const [{ data: profile, error: profileError }, { data: attempts, error: attemptsError }, { data: staffAccess, error: staffError }] =
      await Promise.all([
        supabaseAdmin.from("profiles").select("created_at,verified").eq("id", userId).maybeSingle(),
        supabaseAdmin.from("exam_attempts")
          .select("score,passed,submitted_at")
          .eq("user_id", userId)
          .eq("exam_type", "pilot")
          .not("submitted_at", "is", null)
          .order("submitted_at", { ascending: false }),
        supabaseAdmin.from("staff_access").select("role").eq("user_id", userId).maybeSingle(),
      ]);

    if (profileError || !profile) {
      console.error("[ATC365 stats] Could not load member profile:", profileError);
      throw new Error("Your member profile could not be loaded. Please try again later.");
    }

    // Exam history and staff access are optional badge sources. If either table
    // is not available yet, keep the rest of the badge collection usable.
    if (attemptsError) console.error("[ATC365 stats] Could not load exam history:", attemptsError);
    if (staffError) console.error("[ATC365 stats] Could not load staff access:", staffError);

    const completed = attemptsError ? [] : (attempts ?? []);
    const passed = completed.filter((attempt) => attempt.passed === true);
    const bestScore = completed.reduce((best, attempt) => Math.max(best, attempt.score ?? 0), 0);
    const staffRole = staffError ? null : (staffAccess?.role ?? null);
    const badgeCount = Number(Boolean(profile.verified)) + Number(Boolean(staffRole)) + Number(passed.length > 0) + Number(completed.length > 0) + Number(bestScore >= 100) + Number(completed.length >= 5);

    return {
      completedExams: completed.length,
      passedExams: passed.length,
      bestScore,
      lastExamAt: completed[0]?.submitted_at ?? null,
      memberSince: profile.created_at,
      verified: profile.verified,
      staffRole,
      badgeCount,
    };
  });

export const getPublicMemberStats = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ atcId: z.string().regex(/^ATC\\d{6}$/) }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("id,created_at,verified,roblox_username")
      .eq("atc_id", data.atcId)
      .maybeSingle();

    if (profileError || !profile) throw new Error("Member statistics could not be found.");
    const [{ data: attempts, error: attemptsError }, { data: staffAccess, error: staffError }] = await Promise.all([
      supabaseAdmin.from("exam_attempts")
      .select("score,passed,submitted_at")
      .eq("user_id", profile.id)
      .eq("exam_type", "pilot")
      .not("submitted_at", "is", null)
      .order("submitted_at", { ascending: false }),
      supabaseAdmin.from("staff_access").select("role").eq("user_id", profile.id).maybeSingle(),
    ]);

    if (attemptsError) console.error("[ATC365 stats] Could not load public exam history:", attemptsError);
    if (staffError) console.error("[ATC365 stats] Could not load public staff access:", staffError);
    const completed = attemptsError ? [] : (attempts ?? []);
    const passed = completed.filter((attempt) => attempt.passed === true);
    const bestScore = completed.reduce((best, attempt) => Math.max(best, attempt.score ?? 0), 0);
    const staffRole = staffError ? null : (staffAccess?.role ?? null);
    const badgeCount = Number(Boolean(profile.verified)) + Number(Boolean(staffRole)) + Number(passed.length > 0) + Number(completed.length > 0) + Number(bestScore >= 100) + Number(completed.length >= 5);

    return {
      completedExams: completed.length,
      passedExams: passed.length,
      bestScore,
      lastExamAt: completed[0]?.submitted_at ?? null,
      memberSince: profile.created_at,
      verified: profile.verified,
      robloxUsername: profile.roblox_username || null,
      staffRole,
      badgeCount,
    };
  });
