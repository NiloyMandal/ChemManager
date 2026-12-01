"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  Cuboid,
  ExternalLink,
  Loader2,
  FlaskConical,
  Sparkles,
} from "lucide-react";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { AlertTriangle } from "lucide-react";

// ── Lazy-loaded 3D viewer (WebGL, no SSR) ─────────────────────────────────────
const MoleculeViewer = dynamic(() => import("@/components/MoleculeViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-[500px] text-slate-400 gap-2">
      <Loader2 className="w-5 h-5 animate-spin" /> Loading 3D Viewer…
    </div>
  ),
});

// Import APIMolecule type & session bridge for passing to viewer
import type { APIMolecule } from "@/components/MoleculeViewer";
import { consumeStudio3DMolecule } from "@/lib/chemistry/molecule3dEngine";

function ViewerErrorFallback() {
  return (
    <div className="flex flex-col items-center justify-center h-[500px] gap-3 text-slate-500 bg-slate-50 rounded-2xl">
      <AlertTriangle className="w-8 h-8 text-orange-400" />
      <p className="font-medium">Failed to load the 3D Molecule Viewer.</p>
      <p className="text-sm">
        Your browser may not support WebGL. Try refreshing.
      </p>
    </div>
  );
}

// ── Types ─────────────────────────────────────────────────────────────────────
type Model3D = {
  id: number;
  name: string;
  molecule_name?: string;
  type: string;
  model_type?: string;
  description?: string;
  file_url?: string;
  formula?: string;
  atoms_data?: Array<{ elem: string; pos: [number, number, number] }>;
  bonds_data?: Array<[number, number]>;
};

type Tab = "viewer" | "library";

