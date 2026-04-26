"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Library,
  Loader2,
  PlusCircle,
  Users,
  Sparkles,
  CheckCircle2,
  Eye,
  Send,
  Pencil,
  Trash2,
  Check,
  X,
} from "lucide-react";

type AssignmentSummary = {
  id: number;
  title: string;
  level: number;
  deadline: string | null;
  class_name?: string;
};

type Option = { id: number; option_text: string };
type Question = { id: number; text: string; options: Option[] };
type AssignmentDetail = AssignmentSummary & { questions: Question[] };
type Attempt = {
  id: number;
  student_name: string;
  student_email: string;
  attempt_number: number;
  score: number;
  max_score: number;
  percentage: number;
  attempted_at: string | null;
};

type Batch = {
  id: number;
  class_name: string;
};

type AIOption = { option_text: string; is_correct: boolean };
type AIQuestion = {
  text: string;
  marks?: number;
  negative_marks?: number;
  options: AIOption[];
};

type BankOption = { id: number; option_text: string; is_correct: boolean };
type BankQuestion = {
  id: number;
  text: string;
  marks: number;
  negative_marks: number;
  assignment_id: number;
  assignment_title: string | null;
  options: BankOption[];
};

const LEVELS = [1, 2, 3, 4, 5];

export function AssignmentsModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const [levelFilter, setLevelFilter] = useState(1);
  const [assignments, setAssignments] = useState<AssignmentSummary[]>([]);
  const [activeAssignment, setActiveAssignment] =
    useState<AssignmentDetail | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);

  const [createForm, setCreateForm] = useState({
    title: "",
    level: 1,
    deadline: "",
    class_id: "" as string | number,
  });

  const [batches, setBatches] = useState<Batch[]>([]);

  const [questionText, setQuestionText] = useState("");
  const [optionDraftByQuestion, setOptionDraftByQuestion] = useState<
    Record<number, { option_text: string; is_correct: boolean }>
  >({});

  // ─── AI Generation State ───────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<"manual" | "ai">("manual");
  const [aiForm, setAiForm] = useState({
    title: "",
    topic: "",
    description: "",
    difficulty: 3,
    num_questions: 5,
  });
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiGuardrailError, setAiGuardrailError] = useState<string | null>(null);
  const [aiPreview, setAiPreview] = useState<AIQuestion[] | null>(null);
  const [aiPreviewTitle, setAiPreviewTitle] = useState("");
  const [aiPreviewLevel, setAiPreviewLevel] = useState(3);
  const [aiPublishForm, setAiPublishForm] = useState({
    deadline: "",
    class_id: "" as string | number,
  });
  const [aiPublishing, setAiPublishing] = useState(false);

  // ─── Editing State ──────────────────────────────────────────────────────
  const [editingAssignment, setEditingAssignment] = useState<{ title: string; level: number } | null>(null);
  const [editingQuestionId, setEditingQuestionId] = useState<number | null>(null);
  const [editingQuestionText, setEditingQuestionText] = useState("");
  const [editingOptionId, setEditingOptionId] = useState<number | null>(null);
  const [editingOptionText, setEditingOptionText] = useState("");
  const [editingOptionCorrect, setEditingOptionCorrect] = useState(false);

  // ─── Question Bank State ───────────────────────────────────────────────────
  const [bankOpen, setBankOpen] = useState(false);
  const [bankQuestions, setBankQuestions] = useState<BankQuestion[]>([]);
  const [bankLoading, setBankLoading] = useState(false);
  const [bankError, setBankError] = useState<string | null>(null);
  const [selectedBankIds, setSelectedBankIds] = useState<Set<number>>(new Set());
  const [bankImporting, setBankImporting] = useState(false);
  const [bankExpandedIds, setBankExpandedIds] = useState<Set<number>>(new Set());
  const [bankSearch, setBankSearch] = useState("");

  const loadAssignments = useCallback(
    async (level: number) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/backend/assignments/level/${level}`);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.message ?? `Failed (${res.status})`);
        }
        const data = await res.json();
        setAssignments(
          Array.isArray(data)
            ? data
            : Array.isArray(data?.assignments)
              ? data.assignments
              : [],
        );
      } catch (err) {
        setAssignments([]);
        setError(
          err instanceof Error ? err.message : "Failed to load assignments",
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const openAssignment = useCallback(
    async (id: number) => {
      setError(null);
      try {
        const res = await fetch(`/api/backend/assignments/${id}`);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.message ?? `Failed (${res.status})`);
        }
        setActiveAssignment(await res.json());

        // Fetch attempts for this assignment
        try {
          const attRes = await fetch(
            `/api/backend/assignments/${id}/attempts`,
          );
          if (attRes.ok) {
            const attData = await attRes.json();
            setAttempts(attData.attempts ?? []);
          } else {
            setAttempts([]);
          }
        } catch {
          setAttempts([]);
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load assignment details",
        );
        setActiveAssignment(null);
        setAttempts([]);
      }
    },
    [],
  );

  const loadBatches = useCallback(async () => {
    try {
      const res = await fetch("/api/backend/coaching/all");
      if (res.ok) {
        const data = await res.json();
        setBatches(data.sessions ?? []);
      }
    } catch {}
  }, []);

  useEffect(() => {
    loadAssignments(levelFilter);
    loadBatches();
  }, [loadAssignments, loadBatches, levelFilter]);

  const createAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/backend/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: createForm.title,
          level: createForm.level,
          deadline: createForm.deadline || null,
          class_id: createForm.class_id || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to create assignment");
      }
      showToast("✅ Assignment created");
      setCreateForm({
        title: "",
        level: createForm.level,
        deadline: "",
        class_id: "",
      });
      await loadAssignments(levelFilter);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create assignment",
      );
      showToast("❌ Failed to create assignment");
    } finally {
      setSaving(false);
    }
  };

  const addQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment || !questionText.trim()) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/backend/assignments/${activeAssignment.id}/question`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: questionText.trim() }),
        },
      );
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
    if (!activeAssignment) return;
    const draft = optionDraftByQuestion[questionId];
    if (!draft?.option_text.trim()) return;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/backend/assignments/question/${questionId}/option`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            option_text: draft.option_text.trim(),
            is_correct: draft.is_correct,
          }),
        },
      );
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

  // ─── AI Generation Functions ─────────────────────────────────────────────
  const generateAI = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiGenerating(true);
    setError(null);
    setAiGuardrailError(null);
    setAiPreview(null);
    try {
      const res = await fetch("/api/backend/assignments/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(aiForm),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (res.status === 400 || res.status === 422) {
          setAiGuardrailError(err.message ?? "Input rejected by content policy.");
          return;
        }
        throw new Error(err.message ?? `Generation failed (${res.status})`);
      }
      const data = await res.json();
      setAiPreview(data.questions ?? []);
      setAiPreviewTitle(data.title ?? aiForm.title);
      setAiPreviewLevel(data.level ?? aiForm.difficulty);
      showToast(`✅ Generated ${(data.questions ?? []).length} questions`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI generation failed");
      showToast("❌ AI generation failed");
    } finally {
      setAiGenerating(false);
    }
  };

  const publishAI = async () => {
    if (!aiPreview || aiPreview.length === 0) return;
    setAiPublishing(true);
    setError(null);
    try {
      const res = await fetch("/api/backend/assignments/publish-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: aiPreviewTitle,
          level: aiPreviewLevel,
          deadline: aiPublishForm.deadline || null,
          class_id: aiPublishForm.class_id || null,
          questions: aiPreview,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to publish");
      }
      const data = await res.json();
      showToast(`✅ Published with ${data.valid_questions} questions`);
      setAiPreview(null);
      setAiForm((f) => ({ ...f, title: "", topic: "", description: "" }));
      setAiPublishForm({ deadline: "", class_id: "" });
      await loadAssignments(levelFilter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish");
      showToast("❌ Failed to publish AI assignment");
    } finally {
      setAiPublishing(false);
    }
  };

  const removeAIQuestion = (index: number) => {
    setAiPreview((prev) => prev ? prev.filter((_, i) => i !== index) : null);
  };

  // ─── Edit / Delete Handlers ──────────────────────────────────────────────

  const deleteAssignment = async (id: number) => {
    if (!confirm("Delete this assignment and all its questions?")) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/assignments/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      showToast("✅ Assignment deleted");
      if (activeAssignment?.id === id) {
        setActiveAssignment(null);
        setAttempts([]);
      }
      await loadAssignments(levelFilter);
    } catch {
      showToast("❌ Failed to delete assignment");
    } finally {
      setSaving(false);
    }
  };

  const saveAssignmentEdit = async () => {
    if (!activeAssignment || !editingAssignment) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/assignments/${activeAssignment.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingAssignment),
      });
      if (!res.ok) throw new Error("Failed to update");
      showToast("✅ Assignment updated");
      setEditingAssignment(null);
      await openAssignment(activeAssignment.id);
      await loadAssignments(levelFilter);
    } catch {
      showToast("❌ Failed to update assignment");
    } finally {
      setSaving(false);
    }
  };

  const deleteQuestion = async (assignmentId: number, questionId: number) => {
    if (!confirm("Delete this question and all its options?")) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/assignments/${assignmentId}/question/${questionId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      showToast("✅ Question deleted");
      await openAssignment(assignmentId);
    } catch {
      showToast("❌ Failed to delete question");
    } finally {
      setSaving(false);
    }
  };

  const saveQuestionEdit = async (assignmentId: number, questionId: number) => {
    if (!editingQuestionText.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/assignments/${assignmentId}/question/${questionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: editingQuestionText.trim() }),
      });
      if (!res.ok) throw new Error("Failed to update");
      showToast("✅ Question updated");
      setEditingQuestionId(null);
      await openAssignment(assignmentId);
    } catch {
      showToast("❌ Failed to update question");
    } finally {
      setSaving(false);
    }
  };

  const deleteOption = async (questionId: number, optionId: number) => {
    if (!activeAssignment) return;
    if (!confirm("Delete this option?")) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/assignments/question/${questionId}/option/${optionId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      showToast("✅ Option deleted");
      await openAssignment(activeAssignment.id);
    } catch {
      showToast("❌ Failed to delete option");
    } finally {
      setSaving(false);
    }
  };

  const saveOptionEdit = async (questionId: number, optionId: number) => {
    if (!activeAssignment || !editingOptionText.trim()) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/backend/assignments/question/${questionId}/option/${optionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ option_text: editingOptionText.trim(), is_correct: editingOptionCorrect }),
      });
      if (!res.ok) throw new Error("Failed to update");
      showToast("✅ Option updated");
      setEditingOptionId(null);
      await openAssignment(activeAssignment.id);
    } catch {
      showToast("❌ Failed to update option");
    } finally {
      setSaving(false);
    }
  };

  // ─── Question Bank Handlers ───────────────────────────────────────────────

  const openQuestionBank = async () => {
    setBankOpen(true);
    setBankLoading(true);
    setBankError(null);
    setBankQuestions([]);
    setSelectedBankIds(new Set());
    setBankSearch("");
    setBankExpandedIds(new Set());
    try {
      const res = await fetch("/api/backend/assignments/questions/bank");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { message?: string }).message ?? `Failed (${res.status})`);
      }
      const data = await res.json();
      setBankQuestions(Array.isArray(data) ? data : []);
    } catch (err) {
      setBankError(err instanceof Error ? err.message : "Failed to load question bank");
    } finally {
      setBankLoading(false);
    }
  };

  const toggleBankSelect = (id: number) => {
    setSelectedBankIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleBankExpand = (id: number) => {
    setBankExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const importSelectedQuestions = async () => {
    if (!activeAssignment || selectedBankIds.size === 0) return;
    setBankImporting(true);
    setBankError(null);
    try {
      const res = await fetch(
        `/api/backend/assignments/${activeAssignment.id}/questions/import`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question_ids: Array.from(selectedBankIds) }),
        },
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { message?: string }).message ?? "Failed to import questions");
      }
      const data = await res.json() as { imported: number };
      showToast(`✅ Imported ${data.imported} question(s)`);
      setBankOpen(false);
      setSelectedBankIds(new Set());
      await openAssignment(activeAssignment.id);
    } catch (err) {
      setBankError(err instanceof Error ? err.message : "Failed to import questions");
      showToast("❌ Failed to import questions");
    } finally {
      setBankImporting(false);
    }
  };

  return (
    <>
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Assignments</h2>
          <p className="text-sm text-slate-500">
            Create assignments manually or generate with AI.
          </p>
        </div>
        <div className="flex bg-slate-100 rounded-lg p-1">
          <button
            onClick={() => setActiveTab("manual")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition ${
              activeTab === "manual"
                ? "bg-white shadow text-indigo-600"
                : "text-slate-500 hover:text-slate-700"
            }`}>
            <PlusCircle className="w-4 h-4 inline mr-1" />
            Manual
          </button>
          <button
            onClick={() => setActiveTab("ai")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition ${
              activeTab === "ai"
                ? "bg-white shadow text-purple-600"
                : "text-slate-500 hover:text-slate-700"
            }`}>
            <Sparkles className="w-4 h-4 inline mr-1" />
            AI Generate
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* ─── AI Generation Tab ──────────────────────────────────────────── */}
      {activeTab === "ai" && (
        <div className="space-y-6">
          {aiGuardrailError && (
            <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiGuardrailError}</span>
            </div>
          )}
          {!aiPreview ? (
            <form onSubmit={generateAI} className="bg-white border rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles className="w-5 h-5 text-purple-500" />
                <h3 className="font-bold text-slate-800">AI Question Generator</h3>
              </div>
              <p className="text-xs text-slate-500">
                Describe the topic and difficulty, and AI will generate MCQ questions for you to review before publishing.
              </p>

              <div className="grid md:grid-cols-2 gap-4">
                <input
                  required
                  value={aiForm.title}
                  onChange={(e) => setAiForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Assignment title (e.g. Organic Chemistry Test)"
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
                <input
                  required
                  value={aiForm.topic}
                  onChange={(e) => setAiForm((f) => ({ ...f, topic: e.target.value }))}
                  placeholder="Topic (e.g. Alkanes, Alkenes, Alkynes)"
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                />
              </div>

              <textarea
                rows={3}
                value={aiForm.description}
                onChange={(e) => setAiForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Additional context or instructions (optional)"
                className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
              />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Difficulty</label>
                  <select
                    value={aiForm.difficulty}
                    onChange={(e) => setAiForm((f) => ({ ...f, difficulty: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border rounded-lg text-sm">
                    {LEVELS.map((l) => (
                      <option key={l} value={l}>Level {l} {l === 1 ? "(Easy)" : l === 3 ? "(Medium)" : l === 5 ? "(Hard)" : ""}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Number of Questions</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={aiForm.num_questions}
                    onChange={(e) => setAiForm((f) => ({ ...f, num_questions: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={aiGenerating}
                className="px-5 py-2.5 bg-purple-600 text-white rounded-lg text-sm font-bold hover:bg-purple-700 disabled:opacity-60 inline-flex items-center gap-2 shadow-lg shadow-purple-500/20">
                {aiGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Generate Questions
                  </>
                )}
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Preview header */}
              <div className="bg-white border rounded-2xl p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-2">
                    <Eye className="w-5 h-5 text-purple-500" />
                    <h3 className="font-bold text-slate-800">Preview AI Questions</h3>
                    <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold">
                      {aiPreview.length} questions
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setAiPreview(null)}
                      className="px-3 py-1.5 text-sm text-slate-500 border rounded-lg hover:bg-slate-50">
                      Back to Generator
                    </button>
                  </div>
                </div>

                {/* Publish settings */}
                <div className="grid md:grid-cols-4 gap-3 p-4 bg-slate-50 rounded-xl mb-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Title</label>
                    <input
                      value={aiPreviewTitle}
                      onChange={(e) => setAiPreviewTitle(e.target.value)}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Level</label>
                    <select
                      value={aiPreviewLevel}
                      onChange={(e) => setAiPreviewLevel(Number(e.target.value))}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm">
                      {LEVELS.map((l) => (
                        <option key={l} value={l}>Level {l}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Deadline</label>
                    <input
                      type="datetime-local"
                      value={aiPublishForm.deadline}
                      onChange={(e) => setAiPublishForm((f) => ({ ...f, deadline: e.target.value }))}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Batch</label>
                    <select
                      value={aiPublishForm.class_id}
                      onChange={(e) => setAiPublishForm((f) => ({ ...f, class_id: e.target.value }))}
                      className="w-full px-2 py-1.5 border rounded-lg text-sm">
                      <option value="">All Batches</option>
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>{b.class_name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  onClick={publishAI}
                  disabled={aiPublishing || aiPreview.length === 0}
                  className="px-5 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-bold hover:bg-emerald-700 disabled:opacity-60 inline-flex items-center gap-2 shadow-lg shadow-emerald-500/20">
                  {aiPublishing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Publishing...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" /> Publish Assignment
                    </>
                  )}
                </button>
              </div>

              {/* Question cards */}
              {aiPreview.map((q, qi) => (
                <div key={qi} className="bg-white border rounded-2xl p-5 shadow-sm">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <p className="font-medium text-slate-800">
                      <span className="text-xs text-slate-400 mr-2">Q{qi + 1}</span>
                      {q.text}
                    </p>
                    <button
                      onClick={() => removeAIQuestion(qi)}
                      className="text-xs text-red-500 hover:text-red-700 shrink-0 px-2 py-1 border border-red-200 rounded-lg hover:bg-red-50">
                      Remove
                    </button>
                  </div>
                  <div className="space-y-1.5 ml-6">
                    {q.options.map((opt, oi) => (
                      <div
                        key={oi}
                        className={`flex items-center gap-2 text-sm px-3 py-1.5 rounded-lg ${
                          opt.is_correct
                            ? "bg-emerald-50 text-emerald-700 font-medium"
                            : "text-slate-600"
                        }`}>
                        {opt.is_correct ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <span className="w-3.5 h-3.5 rounded-full border border-slate-300 inline-block" />
                        )}
                        {opt.option_text}
                      </div>
                    ))}
                  </div>
                  {q.marks && (
                    <p className="text-xs text-slate-400 mt-2 ml-6">
                      Marks: {q.marks} {q.negative_marks ? `| Negative: -${q.negative_marks}` : ""}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ─── Manual Creation Tab ────────────────────────────────────────── */}
      {activeTab === "manual" && (
        <>
      <div className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={createAssignment}
          className="bg-white border rounded-2xl p-5 space-y-4 shadow-sm">
          <h3 className="font-bold text-slate-800">Create Assignment</h3>
          <input
            id="assignmentTitle"
            name="assignmentTitle"
            required
            value={createForm.title || ""}
            onChange={(e) =>
              setCreateForm((f) => ({ ...f, title: e.target.value }))
            }
            placeholder="Assignment title"
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
          <div className="grid grid-cols-3 gap-3">
            <select
              id="assignmentLevel"
              name="assignmentLevel"
              value={createForm.level || 1}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, level: Number(e.target.value) }))
              }
              className="px-3 py-2 border rounded-lg text-sm">
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  Level {l}
                </option>
              ))}
            </select>
            <select
              id="assignmentBatch"
              name="assignmentBatch"
              value={createForm.class_id || ""}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, class_id: e.target.value }))
              }
              className="px-3 py-2 border rounded-lg text-sm">
              <option value="">All Batches</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.class_name}
                </option>
              ))}
            </select>
            <input
              type="datetime-local"
              id="assignmentDeadline"
              name="assignmentDeadline"
              value={createForm.deadline || ""}
              onChange={(e) =>
                setCreateForm((f) => ({ ...f, deadline: e.target.value }))
              }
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
            <div className="py-10 text-center text-slate-400 text-sm">
              No assignments at this level.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-auto">
              {assignments.map((a) => (
                <div key={a.id} className="flex items-center gap-1">
                  <button
                    onClick={() => openAssignment(a.id)}
                    className="flex-1 text-left p-3 border rounded-lg hover:bg-slate-50">
                    <p className="font-medium text-slate-800">{a.title}</p>
                    <p className="text-xs text-slate-400">
                      ID #{a.id}{" "}
                      {a.class_name
                        ? `· Batch: ${a.class_name}`
                        : "· All Batches"}
                    </p>
                  </button>
                  <button
                    onClick={() => deleteAssignment(a.id)}
                    disabled={saving}
                    className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    title="Delete assignment">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {activeAssignment && (
        <div className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
          <div>
            {editingAssignment ? (
              <div className="flex flex-wrap items-end gap-2">
                <input
                  value={editingAssignment.title}
                  onChange={(e) => setEditingAssignment({ ...editingAssignment, title: e.target.value })}
                  className="flex-1 min-w-[200px] px-3 py-1.5 border rounded-lg text-sm font-bold"
                />
                <select
                  value={editingAssignment.level}
                  onChange={(e) => setEditingAssignment({ ...editingAssignment, level: Number(e.target.value) })}
                  className="px-2 py-1.5 border rounded-lg text-sm">
                  {LEVELS.map((l) => <option key={l} value={l}>Level {l}</option>)}
                </select>
                <button onClick={saveAssignmentEdit} disabled={saving} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded" title="Save">
                  <Check className="w-4 h-4" />
                </button>
                <button onClick={() => setEditingAssignment(null)} className="p-1.5 text-slate-400 hover:bg-slate-100 rounded" title="Cancel">
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-slate-800">
                    {activeAssignment.title}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Level {activeAssignment.level} ·{" "}
                    {activeAssignment.questions.length} question(s)
                  </p>
                </div>
                <button
                  onClick={() => setEditingAssignment({ title: activeAssignment.title, level: activeAssignment.level })}
                  className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded"
                  title="Edit assignment">
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => deleteAssignment(activeAssignment.id)}
                  disabled={saving}
                  className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                  title="Delete assignment">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <form onSubmit={addQuestion} className="flex gap-2 flex-wrap">
            <input
              id="questionText"
              name="questionText"
              value={questionText || ""}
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
            <button
              type="button"
              onClick={openQuestionBank}
              disabled={saving}
              className="px-3 py-2 bg-white border border-indigo-300 text-indigo-600 rounded-lg text-sm font-bold hover:bg-indigo-50 disabled:opacity-60 inline-flex items-center gap-1.5">
              <Library className="w-4 h-4" />
              Browse Question Bank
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
                    {editingQuestionId === q.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          value={editingQuestionText}
                          onChange={(e) => setEditingQuestionText(e.target.value)}
                          className="flex-1 px-3 py-1.5 border rounded-lg text-sm"
                        />
                        <button onClick={() => saveQuestionEdit(activeAssignment.id, q.id)} disabled={saving} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded" title="Save">
                          <Check className="w-4 h-4" />
                        </button>
                        <button onClick={() => setEditingQuestionId(null)} className="p-1.5 text-slate-400 hover:bg-slate-100 rounded" title="Cancel">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-slate-800 flex-1">
                          Q{q.id}: {q.text}
                        </p>
                        <button
                          onClick={() => { setEditingQuestionId(q.id); setEditingQuestionText(q.text); }}
                          className="p-1 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded"
                          title="Edit question">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => deleteQuestion(activeAssignment.id, q.id)}
                          disabled={saving}
                          className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
                          title="Delete question">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="space-y-1">
                      {q.options.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          No options yet.
                        </p>
                      ) : (
                        q.options.map((opt) => (
                          <div key={opt.id}>
                            {editingOptionId === opt.id ? (
                              <div className="flex items-center gap-2">
                                <input
                                  value={editingOptionText}
                                  onChange={(e) => setEditingOptionText(e.target.value)}
                                  className="flex-1 px-2 py-1 border rounded text-sm"
                                />
                                <label className="text-xs flex items-center gap-1">
                                  <input
                                    type="checkbox"
                                    checked={editingOptionCorrect}
                                    onChange={(e) => setEditingOptionCorrect(e.target.checked)}
                                  />
                                  Correct
                                </label>
                                <button onClick={() => saveOptionEdit(q.id, opt.id)} disabled={saving} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded" title="Save">
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button onClick={() => setEditingOptionId(null)} className="p-1 text-slate-400 hover:bg-slate-100 rounded" title="Cancel">
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="text-sm text-slate-600 flex items-center gap-2">
                                <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                                <span className="flex-1">{opt.option_text}</span>
                                <button
                                  onClick={() => { setEditingOptionId(opt.id); setEditingOptionText(opt.option_text); setEditingOptionCorrect(false); }}
                                  className="p-0.5 text-slate-300 hover:text-indigo-600 rounded"
                                  title="Edit option">
                                  <Pencil className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => deleteOption(q.id, opt.id)}
                                  disabled={saving}
                                  className="p-0.5 text-slate-300 hover:text-red-600 rounded"
                                  title="Delete option">
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>

                    <div className="flex gap-2 flex-wrap items-center">
                      <input
                        id={`optionText-${q.id}`}
                        name={`optionText-${q.id}`}
                        value={draft.option_text || ""}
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
                          id={`isCorrect-${q.id}`}
                          name={`isCorrect-${q.id}`}
                          checked={draft.is_correct}
                          onChange={(e) =>
                            setOptionDraftByQuestion((prev) => ({
                              ...prev,
                              [q.id]: {
                                ...draft,
                                is_correct: e.target.checked,
                              },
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

          {/* Student Attempts */}
          <div className="border-t pt-4 mt-4">
            <h4 className="font-bold text-slate-800 flex items-center gap-2 mb-3">
              <Users className="w-4 h-4" />
              Student Attempts ({attempts.length})
            </h4>
            {attempts.length === 0 ? (
              <p className="text-sm text-slate-400 py-2">No attempts yet.</p>
            ) : (
              <div className="overflow-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="text-left px-3 py-2 font-semibold text-slate-600">
                        Student
                      </th>
                      <th className="text-center px-3 py-2 font-semibold text-slate-600">
                        Attempt
                      </th>
                      <th className="text-center px-3 py-2 font-semibold text-slate-600">
                        Score
                      </th>
                      <th className="text-center px-3 py-2 font-semibold text-slate-600">
                        %
                      </th>
                      <th className="text-right px-3 py-2 font-semibold text-slate-600">
                        Date
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {attempts.map((att) => (
                      <tr key={att.id} className="border-t hover:bg-slate-50">
                        <td className="px-3 py-2">
                          <p className="font-medium text-slate-800">
                            {att.student_name}
                          </p>
                          <p className="text-xs text-slate-400">
                            {att.student_email}
                          </p>
                        </td>
                        <td className="px-3 py-2 text-center text-slate-600">
                          #{att.attempt_number}
                        </td>
                        <td className="px-3 py-2 text-center font-bold text-slate-800">
                          {att.score}/{att.max_score}
                        </td>
                        <td className="px-3 py-2 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${
                              att.percentage >= 70
                                ? "bg-emerald-100 text-emerald-700"
                                : att.percentage >= 40
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-red-100 text-red-700"
                            }`}>
                            {Math.round(att.percentage)}%
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right text-xs text-slate-400">
                          {att.attempted_at
                            ? new Date(att.attempted_at).toLocaleDateString(
                                "en-IN",
                                {
                                  day: "numeric",
                                  month: "short",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  timeZone: "Asia/Kolkata",
                                },
                              )
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </div>

      {/* ─── Question Bank Modal ──────────────────────────────────────────── */}
      {bankOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col">

            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <div className="flex items-center gap-2">
                <Library className="w-5 h-5 text-indigo-500" />
                <h3 className="font-bold text-slate-800">Question Bank</h3>
                {!bankLoading && (
                  <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full font-bold">
                    {bankQuestions.length} questions
                  </span>
                )}
              </div>
              <button
                onClick={() => setBankOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search + select controls */}
            <div className="px-6 py-3 border-b flex gap-3 items-center flex-wrap">
              <input
                value={bankSearch}
                onChange={(e) => setBankSearch(e.target.value)}
                placeholder="Filter questions or assignments..."
                className="flex-1 min-w-[200px] px-3 py-1.5 border rounded-lg text-sm"
              />
              <button
                type="button"
                className="text-xs text-indigo-600 hover:underline"
                onClick={() => {
                  const filtered = bankQuestions.filter(
                    (q) =>
                      !bankSearch ||
                      q.text.toLowerCase().includes(bankSearch.toLowerCase()) ||
                      (q.assignment_title ?? "").toLowerCase().includes(bankSearch.toLowerCase()),
                  );
                  setSelectedBankIds(new Set(filtered.map((q) => q.id)));
                }}>
                Select All
              </button>
              <button
                type="button"
                className="text-xs text-slate-500 hover:underline"
                onClick={() => setSelectedBankIds(new Set())}>
                Deselect All
              </button>
              {selectedBankIds.size > 0 && (
                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                  {selectedBankIds.size} selected
                </span>
              )}
            </div>

            {/* Question list */}
            <div className="overflow-y-auto flex-1 px-6 py-3 space-y-2">
              {bankLoading && (
                <div className="py-16 flex items-center justify-center gap-2 text-slate-400 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading questions...
                </div>
              )}
              {bankError && (
                <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {bankError}
                </div>
              )}
              {!bankLoading && !bankError && bankQuestions.length === 0 && (
                <div className="py-16 text-center text-slate-400 text-sm">
                  No questions in the bank yet.
                </div>
              )}
              {!bankLoading &&
                bankQuestions
                  .filter(
                    (q) =>
                      !bankSearch ||
                      q.text.toLowerCase().includes(bankSearch.toLowerCase()) ||
                      (q.assignment_title ?? "").toLowerCase().includes(bankSearch.toLowerCase()),
                  )
                  .map((q) => {
                    const isSelected = selectedBankIds.has(q.id);
                    const isExpanded = bankExpandedIds.has(q.id);
                    return (
                      <div
                        key={q.id}
                        className={`border rounded-xl p-3 transition ${isSelected ? "border-indigo-400 bg-indigo-50" : "hover:bg-slate-50"}`}>
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleBankSelect(q.id)}
                            className="mt-1 accent-indigo-600"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-slate-800 leading-snug">{q.text}</p>
                            <div className="flex flex-wrap gap-2 mt-1">
                              {q.assignment_title && (
                                <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                                  {q.assignment_title}
                                </span>
                              )}
                              <span className="text-xs text-slate-400">
                                {q.marks} mark{q.marks !== 1 ? "s" : ""}
                                {q.negative_marks > 0 && ` · -${q.negative_marks} neg`}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleBankExpand(q.id)}
                            className="text-xs text-slate-400 hover:text-slate-600 shrink-0 flex items-center gap-1">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4" />
                            ) : (
                              <ChevronRight className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                        {isExpanded && q.options.length > 0 && (
                          <div className="mt-2 ml-8 space-y-1">
                            {q.options.map((opt) => (
                              <div
                                key={opt.id}
                                className={`flex items-center gap-2 text-xs px-2 py-1 rounded-lg ${opt.is_correct ? "bg-emerald-50 text-emerald-700 font-medium" : "text-slate-600"}`}>
                                {opt.is_correct ? (
                                  <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                                ) : (
                                  <span className="w-3 h-3 rounded-full border border-slate-300 shrink-0 inline-block" />
                                )}
                                {opt.option_text}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t flex justify-between items-center gap-3">
              <button
                type="button"
                onClick={() => setBankOpen(false)}
                className="px-4 py-2 text-sm text-slate-600 border rounded-lg hover:bg-slate-50">
                Cancel
              </button>
              <button
                type="button"
                onClick={importSelectedQuestions}
                disabled={selectedBankIds.size === 0 || bankImporting}
                className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-60 inline-flex items-center gap-2">
                {bankImporting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Importing...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Import Selected{selectedBankIds.size > 0 ? ` (${selectedBankIds.size})` : ""}
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
