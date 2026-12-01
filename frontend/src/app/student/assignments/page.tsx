"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { useSession } from "next-auth/react";
import {
  BookOpen,
  ChevronRight,
  CheckCircle2,
  XCircle,
  Loader2,
  TrendingUp,
  Trophy,
  ArrowLeft,
  AlertCircle,
  Sparkles,
} from "lucide-react";

// ─── Types ──────────────────────────────────────────────────────────────────
type AssignmentSummary = {
  id: number;
  title: string;
  level: number;
  deadline: string | null;
  allow_multiple_attempts?: boolean;
  attempted?: boolean;
};
type Option = { id: number; option_text: string; is_correct?: boolean };
type Question = { id: number; text: string; marks?: number; options: Option[] };
type Assignment = AssignmentSummary & {
  questions: Question[];
  has_attempted?: boolean;
  previous_score?: number;
  previous_max_score?: number;
  previous_percentage?: number;
  isPractice?: boolean;
};
type AttemptResult = { correct: boolean; score: number };
type MistakeExplanation = {
  why_selected_is_wrong: string;
  explanation: string;
  concept_to_review: string;
  hint: string;
};

const LEVELS = [1, 2, 3, 4, 5];
const LEVEL_LABELS: Record<number, string> = {
  1: "Beginner",
  2: "Elementary",
  3: "Intermediate",
  4: "Advanced",
  5: "Expert",
};
const LEVEL_COLORS: Record<number, string> = {
  1: "text-emerald-600 bg-emerald-100",
  2: "text-blue-600 bg-blue-100",
  3: "text-amber-600 bg-amber-100",
  4: "text-orange-600 bg-orange-100",
  5: "text-red-600 bg-red-100",
};