// ── Page ─────────────────────────────────────────────────────────────────────
export default function StudentModelsPage() {
  const { status } = useSession();

  const [activeTab, setActiveTab] = useState<Tab>("viewer");
  const [models, setModels] = useState<Model3D[]>([]);
  const [viewerMolecules, setViewerMolecules] = useState<APIMolecule[]>([]);
  const [selected, setSelected] = useState<Model3D | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiBanner, setAiBanner] = useState<{ name: string; formula?: string; description?: string } | null>(null);
  const [selectedMoleculeName, setSelectedMoleculeName] = useState<string | undefined>(undefined);
  const [initialCustomMolecule, setInitialCustomMolecule] = useState<APIMolecule | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const mol = params.get("molecule");
    if (mol) setSelectedMoleculeName(mol);
    const pendingCustom = consumeStudio3DMolecule();
    if (pendingCustom) {
      setInitialCustomMolecule(pendingCustom);
    }
  }, []);

  const handleGenerateMolecule = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = aiPrompt.trim();
    if (prompt.length < 2) {
      setAiError("Enter a molecule name or formula (at least 2 characters).");
      return;
    }
    setAiGenerating(true);
    setAiError(null);
    try {
      const res = await fetch("/api/backend/models/ai-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? `Failed (${res.status})`);
      }
      const generated: APIMolecule = {
        id: Date.now(),
        name: String(data.name ?? prompt),
        formula: data.formula ? String(data.formula) : undefined,
        atoms_data: Array.isArray(data.atoms_data) ? data.atoms_data : [],
        bonds_data: Array.isArray(data.bonds_data) ? data.bonds_data : [],
      };
      setViewerMolecules((prev) => [
        ...prev.filter((m) => m.name.toLowerCase() !== generated.name.toLowerCase()),
        generated,
      ]);
      setSelectedMoleculeName(generated.name);
      setAiBanner({
        name: generated.name,
        formula: generated.formula,
        description: data.description ? String(data.description) : undefined,
      });
      setActiveTab("viewer");
      setAiPrompt("");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "Failed to generate 3D model");
    } finally {
      setAiGenerating(false);
    }
  };

  const loadModels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/backend/models/all");
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message ?? `Failed (${res.status})`);
      }
      const data = await res.json();
      setModels(Array.isArray(data?.models) ? data.models : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load models");
      setModels([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "library") loadModels();
  }, [activeTab, loadModels]);

  // Fetch molecules for the 3D viewer
  useEffect(() => {
    if (status !== "authenticated") return;
    fetch("/api/backend/models/all")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.models) {
          const mols = data.models.filter(
            (m: Model3D) => m.atoms_data && m.atoms_data.length > 0
          );
          setViewerMolecules(mols);
        }
      })
      .catch(() => {});
  }, [status]);

  const openDetails = async (id: number) => {
    if (status !== "authenticated") return;
    try {
      const res = await fetch(`/api/backend/models/${id}`);
      if (!res.ok) return;
      setSelected(await res.json());
    } catch {
      setSelected(models.find((m) => m.id === id) ?? null);
    }
  };

  const tabs: { id: Tab; label: string; icon: React.ReactNode }[] = [
    {
      id: "viewer",
      label: "3D Molecule Viewer",
      icon: <FlaskConical className="w-4 h-4" />,
    },
    {
      id: "library",
      label: "Model Library",
      icon: <Cuboid className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">3D Models</h1>
          <p className="text-slate-500 mt-1">
            Visualize molecular geometry interactively or browse the uploaded
            model library.
          </p>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 bg-white border rounded-xl shadow-sm w-fit">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setSelected(null);
              }}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                activeTab === tab.id
                  ? "bg-indigo-600 text-white shadow"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
              }`}>
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* AI Molecule Explorer */}
        <form
          onSubmit={handleGenerateMolecule}
          className="bg-white border border-violet-200 rounded-2xl p-4 shadow-sm space-y-2">
          <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
            <div className="flex items-center gap-2 text-violet-700 font-bold text-sm shrink-0">
              <Sparkles className="w-4 h-4" />
              AI Molecule Explorer
            </div>
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Type any molecule (e.g. Aspirin, Caffeine, SF6)..."
              className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={aiGenerating}
              className="px-4 py-2 bg-violet-600 text-white rounded-xl text-sm font-bold hover:bg-violet-700 disabled:opacity-60 flex items-center justify-center gap-1.5 shrink-0">
              {aiGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {aiGenerating ? "Generating..." : "Generate 3D Model"}
            </button>
          </div>
          {aiError && (
            <p className="text-xs text-red-600">{aiError}</p>
          )}
          {aiBanner && (
            <p className="text-xs text-violet-800 bg-violet-50 rounded-lg px-3 py-1.5">
              <span className="font-bold">
                {aiBanner.name}
                {aiBanner.formula ? ` (${aiBanner.formula})` : ""}:
              </span>{" "}
              {aiBanner.description || "Rendered in the 3D viewer below."}
            </p>
          )}
        </form>

        {/* Tab: 3D Viewer */}
        {activeTab === "viewer" && (
          <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
            <ErrorBoundary fallback={<ViewerErrorFallback />}>
              <MoleculeViewer
                molecules={viewerMolecules}
                selectedMoleculeName={selectedMoleculeName}
                initialCustomMolecule={initialCustomMolecule}
              />
            </ErrorBoundary>
          </div>
        )}

        {/* Tab: Model Library */}
        {activeTab === "library" && (
          <div className="space-y-4">
            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {error}
              </div>
            )}

            <div className="bg-white border rounded-2xl p-5 shadow-sm">
              {loading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-slate-400 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading models…
                </div>
              ) : models.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-sm">
                  <Cuboid className="w-10 h-10 mx-auto mb-3 text-slate-200" />
                  No models have been uploaded yet.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {models.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => openDetails(m.id)}
                      className={`text-left border rounded-xl p-4 transition-all hover:border-indigo-300 hover:shadow-md ${
                        selected?.id === m.id
                          ? "border-indigo-400 bg-indigo-50 ring-1 ring-indigo-300"
                          : "hover:bg-slate-50"
                      }`}>
                      <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center mb-3">
                        <Cuboid className="w-5 h-5" />
                      </div>
                      <p className="font-semibold text-slate-800 truncate">
                        {m.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {m.model_type ?? m.type}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selected && (
              <div className="bg-white border rounded-2xl p-6 shadow-sm space-y-3">
                <h2 className="text-lg font-bold text-slate-800">
                  {selected.name}
                </h2>
                {selected.molecule_name && (
                  <p className="text-sm text-slate-600">
                    <span className="font-medium">Molecule:</span>{" "}
                    {selected.molecule_name}
                  </p>
                )}
                <p className="text-sm text-slate-600">
                  <span className="font-medium">Type:</span>{" "}
                  {selected.model_type ?? selected.type}
                </p>
                {selected.description && (
                  <p className="text-sm text-slate-600">
                    {selected.description}
                  </p>
                )}
                {selected.formula && (
                  <p className="text-sm text-slate-600">
                    <span className="font-medium">Formula:</span>{" "}
                    {selected.formula}
                  </p>
                )}
                {selected.atoms_data && (
                  <p className="text-sm text-slate-600">
                    <span className="font-medium">Atoms:</span>{" "}
                    {selected.atoms_data.length} &nbsp;
                    <span className="font-medium">Bonds:</span>{" "}
                    {selected.bonds_data?.length ?? 0}
                  </p>
                )}
                {selected.file_url && (
                  <a
                    href={selected.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-indigo-600 text-sm font-medium hover:underline">
                    <ExternalLink className="w-4 h-4" />
                    Open model URL
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
