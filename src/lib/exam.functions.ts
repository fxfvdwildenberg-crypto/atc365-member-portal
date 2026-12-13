import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SUBJECTS = [
  "Air Law",
  "Aircraft General Knowledge",
  "Instrumentation",
  "Performance",
  "Flight Planning",
  "Meteorology",
  "General Navigation",
  "Radio Navigation",
  "Principles of Flight",
  "Communications",
] as const;

const startSchema = z.object({});
const submitSchema = z.object({
  attemptId: z.string().uuid(),
  answers: z.array(z.object({
    questionId: z.string().uuid(),
    selectedIndex: z.number().int().min(0).max(10),
  })).length(10),
});

export const startExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => startSchema.parse(data ?? {}))
  .handler(async ({ context }) => {
    const userId = context.userId as string;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: pool, error: poolError } = await supabaseAdmin
      .from("exam_questions")
      .select("id, subject, prompt, options")
      .eq("active", true);

    if (poolError) throw new Error("The exam question bank could not be loaded.");
    const questions = SUBJECTS.map((subject) => {
      const available = (pool ?? []).filter((q) => q.subject === subject);
      if (!available.length) throw new Error(`No active questions are available for ${subject}.`);
      return available[Math.floor(Math.random() * available.length)];
    });

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from("exam_attempts")
      .insert({
        user_id: userId,
        expires_at: expiresAt,
        question_count: 10,
        pass_mark: 75,
      })
      .select("id")
      .single();

    if (attemptError || !attempt) throw new Error("Could not start your exam.");

    const rows = questions.map((q, position) => ({
      attempt_id: attempt.id,
      question_id: q.id,
      position,
    }));
    const { error: rowsError } = await supabaseAdmin.from("exam_attempt_questions").insert(rows);
    if (rowsError) {
      await supabaseAdmin.from("exam_attempts").delete().eq("id", attempt.id);
      throw new Error("Could not prepare your exam questions.");
    }

    return {
      attemptId: attempt.id,
      expiresAt,
      questions: questions.map((q, index) => ({
        id: q.id,
        subject: q.subject,
        prompt: q.prompt,
        options: q.options as string[],
        number: index + 1,
      })),
    };
  });

export const submitExam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => submitSchema.parse(data))
  .handler(async ({ context, data }) => {
    const userId = context.userId as string;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: attempt, error: attemptError } = await supabaseAdmin
      .from("exam_attempts")
      .select("id, user_id, expires_at, submitted_at, pass_mark")
      .eq("id", data.attemptId)
      .eq("user_id", userId)
      .maybeSingle();

    if (attemptError || !attempt) throw new Error("Exam attempt not found.");
    if (attempt.submitted_at) throw new Error("This exam has already been submitted.");
    if (new Date(attempt.expires_at).getTime() < Date.now()) throw new Error("Your exam time has expired.");

    const { data: attemptQuestions, error: questionsError } = await supabaseAdmin
      .from("exam_attempt_questions")
      .select("question_id, position")
      .eq("attempt_id", attempt.id)
      .order("position");

    if (questionsError || !attemptQuestions || attemptQuestions.length !== 10) {
      throw new Error("The exam questions could not be verified.");
    }

    const validIds = new Set(attemptQuestions.map((q) => q.question_id));
    const submittedIds = new Set(data.answers.map((answer) => answer.questionId));
    if (submittedIds.size !== 10 || data.answers.some((answer) => !validIds.has(answer.questionId))) {
      throw new Error("Submit exactly one answer for every exam question.");
    }

    const ids = attemptQuestions.map((q) => q.question_id);
    const { data: answerKey, error: keyError } = await supabaseAdmin
      .from("exam_questions")
      .select("id, correct_index, options")
      .in("id", ids);

    if (keyError || !answerKey || answerKey.length !== 10) {
      throw new Error("The answer key could not be checked.");
    }

    const answersById = new Map(data.answers.map((answer) => [answer.questionId, answer.selectedIndex]));
    let correct = 0;
    for (const question of answerKey) {
      const selected = answersById.get(question.id);
      const options = question.options as string[];
      if (!Array.isArray(options) || !Number.isInteger(selected) || selected! < 0 || selected! >= options.length) {
        throw new Error("One or more selected answers are invalid.");
      }
      if (selected === question.correct_index) correct += 1;
    }

    for (const answer of data.answers) {
      const { error } = await supabaseAdmin
        .from("exam_attempt_questions")
        .update({ selected_index: answer.selectedIndex })
        .eq("attempt_id", attempt.id)
        .eq("question_id", answer.questionId);
      if (error) throw new Error("Your answers could not be saved.");
    }

    const score = correct * 10;
    const passed = score >= Number(attempt.pass_mark);
    const { error: updateError } = await supabaseAdmin
      .from("exam_attempts")
      .update({ score, passed, submitted_at: new Date().toISOString() })
      .eq("id", attempt.id)
      .eq("user_id", userId);

    if (updateError) throw new Error("Your exam result could not be saved.");
    return { correct, total: 10, score, passed };
  });
