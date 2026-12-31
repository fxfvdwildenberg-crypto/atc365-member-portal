import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { startExam, submitExam } from "@/lib/exam.functions";
import { startIvaoConnection } from "@/lib/ivao.functions";
import { startVatsimConnection } from "@/lib/vatsim.functions";

type ExamReviewItem = { questionId: string; subject: string; prompt: string; selectedAnswer: string; correctAnswer: string; correct: boolean; explanation: string };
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
  const connectIvao = useServerFn(startIvaoConnection);
  const connectVatsim = useServerFn(startVatsimConnection);
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [atcId, setAtcId] = useState("ATC365 MEMBER");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captureNotice, setCaptureNotice] = useState(false);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(20 * 60);
  const [result, setResult] = useState<{ correct: number; total: number; score: number; passed: boolean; roleAssigned: boolean; review: ExamReviewItem[] } | null>(null);
  const [exemptionMessage, setExemptionMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadMemberId() {
      const { data } = await supabase.auth.getUser();
      if (!data.user || !active) return;
      const { data: profile } = await supabase
        .from("profiles")
        .select("atc_id")
        .eq("id", data.user.id)
        .maybeSingle();
      if (active && profile?.atc_id) setAtcId(profile.atc_id);
    }
    void loadMemberId();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!attemptId) return;

    const hideWhileInactive = () => {
      document.documentElement.classList.add("exam-window-inactive");
    };
    const showWhenActive = () => {
      document.documentElement.classList.remove("exam-window-inactive");
    };
    const handleVisibilityChange = () => {
      if (document.hidden) hideWhileInactive();
      else showWhenActive();
    };
    const blockContextMenu = (event: Event) => event.preventDefault();
    const blockCopy = (event: Event) => event.preventDefault();
    const blockSelection = (event: Event) => event.preventDefault();
    const blockShortcuts = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const command = event.ctrlKey || event.metaKey;
      const blockedCommand = command && ["c", "x", "u", "s", "p"].includes(key);
      const blockedDevTools = (command && event.shiftKey && ["i", "j", "c"].includes(key)) || key === "f12";
      if (blockedCommand || blockedDevTools) event.preventDefault();
      if (key === "f10") {
        event.preventDefault();
        hideWhileInactive();
      }
      if (key === "printscreen") {
        event.preventDefault();
        setCaptureNotice(true);
      }
    };

    window.addEventListener("blur", hideWhileInactive);
    window.addEventListener("focus", showWhenActive);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    document.addEventListener("contextmenu", blockContextMenu);
    document.addEventListener("copy", blockCopy);
    document.addEventListener("cut", blockCopy);
    document.addEventListener("selectstart", blockSelection);
    document.addEventListener("keydown", blockShortcuts);
    return () => {
      window.removeEventListener("blur", hideWhileInactive);
      window.removeEventListener("focus", showWhenActive);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      document.documentElement.classList.remove("exam-window-inactive");
      document.removeEventListener("contextmenu", blockContextMenu);
      document.removeEventListener("copy", blockCopy);
      document.removeEventListener("cut", blockCopy);
      document.removeEventListener("selectstart", blockSelection);
      document.removeEventListener("keydown", blockShortcuts);
    };
  }, [attemptId]);

  async function beginIvaoLink() {
    setBusy(true); setError(null);
    try { const result = await connectIvao({ data: {} }); window.location.assign(result.url); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not connect your IVAO account."); setBusy(false); }
  }

  async function beginVatsimLink() {
    setBusy(true); setError(null);
    try { const result = await connectVatsim({ data: {} }); window.location.assign(result.url); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not connect your VATSIM account."); setBusy(false); }
  }

  async function beginExam() {
    setBusy(true); setError(null); setResult(null); setExemptionMessage(null); setAnswers({}); setCurrentQuestion(0); setCaptureNotice(false);
    try {
      const exam = await start({ data: {} });
      if ("exempt" in exam && exam.exempt) {
        setExemptionMessage(exam.reason);
        return;
      }
      setQuestions(exam.questions as ExamQuestion[]);
      setAttemptId(exam.attemptId);
      setExpiresAt(exam.expiresAt);
      setRemaining(20 * 60);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the exam.");
    } finally { setBusy(false); }
  }

  async function finishExam() {
    if (!attemptId || Object.keys(answers).length !== 30 || remaining <= 0) return;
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
      setExpiresAt(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit the exam.");
    } finally { setBusy(false); }
  }

  useEffect(() => {
    if (!attemptId || !expiresAt) return;
    const update = () => setRemaining(Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [attemptId, expiresAt]);

  const question = questions[currentQuestion];
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <main className="portal-main exam-main">
      <div className={attemptId ? "exam-protected" : ""}>
        <div className="mb-8">
          <Link to="/home" className="text-sm text-muted-foreground hover:text-primary">← Back to dashboard</Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Pilot Exam</h1>
        </div>

        {!attemptId && !result && !exemptionMessage && (
          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-semibold">Ready to begin?</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              You will receive 30 randomly selected questions: three from each of the 10 ATPL subjects. Your questions may differ from another candidate’s exam.
              You have 20 minutes and need at least 80% (24/30) to pass.
            </p>
            <Button className="mt-6" onClick={beginExam} disabled={busy}>{busy ? "Preparing exam…" : "Start exam"}</Button>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={beginIvaoLink} disabled={busy} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50">
                Continue with IVAO →
              </button>
              <button type="button" onClick={beginVatsimLink} disabled={busy} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50">
                Continue with VATSIM →
              </button>
            </div>
          </section>
        )}

        {exemptionMessage && (
          <section className="rounded-2xl border border-emerald-500/30 bg-card p-6">
            <h2 className="text-xl font-semibold text-foreground">Pilot Exam exemption approved</h2>
            <p className="mt-2 text-sm text-muted-foreground">{exemptionMessage} You do not need to take the ATC365 Pilot Exam.</p>
            <Link to="/atc-exam" className="mt-5 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Continue to the ATC Exam →</Link>
          </section>
        )}

        {attemptId && question && (
          <section className="space-y-5">
            <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-sm">
              <span className="text-muted-foreground">Answered</span>
              <strong>{Object.keys(answers).length} / 30</strong>
              <strong className={remaining < 300 ? "font-mono text-amber-600" : "font-mono"}>{mm}:{ss}</strong>
            </div>
            <article className="exam-question-card relative overflow-hidden rounded-2xl border border-border bg-card p-5">
              <div className="exam-watermark" aria-hidden="true">{atcId} · ATC365</div>
              <div className="relative z-10">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-primary">{question.subject}</span>
                  <span className="text-xs text-muted-foreground">Question {question.number} of 30</span>
                </div>
                <h2 className="text-lg font-semibold">{question.prompt}</h2>
                <div className="mt-4 grid gap-2">
                  {question.options.map((option, index) => (
                    <button
                      type="button"
                      key={index}
                      onClick={() => setAnswers((current) => ({ ...current, [question.id]: index }))}
                      className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition-colors ${answers[question.id] === index ? "border-primary bg-primary/10 text-foreground" : "border-border bg-background hover:bg-accent"}`}
                    >
                      <span className="mr-3 font-semibold text-primary">{String.fromCharCode(65 + index)}.</span>{option}
                    </button>
                  ))}
                </div>
              </div>
            </article>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button variant="outline" onClick={() => setCurrentQuestion((index) => Math.max(0, index - 1))} disabled={currentQuestion === 0 || busy}>
                Previous
              </Button>
              {currentQuestion < questions.length - 1 ? (
                <Button onClick={() => setCurrentQuestion((index) => Math.min(questions.length - 1, index + 1))} disabled={busy}>
                  Next question
                </Button>
              ) : (
                <Button onClick={finishExam} disabled={busy || Object.keys(answers).length !== 30}>
                  {busy ? "Submitting…" : "Submit exam"}
                </Button>
              )}
            </div>
            <p className="text-center text-xs text-muted-foreground">
              {currentQuestion + 1} of 30 · {Object.keys(answers).length !== 10 ? "Answer every question before submitting." : "All questions answered."}
            </p>
            {remaining <= 0 && <p role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800">Time has expired. This attempt can no longer be submitted.</p>}
            {captureNotice && (
              <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800">
                Please do not capture or share exam questions. Screenshot blocking is not fully possible in a web browser.
                <button type="button" className="ml-2 underline" onClick={() => setCaptureNotice(false)}>Dismiss</button>
              </p>
            )}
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
            <p className="mt-4 text-sm text-muted-foreground">Pass mark: 80% (at least 24/30)</p>
            {result.passed && (
              <p className={`mt-3 text-sm ${result.roleAssigned ? "text-emerald-500" : "text-amber-500"}`}>
                {result.roleAssigned
                  ? "Your ATPL Discord role has been assigned."
                  : "Your exam is recorded as passed, but the Discord role could not be assigned. Please contact an administrator."}
              </p>
            )}
            <Button className="mt-6" onClick={beginExam} disabled={busy}>Try another exam</Button>
            <div className="mt-8 text-left">
              <h3 className="text-lg font-semibold">Automatic exam review</h3>
              <p className="mt-1 text-sm text-muted-foreground">Check your answer against the correct answer and read the explanation.</p>
              <div className="mt-4 space-y-3">
                {result.review.map((item, index) => (
                  <article key={item.questionId} className={item.correct ? "rounded-xl border border-emerald-500/30 bg-emerald-50 p-4" : "rounded-xl border border-rose-500/30 bg-rose-50 p-4"}>
                    <div className="flex justify-between gap-3"><span className="text-xs font-semibold uppercase text-muted-foreground">{index + 1}. {item.subject}</span><span className={item.correct ? "text-xs font-semibold text-emerald-700" : "text-xs font-semibold text-rose-700"}>{item.correct ? "Correct" : "Incorrect"}</span></div>
                    <h4 className="mt-2 font-medium">{item.prompt}</h4>
                    <p className="mt-2 text-sm text-muted-foreground">Your answer: <span className="text-foreground">{item.selectedAnswer}</span></p>
                    {!item.correct && <p className="mt-1 text-sm font-medium text-emerald-700">Correct answer: {item.correctAnswer}</p>}
                    <p className="mt-2 text-sm text-muted-foreground">{item.explanation}</p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {error && <p role="alert" className="mt-5 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      </div>
    </main>
  );
}
