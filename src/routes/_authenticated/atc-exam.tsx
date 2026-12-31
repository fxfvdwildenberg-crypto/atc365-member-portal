import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { startAtcExam, submitAtcExam } from "@/lib/atc-exam.functions";
import { startIvaoConnection } from "@/lib/ivao.functions";
import { startVatsimConnection } from "@/lib/vatsim.functions";

type Question = { id: string; subject: string; prompt: string; options: string[]; number: number };
type ReviewItem = { questionId: string; subject: string; prompt: string; selectedAnswer: string; correctAnswer: string; correct: boolean; explanation: string };
type Result = { correct: number; total: number; score: number; passed: boolean; rankRoleAssigned: boolean; review: ReviewItem[]; attemptsRemainingToday: number };

export const Route = createFileRoute("/_authenticated/atc-exam")({
  head: () => ({ meta: [{ title: "ATC Exam — ATC365" }, { name: "description", content: "ATC365 air traffic controller knowledge exam." }] }),
  component: AtcExamPage,
});

function AtcExamPage() {
  const start = useServerFn(startAtcExam);
  const submit = useServerFn(submitAtcExam);
  const connectIvao = useServerFn(startIvaoConnection);
  const connectVatsim = useServerFn(startVatsimConnection);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(20 * 60);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [current, setCurrent] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [exemptionMessage, setExemptionMessage] = useState<string | null>(null);
  const [atcId, setAtcId] = useState("ATC365 MEMBER");
  const [captureNotice, setCaptureNotice] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadMemberId() {
      const { data } = await supabase.auth.getUser();
      if (!data.user || !active) return;
      const { data: profile } = await supabase.from("profiles").select("atc_id").eq("id", data.user.id).maybeSingle();
      if (active && profile?.atc_id) setAtcId(profile.atc_id);
    }
    void loadMemberId();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!attemptId) return;
    const hideWhileInactive = () => document.documentElement.classList.add("exam-window-inactive");
    const showWhenActive = () => document.documentElement.classList.remove("exam-window-inactive");
    const handleVisibilityChange = () => { if (document.hidden) hideWhileInactive(); else showWhenActive(); };
    const blockContextMenu = (event: Event) => event.preventDefault();
    const blockCopy = (event: Event) => event.preventDefault();
    const blockSelection = (event: Event) => event.preventDefault();
    const blockShortcuts = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const command = event.ctrlKey || event.metaKey;
      const blockedCommand = command && ["c", "x", "u", "s", "p"].includes(key);
      const blockedDevTools = (command && event.shiftKey && ["i", "j", "c"].includes(key)) || key === "f12";
      if (blockedCommand || blockedDevTools) event.preventDefault();
      if (key === "f10") { event.preventDefault(); hideWhileInactive(); }
      if (key === "printscreen") { event.preventDefault(); setCaptureNotice(true); }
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

  useEffect(() => {
    if (!attemptId || !expiresAt) return;
    const update = () => setRemaining(Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [attemptId, expiresAt]);

  async function beginIvaoLink() {
    setBusy(true); setError("");
    try { const result = await connectIvao({ data: {} }); window.location.assign(result.url); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not connect your IVAO account."); setBusy(false); }
  }

  async function beginVatsimLink() {
    setBusy(true); setError("");
    try { const result = await connectVatsim({ data: {} }); window.location.assign(result.url); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not connect your VATSIM account."); setBusy(false); }
  }

  async function begin() {
    setBusy(true); setError(""); setResult(null); setExemptionMessage(null); setAnswers({}); setCurrent(0);
    try {
      const exam = await start({ data: {} });
      if ("exempt" in exam && exam.exempt) {
        setExemptionMessage(exam.reason);
        return;
      }
      setQuestions(exam.questions as Question[]);
      setAttemptId(exam.attemptId);
      setExpiresAt(exam.expiresAt);
      setRemaining(20 * 60);
      setCaptureNotice(false);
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
    <main className="portal-main exam-main">
      <div className={attemptId ? "exam-protected" : ""}>
      <div className="mb-7">
        <Link to="/home" className="text-sm text-muted-foreground hover:text-foreground">← Back to dashboard</Link>
        <p className="portal-eyebrow mt-4">Controller certification</p>
        <h1 className="mt-2 text-3xl font-semibold text-foreground">ATC Exam</h1>
        <p className="mt-2 text-sm text-muted-foreground">A more advanced assessment covering phraseology, separation, airspace, clearances, emergencies, weather and traffic management.</p>
      </div>

      {!attemptId && !result && !exemptionMessage && (
        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="text-xl font-semibold text-foreground">Before you begin</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-muted p-4"><strong className="block text-2xl text-foreground">30</strong><span className="text-sm text-muted-foreground">Questions</span></div>
            <div className="rounded-xl bg-muted p-4"><strong className="block text-2xl text-foreground">20:00</strong><span className="text-sm text-muted-foreground">Time limit</span></div>
            <div className="rounded-xl bg-muted p-4"><strong className="block text-2xl text-foreground">80%</strong><span className="text-sm text-muted-foreground">Pass mark</span></div>
          </div>
          <ul className="mt-5 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            <li>Questions are randomly selected from seven ATC subject areas.</li>
            <li>Answer every question before submitting.</li>
            <li>Your answers are automatically marked after submission.</li>
            <li>You will receive a full review showing correct answers and explanations.</li>
            <li>You can start up to 3 ATC exam attempts per day (Netherlands time).</li>
            <li>Copy shortcuts and context menus are restricted while the exam is active. Leaving the exam window triggers a privacy screen.</li>
          </ul>
          <Button className="mt-6" onClick={begin} disabled={busy}>{busy ? "Preparing ATC exam…" : "Start ATC exam"}</Button>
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
          <h2 className="text-xl font-semibold text-foreground">ATC Exam exemption approved</h2>
          <p className="mt-2 text-sm text-muted-foreground">{exemptionMessage} You do not need to take the ATC365 ATC Exam.</p>
          <Link to="/home" className="mt-5 inline-flex text-sm font-semibold text-primary underline underline-offset-4">Return to dashboard →</Link>
        </section>
      )}

      {attemptId && question && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3">
            <span className="text-sm text-muted-foreground">Answered <strong className="ml-1 text-foreground">{Object.keys(answers).length}/30</strong></span>
            <span className={remaining < 300 ? "font-mono text-lg font-bold text-amber-700" : "font-mono text-lg font-bold text-foreground"}>Time remaining {mm}:{ss}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full bg-primary" style={{ width: `${Object.keys(answers).length / 30 * 100}%` }} /></div>
          <article className="exam-question-card relative overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6">
            <div className="exam-watermark" aria-hidden="true">{atcId} · ATC365</div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary">{question.subject}</span>
              <span className="text-xs text-muted-foreground">Question {question.number} of 30</span>
            </div>
            <h2 className="text-lg font-semibold leading-7 text-foreground">{question.prompt}</h2>
            <div className="mt-5 grid gap-2">
              {question.options.map((option, index) => (
                <button key={index} type="button" onClick={() => setAnswers((previous) => ({ ...previous, [question.id]: index }))}
                  className={answers[question.id] === index ? "w-full rounded-xl border border-primary bg-primary/10 px-4 py-3 text-left text-sm text-foreground" : "w-full rounded-xl border border-white/10 bg-background px-4 py-3 text-left text-sm text-foreground hover:bg-accent"}>
                  <span className="mr-3 font-semibold text-primary">{String.fromCharCode(65 + index)}.</span>{option}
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
              className={index === current ? "h-8 w-8 rounded-md bg-primary text-xs font-bold text-primary-foreground" : answers[item.id] !== undefined ? "h-8 w-8 rounded-md bg-primary/20 text-xs text-sky-100" : "h-8 w-8 rounded-md bg-muted text-xs text-muted-foreground"}>{index + 1}</button>)}
          </div>
          {remaining <= 0 && <p role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800">Time has expired. This attempt can no longer be submitted.</p>}
          {captureNotice && <p role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800">Please do not capture or share exam questions. Screenshot blocking is not fully possible in a web browser. <button type="button" className="ml-2 underline" onClick={() => setCaptureNotice(false)}>Dismiss</button></p>}
        </section>
      )}

      {result && (
        <section className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">ATC exam result</p>
            <h2 className="mt-3 text-2xl font-semibold text-foreground">{result.passed ? "ATC Exam Passed" : "Not passed — keep practising"}</h2>
            <p className="mt-4 text-5xl font-bold tabular-nums text-foreground">{result.score}%</p>
            <p className="mt-2 text-sm text-muted-foreground">{result.correct} of {result.total} correct · Pass mark 80%</p>
            <p className="mt-2 text-sm text-muted-foreground">{result.attemptsRemainingToday} ATC exam attempt{result.attemptsRemainingToday === 1 ? "" : "s"} remaining today.</p>
            {result.passed && <p className="mt-2 text-sm text-muted-foreground">{result.rankRoleAssigned ? "Your ATC rank is active and the matching Discord rank role is in place." : "Your S1 rank was saved on ATC365, but Discord could not assign the S1 role. Please contact staff to check your linked Discord account."}</p>}
            <Button className="mt-5" onClick={begin} disabled={busy || result.attemptsRemainingToday <= 0}>{result.attemptsRemainingToday <= 0 ? "Daily limit reached" : "Retake ATC exam"}</Button>
          </div>
          <div>
            <h2 className="mb-3 text-xl font-semibold text-foreground">Automatic exam review</h2>
            <p className="mb-4 text-sm text-muted-foreground">Review every question, your answer, the correct answer and the explanation.</p>
            <div className="space-y-3">
              {result.review.map((item, index) => (
                <article key={item.questionId} className={item.correct ? "rounded-xl border border-emerald-500/30 bg-emerald-50 p-4" : "rounded-xl border border-rose-500/30 bg-rose-50 p-4"}>
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{index + 1}. {item.subject}</span><span className={item.correct ? "text-xs font-semibold text-emerald-700" : "text-xs font-semibold text-rose-700"}>{item.correct ? "Correct" : "Incorrect"}</span></div>
                  <h3 className="mt-2 font-medium text-foreground">{item.prompt}</h3>
                  <p className="mt-3 text-sm text-muted-foreground">Your answer: <span className="text-foreground">{item.selectedAnswer}</span></p>
                  {!item.correct && <p className="mt-1 text-sm text-emerald-700">Correct answer: {item.correctAnswer}</p>}
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.explanation}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
      {error && <p role="alert" className="mt-5 rounded-lg border border-rose-500/30 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      </div>
    </main>
  );
}
