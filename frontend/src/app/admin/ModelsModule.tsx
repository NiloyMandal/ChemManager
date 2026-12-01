"use client";

import React, { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  Cuboid,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
  ExternalLink,
  FlaskConical,
  Eye,
  X,
  Sparkles,
} from "lucide-react";
import { Modal } from "@/components/admin/Modals";
import type { APIMolecule } from "@/components/MoleculeViewer";

const MoleculeViewer = dynamic(() => import("@/components/MoleculeViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-[500px] text-slate-400 gap-2">
      <Loader2 className="w-5 h-5 animate-spin" /> Loading 3D Viewer…
    </div>
  ),
});

type Model3D = {
  id: number;
  name: string;
  type?: string;
  model_type?: string;
  description: string;
  file_url?: string;
  uploaded_by: number;
  formula?: string;
  atoms_data?: Array<{ elem: string; pos: [number, number, number] }>;
  bonds_data?: Array<[number, number]>;
};

export function ModelsModule({
  showToast,
}: {
  showToast: (m: string) => void;
}) {
  const [models, setModels] = useState<Model3D[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingModelId, setEditingModelId] = useState<number | null>(null);
  const [form, setForm] = useState({
    name: "",
    type: "molecule",
    description: "",
    file_url: "",
    formula: "",
    atoms_json: "",
    bonds_json: "",
  });
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [previewModel, setPreviewModel] = useState<Model3D | null>(null);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiGenerating, setAiGenerating] = useState(false);

  const handleGenerateWithAi = async () => {
    const prompt = aiPrompt.trim();
    if (prompt.length < 2) {
      setJsonError("Enter a molecule name or formula (e.g. Aspirin or SF6).");
      return;
    }
    setAiGenerating(true);
    setJsonError(null);
    try {
      const res = await fetch("/api/backend/models/ai-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? "AI generation failed");
      }
      setForm((f) => ({
        ...f,
        name: String(data.name ?? prompt),
        formula: String(data.formula ?? ""),
        description: String(data.description ?? ""),
        atoms_json: JSON.stringify(data.atoms_data ?? [], null, 2),
        bonds_json: JSON.stringify(data.bonds_data ?? [], null, 2),
      }));
      showToast(`✨ Generated 3D geometry for ${data.name ?? prompt}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "AI generation failed";
      setJsonError(msg);
      showToast(`❌ ${msg}`);
    } finally {
      setAiGenerating(false);
    }
  };

  const fetchModels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/backend/models/all");
      if (!res.ok) throw new Error(`Server error ${res.status}`);
      const data = await res.json();
      setModels(data.models ?? []);
    } catch {
      setError("Failed to load 3D models from server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchModels();
  }, [fetchModels]);

  const resetForm = useCallback(() => {
    setForm({
      name: "",
      type: "molecule",
      description: "",
      file_url: "",
      formula: "",
      atoms_json: "",
      bonds_json: "",
    });
    setEditingModelId(null);
    setJsonError(null);
  }, []);

  const openCreateModal = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEditModal = (model: Model3D) => {
    setEditingModelId(model.id);
    setForm({
      name: model.name || "",
      type: model.model_type || model.type || "molecule",
      description: model.description || "",
      file_url: model.file_url || "",
      formula: model.formula || "",
      atoms_json: model.atoms_data ? JSON.stringify(model.atoms_data, null, 2) : "",
      bonds_json: model.bonds_data ? JSON.stringify(model.bonds_data, null, 2) : "",
    });
    setJsonError(null);
    setModalOpen(true);
  };

  const handleSaveModel = async (e: React.FormEvent) => {
    e.preventDefault();
    setJsonError(null);

    // Parse atoms/bonds JSON
    let atoms_data = null;
    let bonds_data = null;
    try {
      if (form.atoms_json.trim()) {
        atoms_data = JSON.parse(form.atoms_json);
        if (!Array.isArray(atoms_data)) throw new Error("atoms must be an array");
      }
      if (form.bonds_json.trim()) {
        bonds_data = JSON.parse(form.bonds_json);
        if (!Array.isArray(bonds_data)) throw new Error("bonds must be an array");
      }
    } catch (err) {
      setJsonError(err instanceof Error ? err.message : "Invalid JSON");
      return;
    }

    setSaving(true);
    const isEdit = editingModelId !== null;
    try {
      const payload: Record<string, unknown> = {
        name: form.name,
        model_type: form.type,
        description: form.description || undefined,
      };
      if (form.file_url) payload.file_url = form.file_url;
      if (form.formula) payload.formula = form.formula;
      if (atoms_data) payload.atoms_data = atoms_data;
      if (bonds_data) payload.bonds_data = bonds_data;

      const res = await fetch(isEdit ? `/api/backend/models/${editingModelId}` : "/api/backend/models", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(isEdit ? "Update failed" : "Upload failed");
      setModalOpen(false);
      resetForm();
      showToast(isEdit ? "✅ 3D model updated" : "✅ 3D model uploaded");
      fetchModels();
    } catch {
      showToast(isEdit ? "❌ Failed to update model" : "❌ Failed to upload model");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (
      !window.confirm(
        `Are you sure you want to delete "${name}"? This cannot be undone.`,
      )
    )
      return;
    try {
      const res = await fetch(`/api/backend/models/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Delete failed");
      setModels((prev) => prev.filter((m) => m.id !== id));
      showToast(`Deleted "${name}"`);
    } catch {
      showToast("❌ Failed to delete model");
    }
  };

  const MODEL_TYPES = ["molecule", "crystal", "reaction", "orbital", "other"];

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h2 className="text-2xl font-bold text-slate-800">3D Models Library</h2>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-bold hover:bg-indigo-700 shadow-md">
          <Plus className="w-4 h-4" /> Upload Model
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-48 gap-3 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
          <span className="text-sm">Loading models…</span>
        </div>
      ) : error ? (
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {error}
        </div>
      ) : models.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400 bg-white rounded-2xl border">
          <Cuboid className="w-12 h-12 mb-3 opacity-40" />
          <p className="font-medium text-slate-700">No 3D models yet</p>
          <p className="text-sm mt-1">
            Upload your first model to get started.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {models.map((m) => (
            <div
              key={m.id}
              className="bg-white rounded-2xl border shadow-sm p-5 flex flex-col gap-3 hover:shadow-md transition">
              <div className="flex items-start justify-between gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-violet-600 flex items-center justify-center shrink-0">
                  <Cuboid className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 truncate">{m.name}</p>
                  <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-bold uppercase">
                    {m.model_type || m.type || "other"}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openEditModal(m)}
                    aria-label={`Edit ${m.name}`}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(m.id, m.name)}
                    aria-label={`Delete ${m.name}`}
                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {m.description && (
                <p className="text-sm text-slate-500 leading-relaxed line-clamp-2">
                  {m.description}
                </p>
              )}

              {m.formula && (
                <p className="text-xs text-slate-500">
                  <span className="font-medium">Formula:</span> {m.formula}
                </p>
              )}

              {m.atoms_data && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <FlaskConical className="w-3 h-3" />
                  {m.atoms_data.length} atoms · {m.bonds_data?.length ?? 0} bonds
                </div>
              )}

              {m.atoms_data && m.atoms_data.length > 0 && (
                <button
                  onClick={() => setPreviewModel(m)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 rounded-lg text-xs font-medium transition">
                  <Eye className="w-3.5 h-3.5" />
                  Preview 3D
                </button>
              )}

              {m.file_url && (
                <a
                  href={m.file_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs text-indigo-600 hover:underline break-all mt-auto">
                  <ExternalLink className="w-3 h-3 shrink-0" />
                  {m.file_url.length > 40
                    ? m.file_url.slice(0, 40) + "…"
                    : m.file_url}
                </a>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          resetForm();
        }}
        title={editingModelId !== null ? "Edit 3D Model" : "Upload 3D Model"}>
        <form onSubmit={handleSaveModel} className="space-y-4">
          <div className="p-3 bg-violet-50 border border-violet-200 rounded-xl space-y-2">
            <label className="block text-xs font-bold text-violet-800 uppercase tracking-wide">
              Generate 3D Geometry with AI
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g. Aspirin, Glucose, SF6..."
                className="flex-1 px-3 py-1.5 bg-white border border-violet-200 rounded-lg text-sm focus:ring-2 focus:ring-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleGenerateWithAi}
                disabled={aiGenerating}
                className="px-3 py-1.5 bg-violet-600 text-white rounded-lg text-xs font-bold hover:bg-violet-700 disabled:opacity-60 flex items-center gap-1.5 shrink-0">
                {aiGenerating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {aiGenerating ? "Generating…" : "Generate with AI"}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Model Name <span className="text-red-500">*</span>
            </label>
            <input
              required
              type="text"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Benzene Ring"
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Formula
            </label>
            <input
              type="text"
              value={form.formula}
              onChange={(e) => setForm((f) => ({ ...f, formula: e.target.value }))}
              placeholder="e.g. C₆H₆"
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Type
            </label>
            <select
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none">
              {MODEL_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Atoms Data (JSON)
            </label>
            <textarea
              rows={4}
              value={form.atoms_json}
              onChange={(e) => setForm((f) => ({ ...f, atoms_json: e.target.value }))}
              placeholder={'[{"elem": "O", "pos": [0, 0, 0]}, {"elem": "H", "pos": [0.75, -0.47, 0]}]'}
              className="w-full px-3 py-2 border rounded-lg text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none"
            />
            <p className="text-xs text-slate-400 mt-1">
              Array of {`{elem, pos: [x, y, z]}`} objects
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Bonds Data (JSON)
            </label>
            <textarea
              rows={3}
              value={form.bonds_json}
              onChange={(e) => setForm((f) => ({ ...f, bonds_json: e.target.value }))}
              placeholder={"[[0, 1], [0, 2]]"}
              className="w-full px-3 py-2 border rounded-lg text-sm font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none"
            />
            <p className="text-xs text-slate-400 mt-1">
              Array of [startAtomIndex, endAtomIndex] pairs
            </p>
          </div>

          {jsonError && (
            <div className="flex items-center gap-2 p-2 bg-red-50 border border-red-200 rounded-lg text-red-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {jsonError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              File URL (optional)
            </label>
            <input
              type="url"
              value={form.file_url}
              onChange={(e) =>
                setForm((f) => ({ ...f, file_url: e.target.value }))
              }
              placeholder="https://..."
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) =>
                setForm((f) => ({ ...f, description: e.target.value }))
              }
              placeholder="Brief description of this 3D model…"
              className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                resetForm();
              }}
              className="flex-1 px-4 py-2 border rounded-lg text-sm text-slate-600">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold text-sm hover:bg-indigo-700 disabled:opacity-60 flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {editingModelId !== null ? "Update" : "Upload"}
            </button>
          </div>
        </form>
      </Modal>

      {/* 3D Preview Modal */}
      {previewModel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-6xl mx-4 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <div>
                <h3 className="text-lg font-bold text-slate-800">{previewModel.name}</h3>
                {previewModel.formula && (
                  <p className="text-sm text-slate-500">{previewModel.formula}</p>
                )}
              </div>
              <button
                onClick={() => setPreviewModel(null)}
                className="p-2 hover:bg-slate-100 rounded-lg transition">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="h-[75vh]">
              <MoleculeViewer
                molecules={[
                  {
                    id: previewModel.id,
                    name: previewModel.name,
                    formula: previewModel.formula,
                    atoms_data: previewModel.atoms_data,
                    bonds_data: previewModel.bonds_data,
                  } as APIMolecule,
                ]}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