// ─── Quiz Engine ─────────────────────────────────────────────────────────────
function QuizView({
  assignment,
  onDone,
}: {
  assignment: Assignment;
  onDone: (score: number, total: number) => void;
}) {
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [totalScore, setTotalScore] = useState(0);
  const answered = useRef(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [mistakeAi, setMistakeAi] = useState<MistakeExplanation | null>(null);
  const [mistakeLoading, setMistakeLoading] = useState(false);
  const [mistakeError, setMistakeError] = useState<string | null>(null);
  const collectedAnswers = useRef<
    { question_id: number; selected_option_id: number }[]
  >([]);

  const question = assignment.questions[qIndex];
  const isLast = qIndex === assignment.questions.length - 1;

  const handleSubmit = async () => {
    if (selectedOption === null) return;
    setMistakeAi(null);
    setMistakeError(null);
    if (assignment.isPractice) {
      const chosen = question.options.find((o) => o.id === selectedOption);
      const isCorrect = Boolean(chosen?.is_correct);
      const pts = isCorrect ? (question.marks ?? 1) : 0;
      setResult({ correct: isCorrect, score: pts });
      answered.current += 1;
      setTotalScore((s) => s + pts);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/backend/assignments/attempt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question_id: question.id,
          selected_option_id: selectedOption,
        }),
      });

      if (!res.ok) {
        console.error("Failed to submit attempt:", res.status);
        return;
      }

      const data: AttemptResult = await res.json();
      setResult(data);
      answered.current += 1;
      collectedAnswers.current.push({
        question_id: question.id,
        selected_option_id: selectedOption,
      });
      setTotalScore((s) => s + data.score);
    } catch (error) {
      console.error("Error submitting attempt:", error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExplainMistake = async () => {
    if (selectedOption === null) return;
    setMistakeLoading(true);
    setMistakeError(null);
    try {
      const chosen = question.options.find((o) => o.id === selectedOption);
      const correctOpt = question.options.find((o) => o.is_correct);
      const bodyPayload = assignment.isPractice
        ? {
            question_text: question.text,
            selected_option_text: chosen?.option_text || "",
            correct_option_text: correctOpt?.option_text || "",
            options: question.options.map((o) => o.option_text),
          }
        : {
            question_id: question.id,
            selected_option_id: selectedOption,
          };

      const res = await fetch("/api/backend/assignments/ai-explain-mistake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? "Failed to explain mistake");
      }
      setMistakeAi(data);
    } catch (err) {
      setMistakeError(
        err instanceof Error ? err.message : "Failed to explain mistake",
      );
    } finally {
      setMistakeLoading(false);
    }
  };

  const handleNext = async () => {
    if (isLast) {
      if (assignment.isPractice) {
        const maxPts = assignment.questions.reduce(
          (sum, q) => sum + (q.marks ?? 1),
          0,
        );
        onDone(totalScore, maxPts || answered.current);
        return;
      }
      // Submit the full attempt to persist to DB
      try {
        const submitRes = await fetch("/api/backend/assignments/submit", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            assignment_id: assignment.id,
            answers: collectedAnswers.current,
          }),
        });
        if (!submitRes.ok) {
          const errData = await submitRes.json().catch(() => ({}));
          setSubmitError(errData.message ?? "Failed to save your attempt. Please try again.");
          return;
        }
        const submitData = await submitRes.json();
        onDone(submitData.score ?? totalScore, submitData.max_score ?? answered.current);
        return;
      } catch {
        setSubmitError("Network error — your attempt could not be saved.");
        return;
      }
    } else {
      setQIndex((i) => i + 1);
      setSelectedOption(null);
      setResult(null);
      setMistakeAi(null);
      setMistakeError(null);
    }
  };

  // Edge case: assignment has no questions
  if (assignment.questions.length === 0) {
    return (
      <div className="text-center py-16 text-slate-400">
        <AlertCircle className="w-10 h-10 mx-auto mb-3 opacity-40" />
        <p className="font-medium text-slate-600">
          No questions in this assignment yet.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      {/* Progress */}
      <div className="flex items-center justify-between text-sm text-slate-500 mb-2">
        <span>
          Question {qIndex + 1} of {assignment.questions.length}
        </span>
        <span className="font-bold text-indigo-600">Score: {totalScore}</span>
      </div>
      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-indigo-500 rounded-full transition-all duration-500"
          style={{ width: `${(qIndex / assignment.questions.length) * 100}%` }}
        />
      </div>

      {/* Question */}
      <div className="bg-white rounded-2xl border shadow-sm p-6">
        <p className="font-bold text-slate-800 text-lg leading-snug mb-5">
          {question.text}
        </p>
        <div className="space-y-3">
          {question.options.map((opt) => {
            let style =
              "border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50 text-slate-700";
            if (selectedOption === opt.id && !result)
              style =
                "border-2 border-indigo-600 bg-indigo-50 text-indigo-800 font-bold";
            if (result) {
              // after submission, show correct/wrong visually
              style =
                "border border-slate-100 text-slate-400 cursor-not-allowed";
            }
            return (
              <button
                key={opt.id}
                disabled={!!result}
                onClick={() => setSelectedOption(opt.id)}
                className={`w-full text-left px-4 py-3 rounded-xl text-sm transition-all ${style}`}>
                {opt.option_text}
              </button>
            );
          })}
        </div>
      </div>

      {/* Submit error */}
      {submitError && (
        <div className="flex items-center gap-3 p-4 rounded-2xl bg-red-50 border border-red-200">
          <XCircle className="w-5 h-5 text-red-600 shrink-0" />
          <p className="font-bold text-red-700">{submitError}</p>
        </div>
      )}

      {/* Feedback */}
      {result && (
        <div className="space-y-3">
          <div
            className={`flex items-center justify-between gap-3 flex-wrap p-4 rounded-2xl ${result.correct ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"}`}>
            <div className="flex items-center gap-3">
              {result.correct ? (
                <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-red-600 shrink-0" />
              )}
              <p
                className={`font-bold ${result.correct ? "text-green-700" : "text-red-700"}`}>
                {result.correct ? `Correct! +${result.score} marks` : "Incorrect. Keep going!"}
              </p>
            </div>
            {!result.correct && (
              <button
                type="button"
                onClick={handleExplainMistake}
                disabled={mistakeLoading}
                className="px-3 py-1.5 bg-violet-600 text-white rounded-lg text-xs font-bold hover:bg-violet-700 disabled:opacity-60 flex items-center gap-1.5">
                {mistakeLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {mistakeLoading ? "Explaining..." : "Explain My Mistake (AI)"}
              </button>
            )}
          </div>
          {mistakeError && (
            <p className="text-xs text-red-600 px-1">{mistakeError}</p>
          )}
          {mistakeAi && (
            <div className="bg-violet-50 border border-violet-200 rounded-2xl p-4 space-y-2 text-sm text-violet-950">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold uppercase tracking-wide text-violet-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Socratic AI Tutor
                </span>
                {mistakeAi.concept_to_review && (
                  <span className="px-2 py-0.5 rounded-full bg-white border border-violet-200 text-xs font-semibold text-violet-800">
                    Review: {mistakeAi.concept_to_review}
                  </span>
                )}
              </div>
              {mistakeAi.why_selected_is_wrong && (
                <p className="text-xs text-red-800 bg-white/80 rounded-lg p-2.5 border border-violet-100">
                  <span className="font-semibold">Why your option is wrong:</span>{" "}
                  {mistakeAi.why_selected_is_wrong}
                </p>
              )}
              <p className="text-xs leading-relaxed">{mistakeAi.explanation}</p>
              {mistakeAi.hint && (
                <p className="text-xs text-violet-800 font-medium">
                  Tip: {mistakeAi.hint}
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-3">
        {!result ? (
          <button
            disabled={selectedOption === null || submitting}
            onClick={handleSubmit}
            className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2">
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Submit Answer
          </button>
        ) : (
          <button
            onClick={handleNext}
            className="px-6 py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 flex items-center gap-2">
            {isLast ? "Finish Quiz" : "Next Question"}
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function AssignmentsPage() {
  const { status } = useSession();

  const [selectedLevel, setSelectedLevel] = useState(1);
  const [assignments, setAssignments] = useState<AssignmentSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(
    null,
  );
  const [quizLoading, setQuizLoading] = useState(false);
  const [performance, setPerformance] = useState<{
    total_attempts: number;
    total_score: number;
  } | null>(null);
  const [quizDone, setQuizDone] = useState<{
    score: number;
    total: number;
  } | null>(null);
  const [practiceTopic, setPracticeTopic] = useState("");
  const [practiceDifficulty, setPracticeDifficulty] = useState(2);
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceError, setPracticeError] = useState<string | null>(null);

  const startAdaptivePractice = async (e: React.FormEvent) => {
    e.preventDefault();
    setPracticeLoading(true);
    setPracticeError(null);
    try {
      const res = await fetch("/api/backend/assignments/ai-practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: practiceTopic.trim(),
          difficulty: practiceDifficulty,
          num_questions: 3,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? "Failed to generate practice quiz");
      }
      const rawQuestions = Array.isArray(data.questions) ? data.questions : [];
      const mappedQuestions: Question[] = rawQuestions.map(
        (q: { text: string; marks?: number; options?: Array<{ option_text: string; is_correct?: boolean }> }, qIdx: number) => ({
          id: qIdx + 1,
          text: q.text,
          marks: q.marks ?? 1,
          options: (q.options || []).map((opt, oIdx) => ({
            id: (qIdx + 1) * 100 + oIdx + 1,
            option_text: opt.option_text,
            is_correct: Boolean(opt.is_correct),
          })),
        }),
      );
      setQuizDone(null);
      setActiveAssignment({
        id: -1,
        title: `AI Practice: ${data.topic || "Chemistry"}`,
        level: Number(data.difficulty || practiceDifficulty),
        deadline: null,
        questions: mappedQuestions,
        isPractice: true,
      });
    } catch (err) {
      setPracticeError(
        err instanceof Error ? err.message : "Failed to generate practice quiz",
      );
    } finally {
      setPracticeLoading(false);
    }
  };

  // Fetch performance summary
  const fetchPerformance = useCallback(async () => {
    if (status !== "authenticated") return;
    try {
      const res = await fetch("/api/backend/assignments/performance");
      if (res.ok) setPerformance(await res.json());
    } catch {}
  }, [status]);

  // Fetch assignments by level
  const fetchAssignments = useCallback(
    async (level: number) => {
      if (status !== "authenticated") return;
      setLoading(true);
      try {
        const res = await fetch(`/api/backend/assignments/level/${level}`);
        if (res.ok) {
          const data = await res.json();
          setAssignments(
            Array.isArray(data)
              ? data
              : Array.isArray(data?.assignments)
                ? data.assignments
                : [],
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [status],
  );

  useEffect(() => {
    if (status === "authenticated") {
      fetchPerformance();
      fetchAssignments(selectedLevel);
    }
  }, [status, selectedLevel, fetchPerformance, fetchAssignments]);

  const openAssignment = async (id: number) => {
    // Already attempted and re-attempts not allowed — don't open quiz
    const summary = assignments.find((a) => a.id === id);
    if (summary?.attempted && !summary?.allow_multiple_attempts) return;

    setQuizLoading(true);
    setQuizDone(null);
    try {
      const res = await fetch(`/api/backend/assignments/${id}`);
      if (res.ok) {
        const data: Assignment = await res.json();
        if (data.has_attempted && !data.allow_multiple_attempts) return;
        setActiveAssignment(data);
      }
    } finally {
      setQuizLoading(false);
    }
  };

  const handleQuizDone = (score: number, total: number) => {
    setActiveAssignment(null);
    setQuizDone({ score, total });
    fetchPerformance();
    fetchAssignments(selectedLevel);
  };

  // ── Quiz Result Screen ───────────────────────────────────────────────────
  if (quizDone) {
    const pct =
      quizDone.total > 0
        ? Math.round((quizDone.score / quizDone.total) * 100)
        : 0;
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border shadow-xl p-10 max-w-md w-full text-center">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center mx-auto mb-6">
            <Trophy className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-3xl font-extrabold text-slate-800 mb-2">
            Quiz Complete!
          </h2>
          <p className="text-slate-500 mb-6">Here&apos;s how you did:</p>
          <div className="text-6xl font-extrabold text-indigo-600 mb-1">
            {pct}%
          </div>
          <p className="text-slate-500 text-sm mb-8">
            {quizDone.score} / {quizDone.total} marks
          </p>
          <button
            onClick={() => setQuizDone(null)}
            className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700">
            Back to Assignments
          </button>
        </div>
      </div>
    );
  }

  // ── Active Quiz ──────────────────────────────────────────────────────────
  if (activeAssignment) {
    return (
      <div className="min-h-screen bg-slate-50 p-4 md:p-8">
        <button
          onClick={() => setActiveAssignment(null)}
          className="flex items-center gap-2 text-sm text-slate-500 hover:text-indigo-600 mb-6 transition">
          <ArrowLeft className="w-4 h-4" /> Back to list
        </button>
        <h1 className="text-2xl font-extrabold text-slate-800 mb-2">
          {activeAssignment.title}
        </h1>
        <p className="text-sm text-slate-400 mb-6">
          Level {activeAssignment.level} · {activeAssignment.questions.length}{" "}
          questions
        </p>
        <QuizView
          assignment={activeAssignment}
          onDone={handleQuizDone}
        />
      </div>
    );
  }

  // ── Assignment Browser ────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900">
              Assignments
            </h1>
            <p className="text-slate-500 mt-1">
              Practice by level and track your progress.
            </p>
          </div>
          {performance && (
            <div className="flex items-center gap-3 bg-indigo-50 border border-indigo-100 rounded-2xl px-5 py-3">
              <TrendingUp className="w-5 h-5 text-indigo-500 shrink-0" />
              <div>
                <p className="text-xs text-indigo-500 font-bold uppercase">
                  My Score
                </p>
                <p className="text-xl font-extrabold text-slate-800">
                  {performance.total_score} pts
                  <span className="text-xs text-slate-400 font-normal ml-1">
                    / {performance.total_attempts} attempts
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>

        {/* AI Adaptive Practice */}
        <form
          onSubmit={startAdaptivePractice}
          className="bg-white border border-violet-200 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-violet-700 font-bold text-sm">
            <Sparkles className="w-4 h-4" /> AI Adaptive Practice Quiz
          </div>
          <p className="text-xs text-slate-500">
            Generate an instant self-study quiz on any chemistry topic, or leave it blank to focus on your weakest area.
          </p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={practiceTopic}
              onChange={(e) => setPracticeTopic(e.target.value)}
              placeholder="Leave blank to auto-pick your weakest topic (or type e.g. Electrochemistry)..."
              className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
            />
            <select
              value={practiceDifficulty}
              onChange={(e) => setPracticeDifficulty(Number(e.target.value))}
              className="px-3 py-2 border border-slate-200 rounded-xl text-sm">
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  Level {l} — {LEVEL_LABELS[l]}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={practiceLoading}
              className="px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 disabled:opacity-60 flex items-center justify-center gap-1.5 shrink-0">
              {practiceLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {practiceLoading ? "Generating..." : "Generate Practice Quiz"}
            </button>
          </div>
          {practiceError && (
            <p className="text-xs text-red-600">{practiceError}</p>
          )}
        </form>

        {/* Level picker */}
        <div className="flex gap-2 flex-wrap">
          {LEVELS.map((l) => (
            <button
              key={l}
              onClick={() => setSelectedLevel(l)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                selectedLevel === l
                  ? "bg-indigo-600 text-white shadow-md"
                  : "bg-white border border-slate-200 text-slate-600 hover:border-indigo-300"
              }`}>
              Level {l} — {LEVEL_LABELS[l]}
            </button>
          ))}
        </div>

        {/* Assignment list */}
        {loading ? (
          <div className="flex items-center justify-center h-40 gap-3 text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin" />
            <span className="text-sm">Loading assignments…</span>
          </div>
        ) : assignments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-white rounded-2xl border">
            <BookOpen className="w-10 h-10 mb-3 opacity-40" />
            <p className="font-medium text-slate-700">
              No assignments for Level {selectedLevel}
            </p>
            <p className="text-sm mt-1">
              Check back later or try another level.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {assignments.map((a) => {
              const attempted = a.attempted ?? false;
              const disabled = attempted && !a.allow_multiple_attempts;
              return (
              <div
                key={a.id}
                className="bg-white rounded-2xl border shadow-sm p-5 flex items-center justify-between gap-4 hover:shadow-md transition">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shrink-0 text-white font-extrabold text-lg">
                    {a.level}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-slate-800 truncate">
                      {a.title}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-bold ${LEVEL_COLORS[a.level]}`}>
                        {LEVEL_LABELS[a.level]}
                      </span>
                      {attempted && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-green-100 text-green-700">
                          {a.allow_multiple_attempts ? "Completed — Retry Available" : "Completed"}
                        </span>
                      )}
                      {a.deadline && (
                        <span className="text-xs text-slate-400">
                          Due:{" "}
                          {new Date(a.deadline).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            timeZone: "Asia/Kolkata",
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                {!disabled && (
                  <button
                    onClick={() => openAssignment(a.id)}
                    disabled={quizLoading}
                    className="shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-50 bg-indigo-600 text-white hover:bg-indigo-700">
                    {quizLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                    {attempted ? "Retry" : "Start"}
                  </button>
                )}
              </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
