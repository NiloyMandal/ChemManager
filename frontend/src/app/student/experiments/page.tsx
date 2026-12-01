"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, Beaker, CheckCircle2, Loader2, PlayCircle, Send, Atom, X, Flame, Droplets, AlertTriangle, ClipboardList } from "lucide-react";
import PHMeter from "@/components/lab/PHMeter";
import Thermometer from "@/components/lab/Thermometer";
import { mixColors } from "@/data/reaction-database";

type Experiment = {
  id: number;
  title: string;
  description: string;
  difficulty_level: number;
};

type Chemical = {
  id: number;
  slug: string;
  name: string;
  chemical_type: string;
  color: string;
  hex_color: string;
  formula: string;
  state: string;
  ph_value: number;
};

type MixResultData = {
  result?: {
    equation?: string;
    description?: string;
    result_color?: string;
    result_hex?: string;
    bubbles?: boolean;
    precipitate?: string | null;
    heat?: number | null;
    ph_change?: number | null;
    safety_warning?: string | null;
  };
  marks_awarded?: number;
  penalty?: number;
};

type AttemptState = {
  attemptId: number;
  experimentId: number;
  experimentTitle: string;
  mode: "demo" | "practice" | "exam";
};

type AttemptRecord = {
  id: number;
  experiment_id: number;
  experiment_title: string;
  mode: string;
  score: number | null;
  max_score: number | null;
  is_graded: boolean;
  submitted_at: string | null;
};

