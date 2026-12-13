import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { startExam, submitExam } from "@/lib/exam.functions";

type ExamQuestion = {
  id: string;
  subject: string;
  prompt: string;
  options: string[];
  number: number;
};

export const Route = createFileRoute("/_authenticated/exam")({
  head: () => ({ meta: [{ title: "Pilot Exam — ATC365" }, { name: "description", content: "ATC365 pilot knowledge exam." }] }),
  component: ExamPage,
});

function ExamPage() {
  const start = useServerFn(startExam);
  const submit = useServerFn(submitExam);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ correct: number; total: number; score: number; passed: boolean } | null>(null);

  async function beginExam() {
    setBusy(true); setError(null); setResult(null); setAnswers({});
    try {
      const exam = await start({ data: {} });
      setQuestions(exam.questions as ExamQuestion[]);
      setAttemptId(exam.attemptId);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the exam.");
    } finally { setBusy(false); }
  }

  async function finishExam() {
    if (!attemptId || Object.keys(answers).length !== 10) return;
    setBusy(true); setError(null);
    try {
      const outcome = await submit({
        data: {
          attemptId,
          answers: questions.map((q) => ({ questionId: q.id, selectedIndex: answers[q.id] })),
        },
      });
      setResult(outcome);
      setAttemptId(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit the exam.");
    } finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <Link to="/home" className="text-sm text-muted-foreground hover:text-primary">← Back to dashboard</Link>
          <p className="mt-5 text-xs font-semibold uppercase tracking-[0.22em] text-primary">ATC365 • Pilot knowledge</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Pilot Exam</h1>
          <p className="mt-2 text-muted-foreground">10 questions · 10 subjects · 30 minutes · 75% required to pass</p>
        </div>

        {!attemptId && !result && (
          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold">Ready to begin?</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              You will receive one randomly selected question from each subject. Your questions may differ from another candidate’s exam.
              You need at least 8 correct answers out of 10 to pass.
            </p>
            <Button className="mt-6" onClick={beginExam} disabled={busy}>{busy ? "Preparing exam…" : "Start exam"}</Button>
          </section>
        )}

        {attemptId && (
          <section className="space-y-5">
            <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-sm">
              <span className="text-muted-foreground">Answered</span>
              <strong>{Object.keys(answers).length} / 10</strong>
            </div>
            {questions.map((q) => (
              <article key={q.id} className="rounded-2xl border border-border bg-card p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary">{q.subject}</span>
                  <span className="text-xs text-muted-foreground">Question {q.number} of 10</span>
                </div>
                <h2 className="text-lg font-semibold">{q.prompt}</h2>
                <div className="mt-4 grid gap-2">
                  {q.options.map((option, index) => (
                    <button
                      type="button"
                      key={index}
                      onClick={() => setAnswers((current) => ({ ...current, [q.id]: index }))}
                      className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition-colors ${answers[q.id] === index ? "border-primary bg-primary/10 text-foreground" : "border-border bg-background hover:bg-accent"}`}
                    >
                      <span className="mr-3 font-semibold text-primary">{String.fromCharCode(65 + index)}.</span>{option}
                    </button>
                  ))}
                </div>
              </article>
            ))}
            <Button className="w-full" onClick={finishExam} disabled={busy || Object.keys(answers).length !== 10}>
              {busy ? "Submitting…" : "Submit exam"}
            </Button>
            {Object.keys(answers).length !== 10 && <p className="text-center text-xs text-muted-foreground">Answer all 10 questions before submitting.</p>}
          </section>
        )}

        {result && (
          <section className="rounded-2xl border border-border bg-card p-7 text-center">
            <div className={`mx-auto grid h-16 w-16 place-items-center rounded-full text-2xl font-bold ${result.passed ? "bg-emerald-500/15 text-emerald-400" : "bg-destructive/15 text-destructive"}`}>
              {result.passed ? "✓" : "×"}
            </div>
            <h2 className="mt-4 text-2xl font-bold">{result.passed ? "Exam passed" : "Exam not passed"}</h2>
            <p className="mt-2 text-4xl font-bold tabular-nums">{result.score}%</p>
            <p className="mt-1 text-sm text-muted-foreground">{result.correct} out of {result.total} answers correct</p>
            <p className="mt-4 text-sm text-muted-foreground">Pass mark: 75% (at least 8/10)</p>
            <Button className="mt-6" onClick={beginExam} disabled={busy}>Try another exam</Button>
          </section>
        )}

        {error && <p role="alert" className="mt-5 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      </div>
    </main>
  );
}
