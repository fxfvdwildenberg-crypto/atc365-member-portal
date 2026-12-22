import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const emptySchema = z.object({});

export const getMyMemberStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => emptySchema.parse(data ?? {}))
  .handler(async ({ context }) => {
    const userId = context.userId as string;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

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

    if (profileError || attemptsError || staffError || !profile) {
      console.error("[ATC365 stats] Could not load member statistics:", profileError ?? attemptsError);
      throw new Error("Your member statistics could not be loaded.");
    }

    const completed = attempts ?? [];
    const passed = completed.filter((attempt) => attempt.passed === true);
    const bestScore = completed.reduce((best, attempt) => Math.max(best, attempt.score ?? 0), 0);
    const staffRole = staffAccess?.role ?? null;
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
  .inputValidator((data) => z.object({ atcId: z.string().regex(/^ATC\d{6}$/) }).parse(data))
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

    if (attemptsError || staffError) throw new Error("Member statistics could not be loaded.");
    const completed = attempts ?? [];
    const passed = completed.filter((attempt) => attempt.passed === true);
    const bestScore = completed.reduce((best, attempt) => Math.max(best, attempt.score ?? 0), 0);
    const staffRole = staffAccess?.role ?? null;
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
