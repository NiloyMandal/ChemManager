"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, useMemo } from "react";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  Cuboid,
  ExternalLink,
  Loader2,
  FlaskConical,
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

// Import APIMolecule type for passing to viewer
import type { APIMolecule } from "@/components/MoleculeViewer";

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
  const { data: session } = useSession();
  const token = session?.user?.token;

  const [activeTab, setActiveTab] = useState<Tab>("viewer");
  const [models, setModels] = useState<Model3D[]>([]);
  const [viewerMolecules, setViewerMolecules] = useState<APIMolecule[]>([]);
  const [selected, setSelected] = useState<Model3D | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const headers = useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {} as Record<string, string>), [token]);

  const loadModels = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/backend/api/models/all", { headers });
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
  }, [token, headers]);

  useEffect(() => {
    if (activeTab === "library") loadModels();
  }, [activeTab, loadModels]);

  // Fetch molecules for the 3D viewer
  useEffect(() => {
    if (!token) return;
    fetch("/backend/api/models/all", { headers })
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
  }, [token, headers]);

  const openDetails = async (id: number) => {
    if (!token) return;
    try {
      const res = await fetch(`/backend/api/models/${id}`, { headers });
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

        {/* Tab: 3D Viewer */}
        {activeTab === "viewer" && (
          <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
            <ErrorBoundary fallback={<ViewerErrorFallback />}>
              <MoleculeViewer molecules={viewerMolecules} />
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
