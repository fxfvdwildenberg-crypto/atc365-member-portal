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

    const [{ data: profile, error: profileError }, { data: attempts, error: attemptsError }] =
      await Promise.all([
        supabaseAdmin.from("profiles").select("created_at,verified").eq("id", userId).maybeSingle(),
        supabaseAdmin.from("exam_attempts")
          .select("score,passed,submitted_at")
          .eq("user_id", userId)
          .not("submitted_at", "is", null)
          .order("submitted_at", { ascending: false }),
      ]);

    if (profileError || attemptsError || !profile) {
      console.error("[ATC365 stats] Could not load member statistics:", profileError ?? attemptsError);
      throw new Error("Your member statistics could not be loaded.");
    }

    const completed = attempts ?? [];
    const passed = completed.filter((attempt) => attempt.passed === true);
    const bestScore = completed.reduce((best, attempt) => Math.max(best, attempt.score ?? 0), 0);
    const points = completed.length * 25 + passed.length * 100 + (completed.length >= 5 ? 75 : 0) + (profile.verified ? 50 : 0);

    return {
      completedExams: completed.length,
      passedExams: passed.length,
      bestScore,
      lastExamAt: completed[0]?.submitted_at ?? null,
      memberSince: profile.created_at,
      verified: profile.verified,
      points,
    };
  });

export const getPublicMemberStats = createServerFn({ method: "GET" })
  .inputValidator((data) => z.object({ atcId: z.string().regex(/^ATC\\d{6}$/) }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("id,created_at,verified")
      .eq("atc_id", data.atcId)
      .maybeSingle();

    if (profileError || !profile) throw new Error("Member statistics could not be found.");
    const { data: attempts, error: attemptsError } = await supabaseAdmin
      .from("exam_attempts")
      .select("score,passed,submitted_at")
      .eq("user_id", profile.id)
      .not("submitted_at", "is", null)
      .order("submitted_at", { ascending: false });

    if (attemptsError) throw new Error("Member statistics could not be loaded.");
    const completed = attempts ?? [];
    const passed = completed.filter((attempt) => attempt.passed === true);
    const bestScore = completed.reduce((best, attempt) => Math.max(best, attempt.score ?? 0), 0);
    const points = completed.length * 25 + passed.length * 100 + (completed.length >= 5 ? 75 : 0) + (profile.verified ? 50 : 0);

    return {
      completedExams: completed.length,
      passedExams: passed.length,
      bestScore,
      lastExamAt: completed[0]?.submitted_at ?? null,
      memberSince: profile.created_at,
      verified: profile.verified,
      points,
    };
  });
