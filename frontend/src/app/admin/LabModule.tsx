"use client";

import { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import { Plus, Trash2, FlaskConical, Atom, Loader2, Beaker, Pencil, Sparkles } from "lucide-react";

const ChemistryLab = dynamic(() => import("@/components/ChemistryLab"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-96 text-slate-400 gap-2">
      <Loader2 className="w-5 h-5 animate-spin" /> Loading Virtual Lab…
    </div>
  ),
});

interface ChemicalRow {
  id: number;
  slug: string;
  name: string;
  chemical_type: string;
  color: string;
  hex_color: string;
  formula: string;
  state: string;
  ph_value: number;
}

interface ReactionRow {
  id: number;
  reactant_slugs: string;
  equation: string;
  description: string;
  result_color: string;
  result_hex: string;
  bubbles: boolean;
  precipitate: string | null;
  heat: number | null;
  ph_change: number | null;
  consumes_solids: boolean;
  safety_warning: string | null;
}

const CHEMICAL_TYPES = ["acid", "base", "metal", "salt", "indicator", "neutral"];
const STATES = ["liquid", "solid"];
const PRECIPITATE_OPTIONS = ["", "white", "brown", "blue", "green", "yellow"];
const SUBSCRIPT_TO_ASCII: Record<string, string> = {
  "\u2080": "0",
  "\u2081": "1",
  "\u2082": "2",
  "\u2083": "3",
  "\u2084": "4",
  "\u2085": "5",
  "\u2086": "6",
  "\u2087": "7",
  "\u2088": "8",
  "\u2089": "9",
};

const COMMON_FORMULAS = [
  { formula: "H2O", name: "Water" },
  { formula: "HCl", name: "Hydrochloric Acid" },
  { formula: "H2SO4", name: "Sulfuric Acid" },
  { formula: "HNO3", name: "Nitric Acid" },
  { formula: "CH3COOH", name: "Acetic Acid" },
  { formula: "NaOH", name: "Sodium Hydroxide" },
  { formula: "KOH", name: "Potassium Hydroxide" },
  { formula: "NH4OH", name: "Ammonium Hydroxide" },
  { formula: "NaCl", name: "Sodium Chloride" },
  { formula: "CuSO4", name: "Copper Sulfate" },
  { formula: "AgNO3", name: "Silver Nitrate" },
  { formula: "CaCO3", name: "Calcium Carbonate" },
  { formula: "CO2", name: "Carbon Dioxide" },
  { formula: "O2", name: "Oxygen" },
  { formula: "H2", name: "Hydrogen" },
];

const emptyChemical = {
  slug: "",
  name: "",
  chemical_type: "acid",
  color: "",
  hex_color: "#999999",
  formula: "",
  state: "liquid",
  ph_value: 7,
};

const emptyReaction = {
  reactant_slugs: [] as string[],
  equation: "",
  description: "",
  result_color: "",
  result_hex: "#999999",
  bubbles: false,
  precipitate: "",
  heat: 0,
  ph_change: 7,
  consumes_solids: false,
  safety_warning: "",
};

