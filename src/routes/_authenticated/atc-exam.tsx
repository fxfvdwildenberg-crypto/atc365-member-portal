import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { startAtcExam, submitAtcExam } from "@/lib/atc-exam.functions";

type Question = { id: string; subject: string; prompt: string; options: string[]; number: number };
type ReviewItem = { questionId: string; subject: string; prompt: string; selectedAnswer: string; correctAnswer: string; correct: boolean; explanation: string };
type Result = { correct: number; total: number; score: number; passed: boolean; review: ReviewItem[]; attemptsRemainingToday: number };

export const Route = createFileRoute("/_authenticated/atc-exam")({
  head: () => ({ meta: [{ title: "ATC Exam — ATC365" }, { name: "description", content: "ATC365 air traffic controller knowledge exam." }] }),
  component: AtcExamPage,
});

function AtcExamPage() {
  const start = useServerFn(startAtcExam);
  const submit = useServerFn(submitAtcExam);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(45 * 60);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [current, setCurrent] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!attemptId || !expiresAt) return;
    const update = () => setRemaining(Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [attemptId, expiresAt]);

  async function begin() {
    setBusy(true); setError(""); setResult(null); setAnswers({}); setCurrent(0);
    try {
      const exam = await start({ data: {} });
      setQuestions(exam.questions as Question[]);
      setAttemptId(exam.attemptId);
      setExpiresAt(exam.expiresAt);
      setRemaining(45 * 60);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start the ATC exam.");
    } finally { setBusy(false); }
  }

  async function finish() {
    if (!attemptId || Object.keys(answers).length !== 30 || remaining <= 0) return;
    setBusy(true); setError("");
    try {
      const outcome = await submit({
        data: {
          attemptId,
          answers: questions.map((question) => ({ questionId: question.id, selectedIndex: answers[question.id] })),
        },
      });
      setResult(outcome);
      setAttemptId(null);
      setExpiresAt(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit the ATC exam.");
    } finally { setBusy(false); }
  }

  const question = questions[current];
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <main className="portal-main">
      <div className="mb-7">
        <Link to="/home" className="text-sm text-white/55 hover:text-white">← Back to dashboard</Link>
        <p className="portal-eyebrow mt-4">Controller certification</p>
        <h1 className="mt-2 text-3xl font-semibold text-white">ATC Exam</h1>
        <p className="mt-2 text-sm text-white/65">A more advanced assessment covering phraseology, separation, airspace, clearances, emergencies, weather and traffic management.</p>
      </div>

      {!attemptId && !result && (
        <section className="rounded-2xl border border-white/15 bg-slate-950/80 p-6">
          <h2 className="text-xl font-semibold text-white">Before you begin</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-white/5 p-4"><strong className="block text-2xl text-white">30</strong><span className="text-sm text-white/55">Questions</span></div>
            <div className="rounded-xl bg-white/5 p-4"><strong className="block text-2xl text-white">45:00</strong><span className="text-sm text-white/55">Time limit</span></div>
            <div className="rounded-xl bg-white/5 p-4"><strong className="block text-2xl text-white">80%</strong><span className="text-sm text-white/55">Pass mark</span></div>
          </div>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-white/65">
            <li>Questions are randomly selected from seven ATC subject areas.</li>
            <li>Answer every question before submitting.</li>
            <li>Your answers are automatically marked after submission.</li>
            <li>You will receive a full review showing correct answers and explanations.</li>
            <li>You can start up to 3 ATC exam attempts per day (Netherlands time).</li>
          </ul>
          <Button className="mt-6" onClick={begin} disabled={busy}>{busy ? "Preparing ATC exam…" : "Start ATC exam"}</Button>
        </section>
      )}

      {attemptId && question && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-slate-950/80 px-4 py-3">
            <span className="text-sm text-white/60">Answered <strong className="ml-1 text-white">{Object.keys(answers).length}/30</strong></span>
            <span className={remaining < 300 ? "font-mono text-lg font-bold text-amber-300" : "font-mono text-lg font-bold text-white"}>Time remaining {mm}:{ss}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-sky-400" style={{ width: `${Object.keys(answers).length / 30 * 100}%` }} /></div>
          <article className="rounded-2xl border border-white/15 bg-slate-950/80 p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-sky-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-sky-200">{question.subject}</span>
              <span className="text-xs text-white/45">Question {question.number} of 30</span>
            </div>
            <h2 className="text-lg font-semibold leading-7 text-white">{question.prompt}</h2>
            <div className="mt-5 grid gap-2">
              {question.options.map((option, index) => (
                <button key={index} type="button" onClick={() => setAnswers((previous) => ({ ...previous, [question.id]: index }))}
                  className={answers[question.id] === index ? "w-full rounded-xl border border-sky-300/60 bg-sky-400/15 px-4 py-3 text-left text-sm text-white" : "w-full rounded-xl border border-white/10 bg-white/[.03] px-4 py-3 text-left text-sm text-white/75 hover:bg-white/[.07]"}>
                  <span className="mr-3 font-semibold text-sky-300">{String.fromCharCode(65 + index)}.</span>{option}
                </button>
              ))}
            </div>
          </article>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="outline" onClick={() => setCurrent((value) => Math.max(0, value - 1))} disabled={current === 0 || busy}>Previous</Button>
            {current < 29 ? <Button onClick={() => setCurrent((value) => Math.min(29, value + 1))} disabled={busy}>Next question</Button> :
              <Button onClick={finish} disabled={busy || Object.keys(answers).length !== 30 || remaining <= 0}>{busy ? "Marking exam…" : "Submit for review"}</Button>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {questions.map((item, index) => <button key={item.id} type="button" aria-label={`Go to question ${index + 1}`} onClick={() => setCurrent(index)}
              className={index === current ? "h-8 w-8 rounded-md bg-sky-400 text-xs font-bold text-slate-950" : answers[item.id] !== undefined ? "h-8 w-8 rounded-md bg-sky-400/20 text-xs text-sky-100" : "h-8 w-8 rounded-md bg-white/5 text-xs text-white/50"}>{index + 1}</button>)}
          </div>
          {remaining <= 0 && <p role="alert" className="rounded-lg border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-200">Time has expired. This attempt can no longer be submitted.</p>}
        </section>
      )}

      {result && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-white/15 bg-slate-950/80 p-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/50">ATC exam result</p>
            <h2 className="mt-3 text-2xl font-semibold text-white">{result.passed ? "ATC Exam Passed" : "Not passed — keep practising"}</h2>
            <p className="mt-4 text-5xl font-bold tabular-nums text-white">{result.score}%</p>
            <p className="mt-2 text-sm text-white/60">{result.correct} of {result.total} correct · Pass mark 80%</p>
            <p className="mt-2 text-sm text-white/55">{result.attemptsRemainingToday} ATC exam attempt{result.attemptsRemainingToday === 1 ? "" : "s"} remaining today.</p>
            <Button className="mt-5" onClick={begin} disabled={busy || result.attemptsRemainingToday <= 0}>{result.attemptsRemainingToday <= 0 ? "Daily limit reached" : "Retake ATC exam"}</Button>
          </div>
          <div>
            <h2 className="mb-3 text-xl font-semibold text-white">Automatic exam review</h2>
            <p className="mb-4 text-sm text-white/55">Review every question, your answer, the correct answer and the explanation.</p>
            <div className="space-y-3">
              {result.review.map((item, index) => (
                <article key={item.questionId} className={item.correct ? "rounded-xl border border-emerald-400/25 bg-emerald-950/25 p-4" : "rounded-xl border border-rose-400/25 bg-rose-950/20 p-4"}>
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-white/50">{index + 1}. {item.subject}</span><span className={item.correct ? "text-xs font-semibold text-emerald-300" : "text-xs font-semibold text-rose-300"}>{item.correct ? "Correct" : "Incorrect"}</span></div>
                  <h3 className="mt-2 font-medium text-white">{item.prompt}</h3>
                  <p className="mt-3 text-sm text-white/60">Your answer: <span className="text-white/85">{item.selectedAnswer}</span></p>
                  {!item.correct && <p className="mt-1 text-sm text-emerald-200">Correct answer: {item.correctAnswer}</p>}
                  <p className="mt-2 text-sm leading-6 text-white/55">{item.explanation}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
      {error && <p role="alert" className="mt-5 rounded-lg border border-rose-400/30 bg-rose-950/30 p-3 text-sm text-rose-200">{error}</p>}
    </main>
  );
}
