"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  Loader2,
  PlusCircle,
  Trash2,
  Users,
} from "lucide-react";

type Batch = {
  id: number;
  class_name: string;
};

type BatchStat = {
  id: number;
  class_name: string;
  student_count: number;
};

export function BatchesModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [batches, setBatches] = useState<Batch[]>([]);
  const [stats, setStats] = useState<BatchStat[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [batchName, setBatchName] = useState("");

  const headers = useMemo(() => {
    const h: Record<string, string> = {};
    if (token) h.Authorization = `Bearer ${token}`;
    return h;
  }, [token]);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const [batchRes, statsRes] = await Promise.all([
        fetch("/backend/api/coaching/all", { headers }),
        fetch("/backend/api/coaching/stats", { headers }),
      ]);
      if (batchRes.ok) {
        const data = await batchRes.json();
        setBatches(
          (data?.sessions ?? []).map((s: Batch) => ({
            id: s.id,
            class_name: s.class_name,
          })),
        );
      }
      if (statsRes.ok) {
        setStats(await statsRes.json());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, [token, headers]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !batchName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/backend/api/coaching", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ class_name: batchName.trim() }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to create batch");
      }
      showToast("Batch created!");
      setBatchName("");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create batch");
    } finally {
      setSaving(false);
    }
  };

  const deleteBatch = async (id: number) => {
    if (!token) return;
    if (!window.confirm("Delete this batch? Students in this batch will become unassigned."))
      return;
    try {
      const res = await fetch(`/backend/api/coaching/${id}`, {
        method: "DELETE",
        headers,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to delete");
      }
      showToast("Batch deleted");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete batch");
    }
  };

  const maxCount = Math.max(1, ...stats.map((s) => s.student_count));

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">Batches</h2>
        <p className="text-sm text-slate-500">
          Create batches and view student distribution.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Create batch + list */}
        <div className="space-y-4">
          <form
            onSubmit={createBatch}
            className="bg-white border rounded-2xl p-5 shadow-sm flex items-end gap-3">
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Batch Name
              </label>
              <input
                required
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="e.g. NEET, JEE Advanced"
                className="w-full px-3 py-2 border rounded-lg text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-60 inline-flex items-center gap-1.5 shrink-0">
              <PlusCircle className="w-4 h-4" />
              {saving ? "Creating..." : "Create"}
            </button>
          </form>

          <div className="bg-white border rounded-2xl p-5 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-3">All Batches</h3>
            {loading ? (
              <div className="py-12 flex items-center justify-center gap-2 text-slate-400 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading...
              </div>
            ) : batches.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                No batches created yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-auto pr-1">
                {batches.map((b) => {
                  const stat = stats.find((s) => s.id === b.id);
                  return (
                    <div
                      key={b.id}
                      className="flex items-center justify-between border rounded-xl p-3 hover:bg-slate-50 transition-colors">
                      <div>
                        <p className="font-medium text-slate-800">
                          {b.class_name}
                        </p>
                        <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5">
                          <Users className="w-3 h-3" />
                          {stat?.student_count ?? 0} student
                          {(stat?.student_count ?? 0) !== 1 ? "s" : ""}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteBatch(b.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                        aria-label="Delete batch">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Student distribution chart */}
        <div className="bg-white border rounded-2xl p-5 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-1">
            Student Distribution
          </h3>
          <p className="text-xs text-slate-400 mb-5">
            Students enrolled per batch
          </p>

          {loading ? (
            <div className="py-16 flex items-center justify-center gap-2 text-slate-400 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading...
            </div>
          ) : stats.length === 0 ? (
            <div className="py-16 text-center text-slate-400 text-sm">
              No batches to display.
            </div>
          ) : (
            <div className="space-y-4">
              {stats.map((s) => {
                const pct =
                  maxCount > 0
                    ? Math.round((s.student_count / maxCount) * 100)
                    : 0;
                return (
                  <div key={s.id}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-slate-700">
                        {s.class_name}
                      </span>
                      <span className="text-sm font-bold text-slate-800">
                        {s.student_count}
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
              <div className="pt-3 border-t mt-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-600">
                    Total Students
                  </span>
                  <span className="font-bold text-slate-800">
                    {stats.reduce((sum, s) => sum + s.student_count, 0)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