export default function StudentExperimentsPage() {
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [modeByExperiment, setModeByExperiment] = useState<Record<number, "demo" | "practice" | "exam">>({});
  const [attempt, setAttempt] = useState<AttemptState | null>(null);
  const [selectedChemicals, setSelectedChemicals] = useState<Chemical[]>([]);
  const [chemicalIds, setChemicalIds] = useState("");
  const [mixResult, setMixResult] = useState<MixResultData | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Chemical library
  const [chemicals, setChemicals] = useState<Chemical[]>([]);
  const [chemLoading, setChemLoading] = useState(false);

  // Attempt history
  const [myAttempts, setMyAttempts] = useState<AttemptRecord[]>([]);
  const [attemptLogs, setAttemptLogs] = useState<string[]>([]);

  const previewColor = useMemo(() => {
    if (mixResult?.result?.result_hex) return mixResult.result.result_hex;
    if (selectedChemicals.length === 0) return "#e2e8f0";
    return mixColors(selectedChemicals.map((c) => c.hex_color || "#dbeafe"));
  }, [mixResult, selectedChemicals]);

  const previewPH = useMemo(() => {
    if (mixResult?.result?.ph_change != null) {
      return Math.max(0, Math.min(14, mixResult.result.ph_change));
    }
    if (selectedChemicals.length === 0) return 7;
    return (
      selectedChemicals.reduce((sum, c) => sum + (c.ph_value ?? 7), 0) /
      selectedChemicals.length
    );
  }, [mixResult, selectedChemicals]);

  const previewTemp = useMemo(() => {
    const delta = mixResult?.result?.heat ?? 0;
    return Math.max(0, Math.min(100, Math.round(25 + delta)));
  }, [mixResult]);

  const loadChemicals = useCallback(async () => {
    setChemLoading(true);
    try {
      const res = await fetch("/api/backend/simulation/chemicals/all");
      if (res.ok) {
        const data = await res.json();
        setChemicals(data.chemicals ?? []);
      }
    } finally {
      setChemLoading(false);
    }
  }, []);

  const fetchMyAttempts = useCallback(async () => {
    const res = await fetch("/api/backend/simulation/my-attempts");
    if (res.ok) {
      const data = await res.json();
      setMyAttempts(data.attempts ?? []);
    }
  }, []);


  const loadExperiments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/backend/simulation/experiments/all", {});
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
  }, []);

  useEffect(() => {
    loadExperiments();
    loadChemicals();
    fetchMyAttempts();
  }, [loadExperiments, loadChemicals, fetchMyAttempts]);

  const startAttempt = async (exp: Experiment) => {
    if (attempt && !window.confirm(
      "You have an active experiment in progress. Starting a new one will abandon it. Continue?"
    )) return;
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const mode = modeByExperiment[exp.id] ?? "practice";
      const res = await fetch(`/api/backend/simulation/experiments/${exp.id}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      setSelectedChemicals([]);
      setMessage(`Started ${exp.title} in ${mode} mode.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start attempt");
    } finally {
      setSubmitting(false);
    }
  };

  const toggleChemical = (chem: Chemical) => {
    setSelectedChemicals((prev) =>
      prev.find((c) => c.id === chem.id)
        ? prev.filter((c) => c.id !== chem.id)
        : [...prev, chem]
    );
  };

  const mixChemicals = async (e: React.FormEvent) => {
    e.preventDefault(); if (!attempt) return;

    const ids = selectedChemicals.length > 0
      ? selectedChemicals.map((c) => c.id)
      : chemicalIds
          .split(",")
          .map((v) => Number(v.trim()))
          .filter((v) => Number.isFinite(v));

    if (ids.length === 0) {
      setError("Select at least one chemical");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/backend/simulation/attempts/${attempt.attemptId}/mix`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chemical_ids: ids }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message ?? "Failed to mix chemicals");
      }

      setMixResult(data as MixResultData);
      setAttemptLogs((prev) => [
        `Mixed: ${selectedChemicals.map((c) => c.formula).join(" + ") || chemicalIds} → ${
          (data as MixResultData)?.result?.equation ||
          (data as MixResultData)?.result?.description ||
          "Mixed cleanly"
        }`,
        ...prev,
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to mix chemicals");
    } finally {
      setSubmitting(false);
    }
  };

  const submitAttempt = async () => { if (!attempt) return;

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(`/api/backend/simulation/attempts/${attempt.attemptId}/submit`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message ?? "Failed to submit attempt");
      }

      setMessage(
        data?.final_score === null
          ? "Demo attempt submitted. No score generated."
          : `Submitted! Score: ${data?.final_score} / ${data?.max_score} (${
              data?.max_score ? Math.round((data.final_score / data.max_score) * 100) : 0
            }%)`,
      );
      setAttempt(null);
      setChemicalIds("");
      setSelectedChemicals([]);
      setMixResult(null);
      setAttemptLogs([]);
      fetchMyAttempts();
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 bg-slate-900 rounded-2xl p-4 text-slate-100 space-y-3 border border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold uppercase tracking-wider text-indigo-300">
                    Visual Bench Preview
                  </span>
                  <span className="font-mono text-slate-400">
                    {selectedChemicals.length * 50} mL
                  </span>
                </div>

                <div className="flex items-end justify-center gap-4 py-2">
                  <PHMeter phValue={previewPH} />
                  <div className="relative w-32 h-44 border-4 border-slate-600/70 border-t-0 rounded-b-3xl bg-slate-800/40 flex items-end overflow-hidden">
                    <div
                      className="w-full transition-all duration-500 relative"
                      style={{
                        backgroundColor: previewColor,
                        height: `${Math.min(90, selectedChemicals.length * 22)}%`,
                      }}>
                      {mixResult?.result?.precipitate && (
                        <div
                          className="absolute bottom-0 w-full h-5 opacity-80"
                          style={{
                            backgroundColor:
                              mixResult.result.precipitate === "white"
                                ? "#ffffff"
                                : mixResult.result.precipitate,
                          }}
                        />
                      )}
                      {mixResult?.result?.bubbles && (
                        <div className="absolute inset-x-0 bottom-2 flex justify-around opacity-80">
                          <span className="w-2 h-2 rounded-full bg-white animate-bounce" />
                          <span className="w-2.5 h-2.5 rounded-full bg-white animate-bounce" />
                          <span className="w-2 h-2 rounded-full bg-white animate-bounce" />
                        </div>
                      )}
                    </div>
                  </div>
                  <Thermometer temperature={previewTemp} />
                </div>

                {attemptLogs.length > 0 && (
                  <div className="bg-slate-950/70 rounded-xl p-2.5 border border-slate-800 text-[11px] space-y-1 max-h-28 overflow-y-auto">
                    <p className="font-bold text-slate-400 uppercase text-[10px]">
                      Step Log
                    </p>
                    {attemptLogs.map((log, i) => (
                      <p key={i} className="text-slate-300">
                        • {log}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-7">
            <form onSubmit={mixChemicals} className="space-y-4">
              {/* Selected chemicals chips */}
              {selectedChemicals.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1.5">Selected Chemicals</label>
                  <div className="flex flex-wrap gap-2">
                    {selectedChemicals.map((c) => (
                      <span
                        key={c.id}
                        className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-medium border"
                        style={{ borderColor: c.hex_color || "#94a3b8", backgroundColor: `${c.hex_color || "#94a3b8"}18` }}>
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.hex_color || "#94a3b8" }} />
                        {c.name} <span className="text-slate-400">({c.formula})</span>
                        <button type="button" onClick={() => toggleChemical(c)} className="ml-0.5 p-0.5 rounded-full hover:bg-slate-200">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Chemical library grid */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Chemical Library</label>
                {chemLoading ? (
                  <div className="py-4 flex items-center justify-center gap-2 text-slate-400 text-xs">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading chemicals...
                  </div>
                ) : chemicals.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">No chemicals available.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-64 overflow-y-auto pr-1">
                    {chemicals.map((chem) => {
                      const selected = selectedChemicals.some((c) => c.id === chem.id);
                      return (
                        <button
                          key={chem.id}
                          type="button"
                          onClick={() => toggleChemical(chem)}
                          className={`text-left p-2.5 rounded-xl border-2 transition-all text-xs ${
                            selected
                              ? "border-indigo-500 bg-indigo-50 ring-1 ring-indigo-200"
                              : "border-slate-200 hover:border-slate-300 bg-white"
                          }`}>
                          <div className="flex items-center gap-2 mb-1">
                            <span
                              className="w-4 h-4 rounded-full border border-white shadow-sm shrink-0"
                              style={{ backgroundColor: chem.hex_color || "#94a3b8" }}
                            />
                            <span className="font-semibold text-slate-800 truncate">{chem.name}</span>
                          </div>
                          <p className="text-slate-500">{chem.formula} · {chem.state}</p>
                          <p className="text-slate-400 capitalize">{chem.chemical_type} · pH {chem.ph_value}</p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Fallback manual input */}
              <details className="text-xs">
                <summary className="text-slate-400 cursor-pointer hover:text-slate-600">Or enter IDs manually</summary>
                <input
                  value={chemicalIds}
                  onChange={(e) => setChemicalIds(e.target.value)}
                  placeholder="e.g. 1, 2, 4"
                  className="mt-2 w-full px-3 py-2 border rounded-lg text-sm"
                />
              </details>

              <button
                type="submit"
                disabled={submitting || (selectedChemicals.length === 0 && !chemicalIds.trim())}
                className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-bold disabled:opacity-60 inline-flex items-center gap-2">
                <Beaker className="w-4 h-4" />
                {submitting ? "Mixing..." : `Mix ${selectedChemicals.length > 0 ? `(${selectedChemicals.length})` : "Chemicals"}`}
              </button>
            </form>
              </div>
            </div>

            {/* Rich mix result display */}
            {mixResult?.result && (
              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-700">Reaction Result</h3>

                {/* Equation & description */}
                {mixResult.result.equation && (
                  <p className="text-sm font-mono bg-slate-100 border rounded-lg p-3 text-center tracking-wide">{mixResult.result.equation}</p>
                )}
                {mixResult.result.description && (
                  <p className="text-sm text-slate-600">{mixResult.result.description}</p>
                )}

                {/* Visual indicators */}
                <div className="flex flex-wrap gap-3">
                  {mixResult.result.result_color && (
                    <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 border rounded-lg px-3 py-2">
                      <span className="w-5 h-5 rounded-full border shadow-sm" style={{ backgroundColor: mixResult.result.result_hex || "#888" }} />
                      Color: {mixResult.result.result_color}
                    </div>
                  )}
                  {mixResult.result.bubbles && (
                    <div className="flex items-center gap-1.5 text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
                      <Droplets className="w-3.5 h-3.5" /> Gas / Bubbles
                    </div>
                  )}
                  {mixResult.result.precipitate && (
                    <div className="flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      <Atom className="w-3.5 h-3.5" /> Precipitate: {mixResult.result.precipitate}
                    </div>
                  )}
                  {mixResult.result.heat != null && mixResult.result.heat !== 0 && (
                    <div className={`flex items-center gap-1.5 text-xs rounded-lg px-3 py-2 border ${
                      mixResult.result.heat > 0
                        ? "text-red-700 bg-red-50 border-red-200"
                        : "text-cyan-700 bg-cyan-50 border-cyan-200"
                    }`}>
                      <Flame className="w-3.5 h-3.5" />
                      {mixResult.result.heat > 0 ? "Exothermic" : "Endothermic"} ({mixResult.result.heat > 0 ? "+" : ""}{mixResult.result.heat}°C)
                    </div>
                  )}
                  {mixResult.result.ph_change != null && (
                    <div className="flex items-center gap-1.5 text-xs text-purple-700 bg-purple-50 border border-purple-200 rounded-lg px-3 py-2">
                      pH change: {mixResult.result.ph_change > 0 ? "+" : ""}{mixResult.result.ph_change}
                    </div>
                  )}
                </div>

                {/* Safety warning */}
                {mixResult.result.safety_warning && (
                  <div className="flex items-start gap-2 text-xs text-orange-800 bg-orange-50 border border-orange-200 rounded-lg p-3">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span><strong>Safety:</strong> {mixResult.result.safety_warning}</span>
                  </div>
                )}

                {/* Scoring */}
                {(mixResult.marks_awarded != null || mixResult.penalty != null) && (
                  <div className="flex gap-4 text-xs">
                    {mixResult.marks_awarded != null && (
                      <span className="text-emerald-700 font-medium">+{mixResult.marks_awarded} marks</span>
                    )}
                    {mixResult.penalty != null && mixResult.penalty > 0 && (
                      <span className="text-red-600 font-medium">-{mixResult.penalty} penalty</span>
                    )}
                  </div>
                )}
              </div>
            )}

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

        {myAttempts.length > 0 && (
          <div className="bg-white border rounded-2xl p-5 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <ClipboardList className="w-4 h-4 text-slate-500" />
              <h2 className="font-bold text-slate-800">My Attempt History</h2>
            </div>
            <div className="space-y-2">
              {myAttempts.map((a) => {
                const pct =
                  a.score != null && a.max_score
                    ? Math.round((a.score / a.max_score) * 100)
                    : null;
                return (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 border rounded-xl px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-800">{a.experiment_title}</p>
                      <p className="text-xs text-slate-500 capitalize">
                        {a.mode} ·{" "}
                        {a.submitted_at
                          ? new Date(a.submitted_at).toLocaleDateString()
                          : "—"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {a.is_graded && pct !== null ? (
                        <>
                          <span className="text-xs text-slate-600">
                            {a.score} / {a.max_score}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                              pct >= 75
                                ? "bg-emerald-100 text-emerald-700"
                                : pct >= 50
                                ? "bg-amber-100 text-amber-700"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {pct}%
                          </span>
                        </>
                      ) : (
                        <span className="text-xs text-slate-400 italic">demo</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