export function LabModule({ showToast }: { showToast: (m: string) => void }) {
  const [chemicals, setChemicals] = useState<ChemicalRow[]>([]);
  const [reactions, setReactions] = useState<ReactionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"chemicals" | "reactions" | "demo">("chemicals");

  const [showChemForm, setShowChemForm] = useState(false);
  const [chemForm, setChemForm] = useState({ ...emptyChemical });
  const [editingChemicalId, setEditingChemicalId] = useState<number | null>(null);
  const [formulaQuery, setFormulaQuery] = useState("");
  const [showFormulaDropdown, setShowFormulaDropdown] = useState(false);

  const [showRxnForm, setShowRxnForm] = useState(false);
  const [rxnForm, setRxnForm] = useState({ ...emptyReaction });
  const [editingReactionId, setEditingReactionId] = useState<number | null>(null);
  const [aiGeneratingRxn, setAiGeneratingRxn] = useState(false);

  const generateReactionWithAi = async () => {
    if (rxnForm.reactant_slugs.length < 2) {
      showToast("Select at least 2 reactants first");
      return;
    }
    setAiGeneratingRxn(true);
    try {
      const res = await fetch("/api/backend/simulation/reactions/ai-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reactant_slugs: rxnForm.reactant_slugs }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.message || "Failed to generate reaction with AI");
        return;
      }
      setRxnForm((prev) => ({
        ...prev,
        equation: String(data.equation ?? prev.equation),
        description: String(data.description ?? prev.description),
        result_color: String(data.result_color ?? prev.result_color),
        result_hex: String(data.result_hex ?? prev.result_hex),
        bubbles: Boolean(data.bubbles ?? prev.bubbles),
        precipitate: String(data.precipitate ?? ""),
        heat: Number(data.heat ?? 0),
        ph_change: Number(data.ph_change ?? 7),
        consumes_solids: Boolean(data.consumes_solids ?? false),
        safety_warning: String(data.safety_warning ?? ""),
      }));
      showToast("✨ AI populated reaction properties — review before saving!");
    } catch {
      showToast("Error generating reaction with AI");
    } finally {
      setAiGeneratingRxn(false);
    }
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [chemRes, rxnRes] = await Promise.all([
        fetch("/api/backend/simulation/chemicals/all"),
        fetch("/api/backend/simulation/reactions/all"),
      ]);
      const chemData = await chemRes.json();
      const rxnData = await rxnRes.json();
      setChemicals(chemData.chemicals || []);
      setReactions(rxnData.reactions || []);
    } catch {
      showToast("Failed to load lab data");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const renderFormulaWithSubscripts = (formula: string) =>
    formula.split(/(\d+)/).map((chunk, index) =>
      /^\d+$/.test(chunk) ? <sub key={`${chunk}-${index}`}>{chunk}</sub> : <span key={`${chunk}-${index}`}>{chunk}</span>,
    );

  const normalizeFormulaToAscii = (value: string) =>
    value
      .trim()
      .replace(/[\u2080-\u2089]/g, (char) => SUBSCRIPT_TO_ASCII[char] || char)
      .replace(/\s+/g, "");

  const closeChemicalForm = () => {
    setShowChemForm(false);
    setEditingChemicalId(null);
    setChemForm({ ...emptyChemical });
    setFormulaQuery("");
    setShowFormulaDropdown(false);
  };

  const openCreateChemicalForm = () => {
    setShowChemForm((prev) => {
      const next = !prev;
      if (next) {
        setEditingChemicalId(null);
        setChemForm({ ...emptyChemical });
        setFormulaQuery("");
        setShowFormulaDropdown(false);
      }
      return next;
    });
  };

  const formulaSuggestions = (() => {
    const query = normalizeFormulaToAscii(formulaQuery).toLowerCase();
    if (!query) {
      return [];
    }

    const fromChemicals = chemicals.map((c) => ({
      formula: normalizeFormulaToAscii(c.formula),
      name: c.name,
    }));
    const merged = [...COMMON_FORMULAS, ...fromChemicals];
    const seen = new Set<string>();
    const unique = merged.filter((item) => {
      const key = `${item.formula.toLowerCase()}::${item.name.toLowerCase()}`;
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });

    const rank = (formula: string, name: string) => {
      const formulaLc = formula.toLowerCase();
      const nameLc = name.toLowerCase();
      if (formulaLc === query) {
        return 0;
      }
      if (formulaLc.startsWith(query)) {
        return 1;
      }
      if (nameLc.startsWith(query)) {
        return 2;
      }
      if (formulaLc.includes(query)) {
        return 3;
      }
      if (nameLc.includes(query)) {
        return 4;
      }
      return 5;
    };

    return unique
      .filter((item) => {
        const formulaLc = item.formula.toLowerCase();
        const nameLc = item.name.toLowerCase();
        return formulaLc.includes(query) || nameLc.includes(query);
      })
      .sort((a, b) => rank(a.formula, a.name) - rank(b.formula, b.name))
      .slice(0, 7);
  })();

  const saveChemical = async () => {
    const normalizedFormula = normalizeFormulaToAscii(chemForm.formula);

    if (!chemForm.slug || !chemForm.name || !chemForm.formula) {
      showToast("Slug, name, and formula are required");
      return;
    }
    if (normalizedFormula.length > 50) {
      showToast("Formula must be 50 characters or less");
      return;
    }

    const isEdit = editingChemicalId !== null;
    const payload: Record<string, string | number> = {
      name: chemForm.name.trim(),
      chemical_type: chemForm.chemical_type,
      color: chemForm.color.trim(),
      hex_color: chemForm.hex_color.trim(),
      formula: normalizedFormula,
      state: chemForm.state,
      ph_value: chemForm.ph_value,
    };

    if (!isEdit) {
      payload.slug = chemForm.slug.trim();
    }

    try {
      const res = await fetch(
        isEdit ? `/api/backend/simulation/chemicals/${editingChemicalId}` : "/api/backend/simulation/chemicals",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) {
        const err = await res.json();
        showToast(err.message || `Failed to ${isEdit ? "update" : "add"} chemical`);
        return;
      }
      showToast(`Chemical ${isEdit ? "updated" : "added"}!`);
      closeChemicalForm();
      fetchData();
    } catch {
      showToast(`Error ${isEdit ? "updating" : "adding"} chemical`);
    }
  };

  const startEditChemical = async (id: number) => {
    try {
      const res = await fetch(`/api/backend/simulation/chemicals/${id}`);
      if (!res.ok) {
        const err = await res.json();
        showToast(err.message || "Failed to load chemical for edit");
        return;
      }
      const chemical = (await res.json()) as ChemicalRow;
      setChemForm({
        slug: chemical.slug,
        name: chemical.name,
        chemical_type: chemical.chemical_type,
        color: chemical.color || "",
        hex_color: chemical.hex_color || "#999999",
        formula: normalizeFormulaToAscii(chemical.formula),
        state: chemical.state,
        ph_value: Number(chemical.ph_value ?? 7),
      });
      setFormulaQuery(chemical.formula || "");
      setEditingChemicalId(chemical.id);
      setShowChemForm(true);
      setShowFormulaDropdown(false);
    } catch {
      showToast("Error loading chemical for edit");
    }
  };

  const deleteChemical = async (id: number) => {
    try {
      await fetch(`/api/backend/simulation/chemicals/${id}`, {
        method: "DELETE",
        
      });
      showToast("Chemical deleted");
      fetchData();
    } catch {
      showToast("Error deleting chemical");
    }
  };

  const closeReactionForm = () => {
    setShowRxnForm(false);
    setEditingReactionId(null);
    setRxnForm({ ...emptyReaction });
  };

  const openCreateReactionForm = () => {
    setShowRxnForm((prev) => {
      const next = !prev;
      if (next) {
        setEditingReactionId(null);
        setRxnForm({ ...emptyReaction });
      }
      return next;
    });
  };

  const startEditReaction = async (id: number) => {
    try {
      const res = await fetch(`/api/backend/simulation/reactions/${id}`);
      if (!res.ok) {
        const err = await res.json();
        showToast(err.message || "Failed to load reaction for edit");
        return;
      }

      const reaction = (await res.json()) as ReactionRow;
      setRxnForm({
        reactant_slugs: (reaction.reactant_slugs || "").split("+").filter(Boolean),
        equation: reaction.equation || "",
        description: reaction.description || "",
        result_color: reaction.result_color || "",
        result_hex: reaction.result_hex || "#999999",
        bubbles: reaction.bubbles ?? false,
        precipitate: reaction.precipitate || "",
        heat: Number(reaction.heat ?? 0),
        ph_change: Number(reaction.ph_change ?? 7),
        consumes_solids: reaction.consumes_solids ?? false,
        safety_warning: reaction.safety_warning || "",
      });
      setEditingReactionId(id);
      setShowRxnForm(true);
    } catch {
      showToast("Error loading reaction for edit");
    }
  };

  const saveReaction = async () => {
    if (rxnForm.reactant_slugs.length < 2 || !rxnForm.description) {
      showToast("At least 2 reactants and a description are required");
      return;
    }

    const isEdit = editingReactionId !== null;

    try {
      const baseBody = {
        precipitate: rxnForm.precipitate || null,
        heat: rxnForm.heat || null,
        ph_change: rxnForm.ph_change ?? null,
        safety_warning: rxnForm.safety_warning || null,
        equation: rxnForm.equation || null,
        description: rxnForm.description,
        result_color: rxnForm.result_color || null,
        result_hex: rxnForm.result_hex || null,
        bubbles: rxnForm.bubbles,
        consumes_solids: rxnForm.consumes_solids,
      };

      const body = isEdit
        ? baseBody
        : {
            ...baseBody,
            reactant_slugs: rxnForm.reactant_slugs,
          };

      const res = await fetch(
        isEdit ? `/api/backend/simulation/reactions/${editingReactionId}` : "/api/backend/simulation/reactions",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) {
        const err = await res.json();
        showToast(err.message || `Failed to ${isEdit ? "update" : "add"} reaction`);
        return;
      }
      showToast(`Reaction ${isEdit ? "updated" : "added"}!`);
      closeReactionForm();
      fetchData();
    } catch {
      showToast(`Error ${isEdit ? "updating" : "adding"} reaction`);
    }
  };

  const deleteReaction = async (id: number) => {
    try {
      await fetch(`/api/backend/simulation/reactions/${id}`, {
        method: "DELETE",
        
      });
      showToast("Reaction deleted");
      fetchData();
    } catch {
      showToast("Error deleting reaction");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-800">Virtual Lab Manager</h2>
        <div className="flex bg-slate-100 rounded-lg p-1">
          <button
            onClick={() => setTab("chemicals")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition ${
              tab === "chemicals" ? "bg-white shadow text-indigo-600" : "text-slate-500"
            }`}>
            <Atom className="w-4 h-4 inline mr-1" />
            Chemicals ({chemicals.length})
          </button>
          <button
            onClick={() => setTab("reactions")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition ${
              tab === "reactions" ? "bg-white shadow text-indigo-600" : "text-slate-500"
            }`}>
            <FlaskConical className="w-4 h-4 inline mr-1" />
            Reactions ({reactions.length})
          </button>
          <button
            onClick={() => setTab("demo")}
            className={`px-4 py-2 rounded-md text-sm font-medium transition ${
              tab === "demo" ? "bg-white shadow text-indigo-600" : "text-slate-500"
            }`}>
            <Beaker className="w-4 h-4 inline mr-1" />
            Demo Lab
          </button>
        </div>
      </div>

      {/* ───── Chemicals Tab ───── */}
      {tab === "chemicals" && (
        <div className="space-y-4">
          <button
            onClick={openCreateChemicalForm}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium">
            <Plus className="w-4 h-4" /> Add Chemical
          </button>

          {showChemForm && (
            <div className="bg-white border rounded-xl p-6 space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Slug *</label>
                  <input
                    value={chemForm.slug}
                    onChange={(e) => setChemForm({ ...chemForm, slug: e.target.value })}
                    placeholder="e.g. hcl"
                    disabled={editingChemicalId !== null}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                  {editingChemicalId !== null && (
                    <p className="mt-1 text-[0.7rem] text-slate-500">Slug cannot be changed during edit.</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Name *</label>
                  <input
                    value={chemForm.name}
                    onChange={(e) => setChemForm({ ...chemForm, name: e.target.value })}
                    placeholder="Hydrochloric Acid"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Formula *</label>
                  <div className="relative">
                    <input
                      value={chemForm.formula}
                      onChange={(e) => {
                        const value = normalizeFormulaToAscii(e.target.value);
                        setChemForm({ ...chemForm, formula: value });
                        setFormulaQuery(e.target.value);
                        setShowFormulaDropdown(true);
                      }}
                      onFocus={() => setShowFormulaDropdown(true)}
                      onBlur={() => {
                        setTimeout(() => setShowFormulaDropdown(false), 120);
                        setChemForm((prev) => ({ ...prev, formula: normalizeFormulaToAscii(prev.formula) }));
                        setFormulaQuery("");
                      }}
                      placeholder="H2SO4"
                      className="w-full px-3 py-2 border rounded-lg text-sm"
                    />
                    {showFormulaDropdown && formulaSuggestions.length > 0 && (
                      <ul className="absolute z-20 mt-1 w-full bg-white border rounded-lg shadow-lg max-h-48 overflow-auto">
                        {formulaSuggestions.map((item) => (
                          <li
                            key={`${item.formula}-${item.name}`}
                            onClick={() => {
                              setChemForm({ ...chemForm, formula: item.formula });
                              setFormulaQuery("");
                              setShowFormulaDropdown(false);
                            }}
                            className="px-3 py-2 text-sm cursor-pointer hover:bg-indigo-50 flex justify-between items-center">
                            <span className="font-medium text-slate-800">{renderFormulaWithSubscripts(item.formula)}</span>
                            <span className="text-xs text-slate-500">{item.name}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <p className="mt-1 text-[0.7rem] text-slate-500">
                    Preview: <span className="font-medium text-slate-700">{renderFormulaWithSubscripts(chemForm.formula || "-")}</span>
                  </p>
                  <p className="text-[0.7rem] text-slate-500">Store format: ASCII only (e.g. H2SO4).</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Type</label>
                  <select
                    value={chemForm.chemical_type}
                    onChange={(e) => setChemForm({ ...chemForm, chemical_type: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm">
                    {CHEMICAL_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">State</label>
                  <select
                    value={chemForm.state}
                    onChange={(e) => setChemForm({ ...chemForm, state: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm">
                    {STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">pH Value</label>
                  <input
                    type="number"
                    step="0.1"
                    value={chemForm.ph_value}
                    onChange={(e) => setChemForm({ ...chemForm, ph_value: parseFloat(e.target.value) || 7 })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Hex Color</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={chemForm.hex_color}
                      onChange={(e) => setChemForm({ ...chemForm, hex_color: e.target.value })}
                      className="h-9 w-12 border rounded cursor-pointer"
                    />
                    <input
                      value={chemForm.hex_color}
                      onChange={(e) => setChemForm({ ...chemForm, hex_color: e.target.value })}
                      className="flex-1 px-3 py-2 border rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Tailwind Color</label>
                  <input
                    value={chemForm.color}
                    onChange={(e) => setChemForm({ ...chemForm, color: e.target.value })}
                    placeholder="bg-red-500"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <button onClick={saveChemical} className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700">
                  {editingChemicalId !== null ? "Update Chemical" : "Save Chemical"}
                </button>
                <button onClick={closeChemicalForm} className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-300">
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="bg-white border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3 font-medium text-slate-600">Slug</th>
                  <th className="px-4 py-3 font-medium text-slate-600">Name</th>
                  <th className="px-4 py-3 font-medium text-slate-600">Formula</th>
                  <th className="px-4 py-3 font-medium text-slate-600">Type</th>
                  <th className="px-4 py-3 font-medium text-slate-600">State</th>
                  <th className="px-4 py-3 font-medium text-slate-600">pH</th>
                  <th className="px-4 py-3 font-medium text-slate-600">Color</th>
                  <th className="px-4 py-3 font-medium text-slate-600"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {chemicals.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs">{c.slug}</td>
                    <td className="px-4 py-3">{c.name}</td>
                    <td className="px-4 py-3">{renderFormulaWithSubscripts(c.formula)}</td>
                    <td className="px-4 py-3 capitalize">{c.chemical_type}</td>
                    <td className="px-4 py-3 capitalize">{c.state}</td>
                    <td className="px-4 py-3">{c.ph_value}</td>
                    <td className="px-4 py-3">
                      <div className="w-6 h-6 rounded border" style={{ backgroundColor: c.hex_color }} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => startEditChemical(c.id)} className="text-slate-500 hover:text-indigo-700" aria-label={`Edit ${c.name}`}>
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => deleteChemical(c.id)} className="text-red-500 hover:text-red-700" aria-label={`Delete ${c.name}`}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {chemicals.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                      No chemicals yet. Run the seed script or add manually.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ───── Reactions Tab ───── */}
      {tab === "reactions" && (
        <div className="space-y-4">
          <button
            onClick={openCreateReactionForm}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium">
            <Plus className="w-4 h-4" /> Add Reaction
          </button>

          {showRxnForm && (
            <div className="bg-white border rounded-xl p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Reactant Slugs * (select from chemicals)
                  </label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {rxnForm.reactant_slugs.map((slug, i) => (
                      <span key={i} className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded text-xs font-medium flex items-center gap-1">
                        {slug}
                        <button
                          disabled={editingReactionId !== null}
                          onClick={() => setRxnForm({
                            ...rxnForm,
                            reactant_slugs: rxnForm.reactant_slugs.filter((_, idx) => idx !== i),
                          })}
                          className="text-indigo-400 hover:text-red-500 disabled:opacity-50">&times;</button>
                      </span>
                    ))}
                  </div>
                  {editingReactionId !== null && (
                    <p className="text-[0.7rem] text-slate-500 mb-2">Reactants are locked during edit.</p>
                  )}
                  <select
                    value=""
                    disabled={editingReactionId !== null}
                    onChange={(e) => {
                      if (e.target.value && !rxnForm.reactant_slugs.includes(e.target.value)) {
                        setRxnForm({
                          ...rxnForm,
                          reactant_slugs: [...rxnForm.reactant_slugs, e.target.value],
                        });
                      }
                    }}
                    className="w-full px-3 py-2 border rounded-lg text-sm">
                    <option value="">Select a chemical...</option>
                    {chemicals.map((c) => (
                      <option key={c.slug} value={c.slug}>{c.slug} — {c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Equation</label>
                  <input
                    value={rxnForm.equation}
                    onChange={(e) => setRxnForm({ ...rxnForm, equation: e.target.value })}
                    placeholder="HCl + NaOH → NaCl + H₂O"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Description *</label>
                  <input
                    value={rxnForm.description}
                    onChange={(e) => setRxnForm({ ...rxnForm, description: e.target.value })}
                    placeholder="Neutralization reaction..."
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Result Hex Color</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={rxnForm.result_hex}
                      onChange={(e) => setRxnForm({ ...rxnForm, result_hex: e.target.value })}
                      className="h-9 w-12 border rounded cursor-pointer"
                    />
                    <input
                      value={rxnForm.result_hex}
                      onChange={(e) => setRxnForm({ ...rxnForm, result_hex: e.target.value })}
                      className="flex-1 px-3 py-2 border rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Tailwind Color Class</label>
                  <input
                    value={rxnForm.result_color}
                    onChange={(e) => setRxnForm({ ...rxnForm, result_color: e.target.value })}
                    placeholder="bg-green-100"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Precipitate</label>
                  <select
                    value={rxnForm.precipitate}
                    onChange={(e) => setRxnForm({ ...rxnForm, precipitate: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm">
                    {PRECIPITATE_OPTIONS.map((p) => (
                      <option key={p} value={p}>{p || "None"}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Heat (°C increase)</label>
                  <input
                    type="number"
                    value={rxnForm.heat}
                    onChange={(e) => setRxnForm({ ...rxnForm, heat: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">pH Change</label>
                  <input
                    type="number"
                    step="0.1"
                    value={rxnForm.ph_change}
                    onChange={(e) => setRxnForm({ ...rxnForm, ph_change: parseFloat(e.target.value) || 7 })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
                <div className="flex items-center gap-6 pt-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={rxnForm.bubbles}
                      onChange={(e) => setRxnForm({ ...rxnForm, bubbles: e.target.checked })}
                      className="rounded"
                    />
                    Bubbles
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={rxnForm.consumes_solids}
                      onChange={(e) => setRxnForm({ ...rxnForm, consumes_solids: e.target.checked })}
                      className="rounded"
                    />
                    Consumes Solids
                  </label>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Safety Warning</label>
                  <input
                    value={rxnForm.safety_warning}
                    onChange={(e) => setRxnForm({ ...rxnForm, safety_warning: e.target.value })}
                    placeholder="Optional warning text"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={generateReactionWithAi}
                  disabled={rxnForm.reactant_slugs.length < 2 || aiGeneratingRxn}
                  className="px-4 py-2 bg-violet-50 text-violet-700 border border-violet-200 rounded-lg text-sm font-medium hover:bg-violet-100 disabled:opacity-50 flex items-center gap-1.5">
                  {aiGeneratingRxn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  {aiGeneratingRxn ? "Generating..." : "Generate with AI"}
                </button>
                <button onClick={saveReaction} className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700">
                  {editingReactionId !== null ? "Update Reaction" : "Save Reaction"}
                </button>
                <button onClick={closeReactionForm} className="px-4 py-2 bg-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-300">
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="bg-white border rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left">
                <tr>
                  <th className="px-4 py-3 font-medium text-slate-600">Reactants</th>
                  <th className="px-4 py-3 font-medium text-slate-600">Equation</th>
                  <th className="px-4 py-3 font-medium text-slate-600 hidden lg:table-cell">Description</th>
                  <th className="px-4 py-3 font-medium text-slate-600">Effects</th>
                  <th className="px-4 py-3 font-medium text-slate-600"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {reactions.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs">{r.reactant_slugs}</td>
                    <td className="px-4 py-3 text-xs">{r.equation || "—"}</td>
                    <td className="px-4 py-3 text-xs hidden lg:table-cell max-w-xs truncate">{r.description}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-wrap">
                        {r.bubbles && <span className="px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded text-[0.6rem]">bubbles</span>}
                        {r.precipitate && <span className="px-1.5 py-0.5 bg-amber-100 text-amber-700 rounded text-[0.6rem]">{r.precipitate}</span>}
                        {r.heat && <span className="px-1.5 py-0.5 bg-red-100 text-red-700 rounded text-[0.6rem]">{r.heat}°C</span>}
                        {r.safety_warning && <span className="px-1.5 py-0.5 bg-red-100 text-red-700 rounded text-[0.6rem]">warning</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button onClick={() => startEditReaction(r.id)} className="text-slate-500 hover:text-indigo-700" aria-label={`Edit reaction ${r.reactant_slugs}`}>
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => deleteReaction(r.id)} className="text-red-500 hover:text-red-700" aria-label={`Delete reaction ${r.reactant_slugs}`}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {reactions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      No reactions yet. Run the seed script or add manually.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* ───── Demo Lab Tab ───── */}
      {tab === "demo" && (
        <div className="bg-white border rounded-xl overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b">
            <p className="text-sm text-slate-600">
              Interactive demo — drag chemicals into the beaker to demonstrate reactions, observe temperature changes, pH levels, and visual effects.
            </p>
          </div>
          <ChemistryLab />
        </div>
      )}
    </div>
  );
}
