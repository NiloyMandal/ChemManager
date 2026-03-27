"use client";

import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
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
type Option = { id: number; option_text: string };
type Question = { id: number; text: string; options: Option[] };
type Assignment = AssignmentSummary & {
  questions: Question[];
  has_attempted?: boolean;
  previous_score?: number;
  previous_max_score?: number;
  previous_percentage?: number;
};
type AttemptResult = { correct: boolean; score: number };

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
  token,
  onDone,
}: {
  assignment: Assignment;
  token: string;
  onDone: (score: number, total: number) => void;
}) {
  const [qIndex, setQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [totalScore, setTotalScore] = useState(0);
  const answered = useRef(0);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const collectedAnswers = useRef<
    { question_id: number; selected_option_id: number }[]
  >([]);

  const question = assignment.questions[qIndex];
  const isLast = qIndex === assignment.questions.length - 1;

  const handleSubmit = async () => {
    if (selectedOption === null) return;
    setSubmitting(true);
    try {
      const res = await fetch("/backend/api/assignments/attempt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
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

  const handleNext = async () => {
    if (isLast) {
      // Submit the full attempt to persist to DB
      try {
        const submitRes = await fetch("/backend/api/assignments/submit", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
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
        <div
          className={`flex items-center gap-3 p-4 rounded-2xl ${result.correct ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"}`}>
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
  const { data: session, status } = useSession();
  const token = session?.user?.token ?? "";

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

  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token],
  );

  // Fetch performance summary
  const fetchPerformance = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch("/backend/api/assignments/performance", {
        headers,
      });
      if (res.ok) setPerformance(await res.json());
    } catch {}
  }, [token, headers]);

  // Fetch assignments by level
  const fetchAssignments = useCallback(
    async (level: number) => {
      if (!token) return;
      setLoading(true);
      try {
        const res = await fetch(`/backend/api/assignments/level/${level}`, {
          headers,
        });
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
    [token, headers],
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
      const res = await fetch(`/backend/api/assignments/${id}`, { headers });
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
          token={token}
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
