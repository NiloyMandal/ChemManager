"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { AlertCircle, BarChart3, BookOpen, FlaskConical, Loader2, Sparkles, Trophy } from "lucide-react";

type PerformanceData = {
  student_name?: string;
  class_name?: string;
  total_assignment_score?: number;
  total_assignment_max_score?: number;
  assignment_average?: number;
  total_experiment_score?: number;
  total_experiment_max_score?: number;
  experiment_average?: number;
  overall_average?: number;
  last_updated?: string | null;
};

function CircularGauge({ value, max = 100, label, color, icon }: { value: number; max?: number; label: string; color: string; icon: React.ReactNode }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0;
  const r = 54;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-32 h-32">
        <svg viewBox="0 0 128 128" className="w-full h-full -rotate-90">
          <circle cx="64" cy="64" r={r} fill="none" stroke="#e2e8f0" strokeWidth="10" />
          <circle
            cx="64" cy="64" r={r} fill="none"
            stroke={color} strokeWidth="10" strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={offset}
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-slate-800">{Math.round(pct)}%</span>
          <span className="text-xs text-slate-400">{value.toFixed(1)}</span>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-sm font-medium text-slate-600">
        {icon} {label}
      </div>
    </div>
  );
}

function ScoreBar({ label, score, maxScore, color }: { label: string; score: number; maxScore: number; color: string }) {
  const pct = maxScore > 0 ? Math.min((score / maxScore) * 100, 100) : 0;
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-slate-600 font-medium">{label}</span>
        <span className="text-slate-500">{score.toFixed(1)} / {maxScore.toFixed(1)}</span>
      </div>
      <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export default function StudentPerformancePage() {
  const { status } = useSession();

  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [insights, setInsights] = useState<{
    summary: string;
    strengths: string[];
    focus_areas: string[];
    action_items: string[];
    suggested_weak_topics: string[];
  } | null>(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);

  const handleGenerateInsights = async () => {
    setInsightsLoading(true);
    setInsightsError(null);
    try {
      const res = await fetch("/api/backend/performance/ai-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? `Failed (${res.status})`);
      }
      setInsights(data);
    } catch (err) {
      setInsightsError(
        err instanceof Error ? err.message : "Failed to generate AI insights",
      );
    } finally {
      setInsightsLoading(false);
    }
  };

  useEffect(() => {
    async function load() {
      if (status !== "authenticated") return;
      setLoading(true);
      setError(null);

      try {
        const res = await fetch("/api/backend/performance");

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.message ?? `Failed (${res.status})`);
        }

        setPerformance(await res.json());
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load performance",
        );
        setPerformance(null);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [status]);

  const assignmentAvg = performance?.assignment_average ?? 0;
  const experimentAvg = performance?.experiment_average ?? 0;
  const overallAvg = performance?.overall_average ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">My Performance</h1>
          <p className="text-sm text-slate-500">
            {performance?.student_name && <span className="font-medium text-slate-600">{performance.student_name}</span>}
            {performance?.class_name && <span> · {performance.class_name}</span>}
            {!performance?.student_name && "Assignment, experiment, and overall performance snapshot."}
          </p>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {loading ? (
          <div className="bg-white border rounded-2xl p-8 text-slate-400 flex items-center justify-center gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading...
          </div>
        ) : (
          <>
            {/* Circular gauges */}
            <div className="bg-white border rounded-2xl p-6 shadow-sm">
              <div className="flex flex-wrap justify-center gap-10">
                <CircularGauge value={assignmentAvg} label="Assignments" color="#6366f1" icon={<BookOpen className="w-4 h-4" />} />
                <CircularGauge value={experimentAvg} label="Experiments" color="#06b6d4" icon={<FlaskConical className="w-4 h-4" />} />
                <CircularGauge value={overallAvg} label="Overall" color="#8b5cf6" icon={<Trophy className="w-4 h-4" />} />
              </div>
            </div>

            {/* Score breakdown */}
            <div className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
              <h2 className="font-bold text-slate-800 flex items-center gap-2">
                <BarChart3 className="w-4 h-4" /> Score Breakdown
              </h2>
              <ScoreBar
                label="Assignments"
                score={performance?.total_assignment_score ?? 0}
                maxScore={performance?.total_assignment_max_score ?? 0}
                color="#6366f1"
              />
              <ScoreBar
                label="Experiments"
                score={performance?.total_experiment_score ?? 0}
                maxScore={performance?.total_experiment_max_score ?? 0}
                color="#06b6d4"
              />
            </div>

            {/* AI Study Insights */}
            <div className="bg-white border border-violet-200 rounded-2xl p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h2 className="font-bold text-slate-800 flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-violet-600" /> AI Study Insights
                  </h2>
                  <p className="text-xs text-slate-500">
                    Personalized strengths, focus areas, and next steps from your scores.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateInsights}
                  disabled={insightsLoading}
                  className="px-4 py-2 bg-violet-600 text-white rounded-xl text-xs font-bold hover:bg-violet-700 disabled:opacity-60 flex items-center gap-1.5">
                  {insightsLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {insightsLoading ? "Analyzing..." : "Generate AI Insights"}
                </button>
              </div>
              {insightsError && (
                <p className="text-xs text-red-600">{insightsError}</p>
              )}
              {insights && (
                <div className="space-y-3 text-sm">
                  <p className="text-slate-700 leading-relaxed">{insights.summary}</p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {insights.strengths?.length > 0 && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                        <p className="text-xs font-bold text-emerald-700 uppercase mb-1">Strengths</p>
                        <ul className="list-disc pl-4 text-xs text-emerald-900 space-y-1">
                          {insights.strengths.map((s, i) => <li key={i}>{s}</li>)}
                        </ul>
                      </div>
                    )}
                    {insights.focus_areas?.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                        <p className="text-xs font-bold text-amber-700 uppercase mb-1">Focus Areas</p>
                        <ul className="list-disc pl-4 text-xs text-amber-900 space-y-1">
                          {insights.focus_areas.map((f, i) => <li key={i}>{f}</li>)}
                        </ul>
                      </div>
                    )}
                  </div>
                  {insights.action_items?.length > 0 && (
                    <div className="bg-violet-50 border border-violet-200 rounded-xl p-3">
                      <p className="text-xs font-bold text-violet-700 uppercase mb-1">Recommended Next Steps</p>
                      <ul className="list-disc pl-4 text-xs text-violet-950 space-y-1">
                        {insights.action_items.map((a, i) => <li key={i}>{a}</li>)}
                      </ul>
                    </div>
                  )}
                  <Link
                    href="/student/study-planner"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 hover:underline">
                    Open AI Study Planner →
                  </Link>
                </div>
              )}
            </div>

            {/* Last updated */}
            {performance?.last_updated && (
              <p className="text-xs text-slate-400 text-right">
                Last updated: {new Date(performance.last_updated).toLocaleString()}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
