"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle, BarChart3, Loader2 } from "lucide-react";

type PerformanceData = {
  assignment_average?: number;
  experiment_average?: number;
  overall_average?: number;
  total_attempts?: number;
  total_score?: number;
};

export default function StudentPerformancePage() {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [performance, setPerformance] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!token) return;
      setLoading(true);
      setError(null);

      try {
        const headers = { Authorization: `Bearer ${token}` };

        const res = await fetch("/backend/api/performance/", { headers });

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
  }, [token]);

  const assignmentAvg = performance?.assignment_average ?? 0;
  const experimentAvg = performance?.experiment_average ?? 0;
  const overallAvg = performance?.overall_average ?? 0;

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">My Performance</h1>
          <p className="text-sm text-slate-500">
            Assignment, experiment, and overall performance snapshot.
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
          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-white border rounded-2xl p-5 shadow-sm">
              <p className="text-xs text-slate-500 uppercase font-semibold">
                Assignment Average
              </p>
              <p className="text-3xl font-bold text-slate-800 mt-2">
                {assignmentAvg}
              </p>
            </div>
            <div className="bg-white border rounded-2xl p-5 shadow-sm">
              <p className="text-xs text-slate-500 uppercase font-semibold">
                Experiment Average
              </p>
              <p className="text-3xl font-bold text-slate-800 mt-2">
                {experimentAvg}
              </p>
            </div>
            <div className="bg-white border rounded-2xl p-5 shadow-sm">
              <p className="text-xs text-slate-500 uppercase font-semibold">
                Overall Average
              </p>
              <p className="text-3xl font-bold text-indigo-700 mt-2">
                {overallAvg}
              </p>
            </div>
          </div>
        )}

        {!loading && performance && (
          <div className="bg-white border rounded-2xl p-5 shadow-sm">
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <BarChart3 className="w-4 h-4" /> Additional Metrics
            </h2>
            <div className="mt-3 text-sm text-slate-600 space-y-1">
              <p>Total Attempts: {performance.total_attempts ?? 0}</p>
              <p>Total Score: {performance.total_score ?? 0}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
