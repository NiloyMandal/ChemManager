"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle, Beaker, CheckCircle2, Loader2, PlayCircle, Send } from "lucide-react";

type Experiment = {
  id: number;
  title: string;
  description: string;
  difficulty_level: number;
};

type AttemptState = {
  attemptId: number;
  experimentId: number;
  experimentTitle: string;
  mode: "demo" | "practice" | "exam";
};

export default function StudentExperimentsPage() {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [modeByExperiment, setModeByExperiment] = useState<Record<number, "demo" | "practice" | "exam">>({});
  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [chemicalIds, setChemicalIds] = useState("");
  const [mixResult, setMixResult] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const headers = useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);

  const loadExperiments = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/backend/api/simulation/experiments/all", { headers });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? `Failed (${res.status})`);
      }
      const data = await res.json();
      const list: Experiment[] = Array.isArray(data?.experiments) ? data.experiments : [];
      setExperiments(list);
      setModeByExperiment(
        list.reduce<Record<number, "demo" | "practice" | "exam">>((acc, exp) => {
          acc[exp.id] = "practice";
          return acc;
        }, {}),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load experiments");
      setExperiments([]);
    } finally {
      setLoading(false);
    }
  }, [token, headers]);

  useEffect(() => {
    loadExperiments();
  }, [loadExperiments]);

  const startAttempt = async (exp: Experiment) => {
    if (!token) return;
    if (attempt && !window.confirm(
      "You have an active experiment in progress. Starting a new one will abandon it. Continue?"
    )) return;
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const mode = modeByExperiment[exp.id] ?? "practice";
      const res = await fetch(`/backend/api/simulation/experiments/${exp.id}/start`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message ?? "Failed to start attempt");
      }

      setAttempt({
        attemptId: Number(data.attempt_id),
        experimentId: exp.id,
        experimentTitle: exp.title,
        mode,
      });
      setMixResult(null);
      setChemicalIds("");
      setMessage(`Started ${exp.title} in ${mode} mode.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start attempt");
    } finally {
      setSubmitting(false);
    }
  };

  const mixChemicals = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !attempt) return;

    const parsed = chemicalIds
      .split(",")
      .map((v) => Number(v.trim()))
      .filter((v) => Number.isFinite(v));

    if (parsed.length === 0) {
      setError("Enter at least one chemical id (comma-separated)");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/backend/api/simulation/attempts/${attempt.attemptId}/mix`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ chemical_ids: parsed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message ?? "Failed to mix chemicals");
      }

      const summary = JSON.stringify(data?.result ?? "No visible reaction");
      setMixResult(`Result: ${summary} | +${data?.marks_awarded ?? 0} / -${data?.penalty ?? 0}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mix chemicals");
    } finally {
      setSubmitting(false);
    }
  };

  const submitAttempt = async () => {
    if (!token || !attempt) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/backend/api/simulation/attempts/${attempt.attemptId}/submit`, {
        method: "POST",
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message ?? "Failed to submit attempt");
      }

      setMessage(
        data?.final_score === null
          ? "Demo attempt submitted. No score generated."
          : `Attempt submitted. Final score: ${data?.final_score}`,
      );
      setAttempt(null);
      setChemicalIds("");
      setMixResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit attempt");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Virtual Lab Experiments</h1>
          <p className="text-sm text-slate-500">Start, mix chemicals, and submit experiment attempts.</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {message && (
          <div className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-700 text-sm">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {message}
          </div>
        )}

        {attempt && (
          <div className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-bold text-slate-800">Active Attempt</h2>
              <p className="text-sm text-slate-500">
                {attempt.experimentTitle} · {attempt.mode} · Attempt #{attempt.attemptId}
              </p>
            </div>

            <form onSubmit={mixChemicals} className="space-y-3">
              <label className="block text-sm font-medium text-slate-700">
                Chemical IDs (comma-separated)
              </label>
              <input
                value={chemicalIds}
                onChange={(e) => setChemicalIds(e.target.value)}
                placeholder="e.g. 1, 2, 4"
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
              <button
                type="submit"
                disabled={submitting || !chemicalIds.trim()}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-bold disabled:opacity-60 inline-flex items-center gap-2">
                <Beaker className="w-4 h-4" />
                {submitting ? "Mixing..." : "Mix Chemicals"}
              </button>
            </form>

            {mixResult && <p className="text-sm text-slate-700 bg-slate-50 border rounded-lg p-3">{mixResult}</p>}

            <button
              onClick={submitAttempt}
              disabled={submitting}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-60 inline-flex items-center gap-2">
              <Send className="w-4 h-4" />
              {submitting ? "Submitting..." : "Submit Attempt"}
            </button>
          </div>
        )}

        <div className="bg-white border rounded-2xl p-5 shadow-sm">
          <h2 className="font-bold text-slate-800 mb-3">Available Experiments</h2>
          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-slate-400 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading...
            </div>
          ) : experiments.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-sm">No experiments available.</div>
          ) : (
            <div className="space-y-3">
              {experiments.map((exp) => (
                <div key={exp.id} className="border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-slate-800">{exp.title}</p>
                    <p className="text-xs text-slate-500">Level {exp.difficulty_level} · {exp.description}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={modeByExperiment[exp.id] ?? "practice"}
                      onChange={(e) =>
                        setModeByExperiment((prev) => ({
                          ...prev,
                          [exp.id]: e.target.value as "demo" | "practice" | "exam",
                        }))
                      }
                      className="px-2 py-1.5 border rounded-lg text-xs">
                      <option value="demo">demo</option>
                      <option value="practice">practice</option>
                      <option value="exam">exam</option>
                    </select>

                    <button
                      onClick={() => startAttempt(exp)}
                      disabled={submitting}
                      className="px-3 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700 disabled:opacity-60 inline-flex items-center gap-1.5">
                      <PlayCircle className="w-3.5 h-3.5" /> Start
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
