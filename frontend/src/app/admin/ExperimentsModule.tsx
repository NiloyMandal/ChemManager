"use client";

import React, { useCallback, useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import { AlertCircle, FlaskConical, Loader2, PlusCircle } from "lucide-react";

type Experiment = {
  id: number;
  title: string;
  description: string;
  difficulty_level: number;
};

const DEFAULT_CONFIG = {
  max_score: 100,
  negative_mark_per_wrong: 10,
  reactions: [],
  hazard_rules: [],
};

export function ExperimentsModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    difficulty_level: 1,
    simulation_config: JSON.stringify(DEFAULT_CONFIG, null, 2),
  });

  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}` }),
    [token],
  );

  const loadExperiments = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/backend/api/simulation/experiments/all", {
        headers,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? `Failed (${res.status})`);
      }
      const data = await res.json();
      setExperiments(Array.isArray(data?.experiments) ? data.experiments : []);
    } catch (err) {
      setExperiments([]);
      setError(
        err instanceof Error ? err.message : "Failed to load experiments",
      );
    } finally {
      setLoading(false);
    }
  }, [token, headers]);

  useEffect(() => {
    loadExperiments();
  }, [loadExperiments]);

  const createExperiment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setSaving(true);
    setError(null);

    try {
      let parsedConfig: unknown = DEFAULT_CONFIG;
      try {
        parsedConfig = JSON.parse(form.simulation_config);
      } catch {
        throw new Error("simulation_config must be valid JSON");
      }

      const res = await fetch("/backend/api/simulation/experiments", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          difficulty_level: Number(form.difficulty_level),
          simulation_config: parsedConfig,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? "Failed to create experiment");
      }

      showToast("✅ Experiment created");
      setForm((f) => ({ ...f, title: "", description: "" }));
      await loadExperiments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create experiment",
      );
      showToast("❌ Failed to create experiment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div>
        <h2 className="text-2xl font-bold text-slate-800">
          Virtual Lab Experiments
        </h2>
        <p className="text-sm text-slate-500">
          Create simulation experiments and review available ones.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        <form
          onSubmit={createExperiment}
          className="bg-white border rounded-2xl p-5 shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800">Create Experiment</h3>
          <input
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="Experiment title"
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
          <textarea
            required
            rows={3}
            value={form.description}
            onChange={(e) =>
              setForm((f) => ({ ...f, description: e.target.value }))
            }
            placeholder="Description"
            className="w-full px-3 py-2 border rounded-lg text-sm resize-none"
          />
          <select
            value={form.difficulty_level}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                difficulty_level: Number(e.target.value),
              }))
            }
            className="w-full px-3 py-2 border rounded-lg text-sm">
            {[1, 2, 3, 4, 5].map((l) => (
              <option key={l} value={l}>
                Difficulty {l}
              </option>
            ))}
          </select>
          <textarea
            rows={10}
            value={form.simulation_config}
            onChange={(e) =>
              setForm((f) => ({ ...f, simulation_config: e.target.value }))
            }
            className="w-full px-3 py-2 border rounded-lg text-xs font-mono resize-y"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-60 inline-flex items-center gap-1.5">
            <PlusCircle className="w-4 h-4" />
            {saving ? "Creating..." : "Create"}
          </button>
        </form>

        <div className="bg-white border rounded-2xl p-5 shadow-sm">
          <h3 className="font-bold text-slate-800 mb-3">
            Available Experiments
          </h3>
          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-slate-400 text-sm">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading...
            </div>
          ) : experiments.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-sm">
              No experiments found.
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-auto pr-1">
              {experiments.map((exp) => (
                <div key={exp.id} className="border rounded-xl p-3">
                  <p className="font-medium text-slate-800 flex items-center gap-1.5">
                    <FlaskConical className="w-4 h-4 text-indigo-500" />
                    {exp.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {exp.description}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Difficulty {exp.difficulty_level}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
