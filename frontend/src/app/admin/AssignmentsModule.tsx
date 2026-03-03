"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle, BookOpen, Loader2, PlusCircle } from "lucide-react";

type AssignmentSummary = {
  id: number;
  title: string;
  level: number;
  deadline: string | null;
};

type Option = { id: number; option_text: string };
type Question = { id: number; text: string; options: Option[] };
type AssignmentDetail = AssignmentSummary & { questions: Question[] };

const LEVELS = [1, 2, 3, 4, 5];

export function AssignmentsModule({ showToast }: { showToast: (m: string) => void }) {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [levelFilter, setLevelFilter] = useState(1);
  const [assignments, setAssignments] = useState<AssignmentSummary[]>([]);
  const [activeAssignment, setActiveAssignment] = useState<AssignmentDetail | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [createForm, setCreateForm] = useState({
    title: "",
    level: 1,
    deadline: "",
  });

  const [questionText, setQuestionText] = useState("");
  const [optionDraftByQuestion, setOptionDraftByQuestion] = useState<
    Record<number, { option_text: string; is_correct: boolean }>
  >({});

  const headers = useMemo(
    () => (token ? { Authorization: `Bearer ${token}` } : {}),
    [token],
  );

  const loadAssignments = useCallback(async (level: number) => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/backend/api/assignments/level/${level}`, { headers });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? `Failed (${res.status})`);
      }
      const data = await res.json();
      setAssignments(Array.isArray(data?.assignments) ? data.assignments : []);
    } catch (err) {
      setAssignments([]);
      setError(err instanceof Error ? err.message : "Failed to load assignments");
    } finally {
      setLoading(false);
    }
  }, [headers, token]);

  const openAssignment = useCallback(async (id: number) => {
    if (!token) return;
    setError(null);
    try {
      const res = await fetch(`/backend/api/assignments/${id}`, { headers });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? `Failed (${res.status})`);
      }
      setActiveAssignment(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load assignment details");
      setActiveAssignment(null);
    }
  }, [headers, token]);

  useEffect(() => {
    loadAssignments(levelFilter);
  }, [loadAssignments, levelFilter]);

  const createAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/backend/api/assignments/", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: createForm.title,
          level: createForm.level,
          deadline: createForm.deadline || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to create assignment");
      }
      showToast("✅ Assignment created");
      setCreateForm({ title: "", level: createForm.level, deadline: "" });
      await loadAssignments(levelFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create assignment");
      showToast("❌ Failed to create assignment");
    } finally {
      setSaving(false);
    }
  };

  const addQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !activeAssignment || !questionText.trim()) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/backend/api/assignments/${activeAssignment.id}/question`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ text: questionText.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to add question");
      }
      setQuestionText("");
      showToast("✅ Question added");
      await openAssignment(activeAssignment.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add question");
      showToast("❌ Failed to add question");
    } finally {
      setSaving(false);
    }
  };

  const addOption = async (questionId: number) => {
    if (!token || !activeAssignment) return;
    const draft = optionDraftByQuestion[questionId];
    if (!draft?.option_text.trim()) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/backend/api/assignments/question/${questionId}/option`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          option_text: draft.option_text.trim(),
          is_correct: draft.is_correct,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to add option");
      }

      setOptionDraftByQuestion((prev) => ({
        ...prev,
        [questionId]: { option_text: "", is_correct: false },
      }));
      showToast("✅ Option added");
      await openAssignment(activeAssignment.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add option");
      showToast("❌ Failed to add option");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Assignments</h2>
        <p className="text-sm text-slate-500">Create assignments and build MCQ questions/options.</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={createAssignment} className="bg-white border rounded-2xl p-5 space-y-4 shadow-sm">
          <h3 className="font-bold text-slate-800">Create Assignment</h3>
          <input
            required
            value={createForm.title}
            onChange={(e) => setCreateForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Assignment title"
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={createForm.level}
              onChange={(e) => setCreateForm((f) => ({ ...f, level: Number(e.target.value) }))}
              className="px-3 py-2 border rounded-lg text-sm">
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  Level {l}
                </option>
              ))}
            </select>
            <input
              type="datetime-local"
              value={createForm.deadline}
              onChange={(e) => setCreateForm((f) => ({ ...f, deadline: e.target.value }))}
              className="px-3 py-2 border rounded-lg text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-60">
            {saving ? "Saving..." : "Create"}
          </button>
        </form>

        <div className="bg-white border rounded-2xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3 gap-3">
            <h3 className="font-bold text-slate-800">Browse by level</h3>
            <div className="flex gap-2 flex-wrap">
              {LEVELS.map((l) => (
                <button
                  key={l}
                  onClick={() => setLevelFilter(l)}
                  className={`px-2.5 py-1 rounded text-xs font-bold ${
                    levelFilter === l
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}>
                  L{l}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-slate-400 flex items-center justify-center gap-2 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading...
            </div>
          ) : assignments.length === 0 ? (
            <div className="py-10 text-center text-slate-400 text-sm">No assignments at this level.</div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-auto">
              {assignments.map((a) => (
                <button
                  key={a.id}
                  onClick={() => openAssignment(a.id)}
                  className="w-full text-left p-3 border rounded-lg hover:bg-slate-50">
                  <p className="font-medium text-slate-800">{a.title}</p>
                  <p className="text-xs text-slate-400">ID #{a.id}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {activeAssignment && (
        <div className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
          <div>
            <h3 className="text-lg font-bold text-slate-800">{activeAssignment.title}</h3>
            <p className="text-xs text-slate-500">Level {activeAssignment.level} · {activeAssignment.questions.length} question(s)</p>
          </div>

          <form onSubmit={addQuestion} className="flex gap-2 flex-wrap">
            <input
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="Add question text"
              className="flex-1 min-w-[240px] px-3 py-2 border rounded-lg text-sm"
            />
            <button
              type="submit"
              disabled={!questionText.trim() || saving}
              className="px-3 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold disabled:opacity-60">
              Add Question
            </button>
          </form>

          {activeAssignment.questions.length === 0 ? (
            <div className="text-sm text-slate-400 py-4">No questions yet.</div>
          ) : (
            <div className="space-y-4">
              {activeAssignment.questions.map((q) => {
                const draft = optionDraftByQuestion[q.id] ?? {
                  option_text: "",
                  is_correct: false,
                };
                return (
                  <div key={q.id} className="border rounded-xl p-4 space-y-3">
                    <p className="font-medium text-slate-800">Q{q.id}: {q.text}</p>

                    <div className="space-y-1">
                      {q.options.length === 0 ? (
                        <p className="text-xs text-slate-400">No options yet.</p>
                      ) : (
                        q.options.map((opt) => (
                          <div key={opt.id} className="text-sm text-slate-600 flex items-center gap-2">
                            <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                            {opt.option_text}
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex gap-2 flex-wrap items-center">
                      <input
                        value={draft.option_text}
                        onChange={(e) =>
                          setOptionDraftByQuestion((prev) => ({
                            ...prev,
                            [q.id]: { ...draft, option_text: e.target.value },
                          }))
                        }
                        placeholder="Add option text"
                        className="flex-1 min-w-[220px] px-3 py-2 border rounded-lg text-sm"
                      />
                      <label className="text-xs text-slate-600 flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={draft.is_correct}
                          onChange={(e) =>
                            setOptionDraftByQuestion((prev) => ({
                              ...prev,
                              [q.id]: { ...draft, is_correct: e.target.checked },
                            }))
                          }
                        />
                        Correct
                      </label>
                      <button
                        type="button"
                        onClick={() => addOption(q.id)}
                        disabled={!draft.option_text.trim() || saving}
                        className="px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold disabled:opacity-60 inline-flex items-center gap-1.5">
                        <PlusCircle className="w-3.5 h-3.5" />
                        Add Option
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
