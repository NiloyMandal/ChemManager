"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import {
  RotateCcw,
  FlaskConical,
  AlertTriangle,
  Beaker,
  Glasses,
  ShieldAlert,
  Droplets,
  Loader2,
  Sparkles,
  X,
  Flame,
  FileDown,
  Box,
  TestTube2,
  ShieldCheck,
  RefreshCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/lib/ui";
import Thermometer from "./lab/Thermometer";
import PHMeter from "./lab/PHMeter";
import TitrationLab from "./lab/TitrationLab";
import MoleculePreviewModal from "./lab/MoleculePreviewModal";
import { BeakerVesselSVG, ReagentBottleIcon } from "./lab/LabGlassware";
import {
  playPourSound,
  playFizzSound,
  playPopSound,
} from "@/lib/chemistry/labAudio";
import { MOLECULES } from "./molecularData";
import type { APIMolecule } from "@/lib/chemistry/molecule3dEngine";
import { saveStudio3DMolecule } from "@/lib/chemistry/molecule3dEngine";
import {
  Chemical,
  ReactionResult,
  getReactionKey,
  mixColors,
  calculatePH,
  getIndicatorReaction,
} from "@/data/reaction-database";
import {
  type BeakerEntry,
  calculateStoichiometry,
  detectFlameTest,
  runLitmusTest,
  runSplintTest,
  checkThermalEffect,
  generateLabReportMarkdown,
  formulaContainsElement,
  findMatching3DMoleculeKey,
} from "@/lib/chemistry/labEngine";

type LabMode = "sandbox" | "titration";
type BurnerSetting = "off" | "low" | "high";

export default function ChemistryLab() {
  const router = useRouter();
  const { status: sessionStatus } = useSession();

  const [labMode, setLabMode] = useState<LabMode>("sandbox");
  const [elementFilter, setElementFilter] = useState<string | null>(null);

  const [chemicals, setChemicals] = useState<Chemical[]>([]);
  const [reactionDatabase, setReactionDatabase] = useState<
    Record<string, ReactionResult>
  >({});
  const [loading, setLoading] = useState(true);

  const [beakerEntries, setBeakerEntries] = useState<BeakerEntry[]>([]);
  const beakerContents = useMemo(
    () => beakerEntries.map((e) => e.chemical),
    [beakerEntries],
  );

  const [pourVolumeMl, setPourVolumeMl] = useState<number>(50);
  const [pourMolarity, setPourMolarity] = useState<number>(0.5);

  const [reactionResult, setReactionResult] = useState<ReactionResult | null>(
    null,
  );
  const [temperature, setTemperature] = useState(25);
  const [phValue, setPHValue] = useState(7);
  const [safetyWarning, setSafetyWarning] = useState<string | null>(null);
  const [safetyScore, setSafetyScore] = useState(100);
  const [consumedSolids, setConsumedSolids] = useState<string[]>([]);

  const [burner, setBurner] = useState<BurnerSetting>("off");
  const [stirrerOn, setStirrerOn] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(false);
  const [lastPourColor, setLastPourColor] = useState<string | undefined>(undefined);

  const [qualTestResult, setQualTestResult] = useState<{
    title: string;
    detail: string;
    hex?: string;
  } | null>(null);
  const [observationLog, setObservationLog] = useState<string[]>([]);

  const [preview3DMolecule, setPreview3DMolecule] =
    useState<APIMolecule | null>(null);
  const [preview3DKey, setPreview3DKey] = useState<string | null>(null);

  const [aiExplanation, setAiExplanation] = useState<{
    summary: string;
    balanced_equation?: string;
    reaction_type?: string;
    mechanism_steps?: string[];
    safety_notes?: string[];
    predicted_outcome?: string;
  } | null>(null);
  const [aiExplaining, setAiExplaining] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const [isPouring, setIsPouring] = useState(false);
  const [ppe, setPpe] = useState({
    goggles: false,
    gloves: false,
    apron: false,
  });

  const BEAKER_CAPACITY = 500;

  // Read optional ?element= handoff from Periodic Table safely in client effect
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const el = params.get("element");
    if (el) setElementFilter(el.trim());
  }, []);

  const filteredChemicals = useMemo(() => {
    if (!elementFilter) return chemicals;
    return chemicals.filter(
      (c) =>
        formulaContainsElement(c.formula, elementFilter) ||
        c.id.toLowerCase() === elementFilter.toLowerCase(),
    );
  }, [chemicals, elementFilter]);

  const stoichiometry = useMemo(
    () => calculateStoichiometry(beakerEntries),
    [beakerEntries],
  );

  const volume = stoichiometry.totalVolumeMl;

  const thermalEffect = useMemo(
    () => checkThermalEffect(beakerContents, temperature),
    [beakerContents, temperature],
  );

  const handleExplainWithAi = async () => {
    if (beakerContents.length === 0) return;
    setAiExplaining(true);
    setAiError(null);
    try {
      const reactants = Array.from(
        new Set(beakerContents.map((c) => `${c.name} (${c.formula})`)),
      );
      const res = await fetch("/api/backend/simulation/ai-explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reactants,
          equation: reactionResult?.equation || "",
          description: reactionResult?.description || "",
          ph: phValue,
          temperature,
          safety_warning: reactionResult?.safetyWarning || "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message ?? "Failed to explain reaction");
      }
      setAiExplanation(data);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Failed to explain reaction",
      );
    } finally {
      setAiExplaining(false);
    }
  };

  // Fetch chemicals and reactions from backend
  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (sessionStatus !== "authenticated") {
      setLoading(false);
      return;
    }

    Promise.all([
      fetch("/api/backend/simulation/chemicals/all").then((r) => r.json()),
      fetch("/api/backend/simulation/reactions/all").then((r) => r.json()),
    ])
      .then(([chemData, rxnData]) => {
        const mappedChemicals: Chemical[] = (chemData.chemicals || []).map(
          (c: Record<string, unknown>) => ({
            id: c.slug as string,
            name: c.name as string,
            type: c.chemical_type as Chemical["type"],
            color: (c.color as string) || "bg-slate-200",
            hexColor: (c.hex_color as string) || "#e2e8f0",
            formula: c.formula as string,
            state: (c.state as Chemical["state"]) || "liquid",
            phValue: (c.ph_value as number) ?? 7,
          }),
        );
        setChemicals(mappedChemicals);

        const db: Record<string, ReactionResult> = {};
        for (const r of rxnData.reactions || []) {
          db[r.reactant_slugs] = {
            equation: r.equation || undefined,
            description: r.description,
            resultColor: r.result_color || undefined,
            resultHex: r.result_hex || undefined,
            bubbles: r.bubbles || undefined,
            precipitate: r.precipitate || undefined,
            heat: r.heat || undefined,
            phChange: r.ph_change ?? undefined,
            consumesSolids: r.consumes_solids || undefined,
            safetyWarning: r.safety_warning || undefined,
          };
        }
        setReactionDatabase(db);
      })
      .finally(() => setLoading(false));
  }, [sessionStatus]);

  const renderFormulaWithSubscripts = (formula: string) =>
    formula.split(/(\d+)/).map((chunk, index) =>
      /^\d+$/.test(chunk) ? (
        <sub key={`${chunk}-${index}`}>{chunk}</sub>
      ) : (
        <span key={`${chunk}-${index}`}>{chunk}</span>
      ),
    );

  const currentColor = useMemo(() => {
    if (thermalEffect.resultHex) return thermalEffect.resultHex;
    if (reactionResult?.resultHex) return reactionResult.resultHex;
    const hexColors = beakerContents.map((c) => c.hexColor);
    return mixColors(hexColors);
  }, [beakerContents, reactionResult, thermalEffect.resultHex]);

  // Thermal simulation loop for Bunsen burner + cooling
  useEffect(() => {
    const targetTemp = burner === "high" ? 100 : burner === "low" ? 65 : 25;
    if (temperature === targetTemp) return;

    const timer = setInterval(() => {
      setTemperature((prev) => {
        if (prev < targetTemp) return Math.min(prev + 2, targetTemp);
        if (prev > targetTemp) return Math.max(prev - 1, targetTemp);
        return prev;
      });
    }, 450);
    return () => clearInterval(timer);
  }, [burner, temperature]);

  useEffect(() => {
    if (safetyWarning) {
      const timer = setTimeout(() => setSafetyWarning(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [safetyWarning]);

  const appendLog = useCallback((entry: string) => {
    setObservationLog((prev) => [entry, ...prev].slice(0, 12));
  }, []);

  const checkReaction = useCallback(
    (entries: BeakerEntry[]) => {
      const contents = entries.map((e) => e.chemical);
      const ids = contents.map((c) => c.id);
      const reactionKey = getReactionKey(ids, reactionDatabase, chemicals);
      const reaction = reactionDatabase[reactionKey];
      const nextStoich = calculateStoichiometry(entries);

      if (reaction) {
        setReactionResult(reaction);
        if (sfxEnabled && reaction.bubbles) playFizzSound();
        appendLog(
          `Reaction: ${reaction.equation ?? reaction.description}`,
        );

        if (reaction.heat) {
          setTemperature((prev) => Math.min(prev + reaction.heat!, 100));
        }

        if (reaction.phChange !== undefined) {
          setPHValue(reaction.phChange);
        } else {
          setPHValue(nextStoich.weightedPH);
        }

        if (reaction.consumesSolids) {
          const solidIds = contents
            .filter((c) => c.state === "solid")
            .map((c) => c.id);
          setTimeout(() => setConsumedSolids(solidIds), 2000);
        }

        if (reaction.safetyWarning && !ppe.goggles) {
          setSafetyWarning(reaction.safetyWarning);
          setSafetyScore((s) => Math.max(0, s - 25));
        }
      } else {
        const indicatorResult = getIndicatorReaction(contents);
        if (indicatorResult) {
          setReactionResult(indicatorResult);
          setPHValue(indicatorResult.phChange ?? nextStoich.weightedPH);
          appendLog(indicatorResult.description);
        } else {
          setReactionResult({
            description: "Mixed cleanly. No spontaneous reaction observed.",
          });
          setPHValue(
            entries.length > 0 ? nextStoich.weightedPH : calculatePH(contents),
          );
        }
      }
    },
    [reactionDatabase, chemicals, ppe.goggles, appendLog, sfxEnabled],
  );

  const addChemicalToBeaker = (chemical: Chemical) => {
    if (volume + pourVolumeMl > BEAKER_CAPACITY) {
      setSafetyWarning(
        `Beaker would overflow (${volume + pourVolumeMl} / ${BEAKER_CAPACITY} mL). Empty beaker or lower pour volume.`,
      );
      return;
    }

    setIsPouring(true);
    setLastPourColor(chemical.hexColor);
    setTimeout(() => setIsPouring(false), 750);
    if (sfxEnabled) playPourSound();

    let penalty = 0;
    let warning: string | null = null;

    if (
      (chemical.id === "k" || chemical.id === "na") &&
      beakerContents.some((c) => c.id === "water") &&
      !ppe.goggles
    ) {
      warning =
        "EYES AT RISK! Alkali metals react explosively in water. Wear safety goggles!";
      penalty += 30;
    }

    if (
      (chemical.type === "acid" || chemical.type === "base") &&
      (!ppe.gloves || !ppe.apron)
    ) {
      penalty += 15;
      appendLog(
        `Safety note: Added corrosive ${chemical.name} without full gloves & apron (-15% safety).`,
      );
    }

    if (penalty > 0) {
      setSafetyScore((s) => Math.max(0, s - penalty));
    }
    if (warning) setSafetyWarning(warning);

    const newEntries: BeakerEntry[] = [
      ...beakerEntries,
      { chemical, volumeMl: pourVolumeMl, molarity: pourMolarity },
    ];
    setBeakerEntries(newEntries);
    appendLog(
      `Added ${pourVolumeMl} mL of ${pourMolarity} M ${chemical.name} (${chemical.formula}).`,
    );
    checkReaction(newEntries);
  };

  const handleDrop = (e: React.DragEvent, chemical: Chemical) => {
    e.preventDefault();
    addChemicalToBeaker(chemical);
  };

  const clearBeaker = () => {
    setBeakerEntries([]);
    setReactionResult(null);
    setTemperature(25);
    setPHValue(7);
    setSafetyWarning(null);
    setConsumedSolids([]);
    setBurner("off");
    setStirrerOn(false);
    setQualTestResult(null);
    setObservationLog([]);
    setSafetyScore(100);
    setAiExplanation(null);
    setAiError(null);
  };

  const handleRunFlameTest = () => {
    const out = detectFlameTest(beakerContents);
    setQualTestResult({
      title: `Flame Test — ${out.label}`,
      detail: out.detail,
      hex: out.hex,
    });
    appendLog(`Flame Test: ${out.label} (${out.detail})`);
  };

  const handleRunLitmusTest = () => {
    const out = runLitmusTest(phValue);
    setQualTestResult({
      title: `Litmus Paper Test (pH ${phValue.toFixed(1)})`,
      detail: `${out.summary} (Red paper: ${out.redPaper}; Blue paper: ${out.bluePaper})`,
    });
    appendLog(`Litmus Test: ${out.summary}`);
  };

  const handleRunSplintTest = () => {
    const out = runSplintTest(beakerContents, reactionResult);
    setQualTestResult({
      title: `Splint Gas Test — ${out.outcome}`,
      detail: out.summary,
    });
    if (sfxEnabled && out.gas.includes("H")) playPopSound();
    appendLog(`Splint Test: ${out.summary}`);
  };

  const handleExportReport = () => {
    const md = generateLabReportMarkdown({
      entries: beakerEntries,
      equation: reactionResult?.equation,
      description: reactionResult?.description,
      temperature,
      phValue,
      safetyScore,
      observations: observationLog,
    });
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "chemmanager-lab-report.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  const open3DForChemical = (nameOrFormula: string) => {
    const key = findMatching3DMoleculeKey(nameOrFormula);
    if (!key || !MOLECULES[key]) return;
    const mol = MOLECULES[key];
    setPreview3DKey(key);
    setPreview3DMolecule({
      id: Date.now(),
      name: mol.name,
      formula: mol.formula,
      description: mol.description,
      atoms_data: mol.atoms,
      bonds_data: mol.bonds,
      torsion: mol.torsion,
    });
  };

  const visibleSolids = beakerContents.filter(
    (c) => c.state === "solid" && !consumedSolids.includes(c.id),
  );

  return (
    <div className="flex flex-col min-h-screen lg:h-screen p-3 lg:p-5 gap-3 font-sans text-slate-900 relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900">
      {loading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-12 h-12 text-indigo-400 animate-spin" />
            <p className="text-slate-300 text-lg font-medium">Loading Lab...</p>
          </div>
        </div>
      )}
      {!loading && sessionStatus !== "authenticated" && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm">
          <p className="text-slate-300 text-lg font-medium">
            Please sign in to access the lab.
          </p>
        </div>
      )}

      {/* Top Mode Bar */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl px-4 py-2.5 text-slate-100">
        <div className="flex items-center gap-3">
          <Beaker className="w-6 h-6 text-indigo-400" />
          <div>
            <h1 className="text-base lg:text-lg font-bold leading-tight">
              Virtual Chemistry Lab
            </h1>
            <p className="text-[11px] text-slate-400">
              Drag or click reagents · Titration · Thermal &amp; Qualitative Tests
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-slate-950/60 p-1 rounded-xl border border-white/10">
            <button
              type="button"
              onClick={() => setLabMode("sandbox")}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-bold transition-colors",
                labMode === "sandbox"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-white",
              )}>
              Sandbox Bench
            </button>
            <button
              type="button"
              onClick={() => setLabMode("titration")}
              className={cn(
                "px-3 py-1 rounded-lg text-xs font-bold transition-colors",
                labMode === "titration"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-400 hover:text-white",
              )}>
              Titration Lab
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSfxEnabled((v) => !v)}
            className={cn(
              "px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1 transition-colors",
              sfxEnabled
                ? "bg-sky-500/20 border-sky-400 text-sky-200"
                : "bg-slate-950/50 border-white/10 text-slate-400 hover:text-white",
            )}
            title="Toggle synthesized lab sound effects">
            {sfxEnabled ? (
              <Volume2 className="w-3.5 h-3.5" />
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
            SFX
          </button>

          <span
            className={cn(
              "px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1 border",
              safetyScore >= 85
                ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                : "bg-amber-500/20 border-amber-500/40 text-amber-300",
            )}>
            <ShieldCheck className="w-3.5 h-3.5" /> Safety {safetyScore}%
          </span>
        </div>
      </div>

      {/* Main Content */}
      {labMode === "titration" ? (
        <div className="relative z-10 flex-1 min-h-0">
          <TitrationLab />
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row flex-1 gap-4 min-h-0 relative z-10">
          {/* Safety Accident Modal */}
          <AnimatePresence>
            {safetyWarning && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-red-900/40 backdrop-blur-[2px]"
                onClick={() => setSafetyWarning(null)}>
                <motion.div
                  className="bg-white p-8 rounded-3xl shadow-2xl max-w-md text-center border-4 border-red-500 relative z-10"
                  initial={{ scale: 0.8, rotate: -5 }}
                  animate={{
                    scale: 1,
                    rotate: 0,
                    transition: { type: "spring", bounce: 0.5 },
                  }}>
                  <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <AlertTriangle className="w-10 h-10 text-red-600" />
                  </div>
                  <h2 className="text-3xl font-black text-red-700 mb-2 uppercase tracking-wide">
                    Accident!
                  </h2>
                  <p className="text-slate-800 text-lg font-medium">
                    {safetyWarning}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSafetyWarning(null)}
                    className="mt-8 px-8 py-3 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 shadow-lg transition-all">
                    Acknowledge &amp; Continue
                  </button>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Left Sidebar: PPE + Pour Controls + Chemical Shelf */}
          <div className="lg:w-80 shrink-0 flex flex-col gap-3 min-h-0">
            {/* PPE Toolbar */}
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl border border-white/10 p-3">
              <h3 className="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-2">
                Safety Gear (PPE)
              </h3>
              <div className="flex justify-between gap-2">
                {[
                  { id: "goggles", icon: Glasses, label: "Goggles" },
                  { id: "gloves", icon: Droplets, label: "Gloves" },
                  { id: "apron", icon: ShieldAlert, label: "Apron" },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setPpe((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id as keyof typeof ppe],
                      }))
                    }
                    aria-label={`Toggle ${item.label} ${ppe[item.id as keyof typeof ppe] ? "off" : "on"}`}
                    className={cn(
                      "flex-1 flex flex-col items-center gap-1 p-2 rounded-xl border-2 transition-all",
                      ppe[item.id as keyof typeof ppe]
                        ? "border-green-500 bg-green-500/20 text-green-300"
                        : "border-white/10 bg-white/5 text-slate-400 hover:border-white/20",
                    )}>
                    <item.icon className="w-4 h-4" />
                    <span className="text-[0.6rem] font-bold uppercase">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Stoichiometry Pour Controls */}
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl border border-white/10 p-3 grid grid-cols-2 gap-2 text-xs text-slate-200">
              <label className="block">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Pour Volume
                </span>
                <select
                  value={pourVolumeMl}
                  onChange={(e) => setPourVolumeMl(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-900/90 border border-white/15 text-slate-100">
                  {[25, 50, 100].map((v) => (
                    <option key={v} value={v}>
                      {v} mL
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">
                  Concentration
                </span>
                <select
                  value={pourMolarity}
                  onChange={(e) => setPourMolarity(Number(e.target.value))}
                  className="w-full px-2 py-1.5 rounded-lg bg-slate-900/90 border border-white/15 text-slate-100">
                  {[0.1, 0.5, 1.0].map((m) => (
                    <option key={m} value={m}>
                      {m} M
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Chemical Shelf */}
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl shadow-xl p-3.5 border border-white/10 overflow-y-auto flex-1">
              <div className="flex items-center justify-between gap-2 mb-2">
                <h2 className="text-sm lg:text-base font-bold flex items-center gap-2 text-slate-100">
                  <FlaskConical className="w-4 h-4 text-indigo-400" />
                  Chemical Shelf
                </h2>
                <span className="text-[10px] text-slate-400">
                  Drag or click
                </span>
              </div>

              {elementFilter && (
                <div className="mb-2.5 px-2.5 py-1.5 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 text-xs flex items-center justify-between">
                  <span>Showing chemicals with {elementFilter}</span>
                  <button
                    type="button"
                    onClick={() => setElementFilter(null)}
                    className="p-0.5 rounded hover:bg-white/10">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
                {filteredChemicals.map((chem) => {
                  const has3D =
                    findMatching3DMoleculeKey(chem.name) ||
                    findMatching3DMoleculeKey(chem.formula);
                  return (
                    <div
                      key={chem.id}
                      draggable
                      onClick={() => addChemicalToBeaker(chem)}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("chemical", JSON.stringify(chem));
                      }}
                      className={cn(
                        "p-2 rounded-xl cursor-pointer hover:shadow-md transition-all border border-white/10 flex items-center gap-2.5 group",
                        "bg-white/5 hover:bg-white/10",
                        chem.id === "k" &&
                          "border-red-500/30 bg-red-500/10 hover:bg-red-500/20",
                      )}>
                      <ReagentBottleIcon
                        type={chem.type}
                        hexColor={chem.hexColor}
                        state={chem.state}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-xs lg:text-sm text-slate-200 truncate">
                          {chem.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          <span className="font-mono font-semibold text-slate-300 mr-1.5">
                            {renderFormulaWithSubscripts(chem.formula)}
                          </span>
                          <span className="capitalize">{chem.type}</span>
                        </p>
                      </div>
                      {has3D && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            open3DForChemical(chem.name || chem.formula);
                          }}
                          title="Inspect 3D Molecule"
                          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-blue-600 text-slate-300 hover:text-white shrink-0">
                          <Box className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Center Main Lab Area */}
          <div className="flex-1 bg-slate-900/65 rounded-2xl shadow-2xl p-4 lg:p-5 border border-white/10 relative overflow-y-auto flex flex-col justify-between gap-4">
            {/* Top Action Row */}
            <div className="flex flex-wrap justify-between items-center gap-3 z-20">
              <div className="flex items-center gap-4">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                    Volume
                  </span>
                  <span
                    className={cn(
                      "text-xl font-mono font-bold",
                      volume > 400 ? "text-orange-400" : "text-slate-100",
                    )}>
                    {volume} <span className="text-xs text-slate-400">mL</span>
                  </span>
                </div>

                {/* Bunsen Burner */}
                <div className="flex items-center gap-1 bg-slate-950/70 border border-white/10 rounded-xl p-1 text-xs">
                  <Flame
                    className={cn(
                      "w-4 h-4 ml-1",
                      burner === "off"
                        ? "text-slate-500"
                        : burner === "low"
                          ? "text-sky-400"
                          : "text-orange-400",
                    )}
                  />
                  {(["off", "low", "high"] as BurnerSetting[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setBurner(mode)}
                      className={cn(
                        "px-2 py-1 rounded-lg font-semibold capitalize",
                        burner === mode
                          ? "bg-orange-600 text-white"
                          : "text-slate-400 hover:text-white",
                      )}>
                      {mode}
                    </button>
                  ))}
                </div>

                {/* Magnetic Stirrer */}
                <button
                  type="button"
                  onClick={() => setStirrerOn((s) => !s)}
                  className={cn(
                    "px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5",
                    stirrerOn
                      ? "bg-cyan-500/20 border-cyan-400 text-cyan-200"
                      : "bg-slate-950/70 border-white/10 text-slate-400 hover:text-white",
                  )}>
                  <RefreshCw
                    className={cn("w-3.5 h-3.5", stirrerOn && "animate-spin")}
                  />
                  Stirrer
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExplainWithAi}
                  disabled={beakerContents.length === 0 || aiExplaining}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold">
                  {aiExplaining ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {aiExplaining ? "Analyzing..." : "Explain with AI"}
                </button>

                <button
                  type="button"
                  onClick={handleExportReport}
                  disabled={beakerEntries.length === 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-lg text-xs font-semibold">
                  <FileDown className="w-3.5 h-3.5" /> Report
                </button>

                <button
                  type="button"
                  onClick={clearBeaker}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold">
                  <RotateCcw className="w-3.5 h-3.5" /> Reset
                </button>
              </div>
            </div>

            {/* Qualitative Test Strip + Outcome Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 z-20">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleRunFlameTest}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 text-xs font-semibold flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5" /> Flame Test
                </button>
                <button
                  type="button"
                  onClick={handleRunLitmusTest}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 text-xs font-semibold flex items-center gap-1.5">
                  <TestTube2 className="w-3.5 h-3.5" /> Litmus Paper
                </button>
                <button
                  type="button"
                  onClick={handleRunSplintTest}
                  className="px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Splint Test
                </button>
              </div>

              {stoichiometry.limitingNote && (
                <p className="text-[11px] text-cyan-200 bg-cyan-950/60 border border-cyan-500/30 px-2.5 py-1 rounded-lg">
                  {stoichiometry.limitingNote}
                </p>
              )}
            </div>

            {qualTestResult && (
              <div className="z-20 bg-slate-950/85 border border-amber-400/40 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  {qualTestResult.hex && (
                    <span
                      className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                      style={{ backgroundColor: qualTestResult.hex }}
                    />
                  )}
                  <div>
                    <p className="font-bold text-amber-200">
                      {qualTestResult.title}
                    </p>
                    <p className="text-slate-300">{qualTestResult.detail}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setQualTestResult(null)}
                  className="p-1 text-slate-400 hover:text-white">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* AI Explanation Box */}
            {(aiExplanation || aiError) && (
              <div className="z-20 w-full bg-slate-950/90 border border-violet-500/40 rounded-2xl p-4 text-left text-slate-100 shadow-2xl">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> AI Reaction Tutor
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAiExplanation(null);
                      setAiError(null);
                    }}
                    aria-label="Close AI explanation"
                    className="p-1 rounded hover:bg-white/10 text-slate-400">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {aiError ? (
                  <p className="text-xs text-red-300">{aiError}</p>
                ) : aiExplanation ? (
                  <div className="space-y-2 text-xs lg:text-sm">
                    {(aiExplanation.balanced_equation ||
                      aiExplanation.reaction_type) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {aiExplanation.reaction_type && (
                          <span className="px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-200 text-xs font-bold">
                            {aiExplanation.reaction_type}
                          </span>
                        )}
                        {aiExplanation.balanced_equation && (
                          <span className="font-mono text-indigo-200 font-semibold">
                            {aiExplanation.balanced_equation}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-slate-200 leading-relaxed">
                      {aiExplanation.summary}
                    </p>
                    {aiExplanation.mechanism_steps &&
                      aiExplanation.mechanism_steps.length > 0 && (
                        <ul className="list-disc pl-5 text-slate-300 space-y-0.5">
                          {aiExplanation.mechanism_steps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ul>
                      )}
                  </div>
                ) : null}
              </div>
            )}

            {/* Reaction Banner */}
            <AnimatePresence mode="wait">
              {reactionResult && reactionResult.equation && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="bg-white/95 backdrop-blur-md p-3.5 rounded-xl shadow-lg border border-slate-200 text-center max-w-xl mx-auto w-full">
                  <p className="text-sm lg:text-base font-bold text-indigo-700 font-mono">
                    {reactionResult.equation}
                  </p>
                  <p className="text-slate-700 text-xs lg:text-sm mt-0.5">
                    {reactionResult.description}
                  </p>
                  {thermalEffect.description && (
                    <p className="text-orange-600 text-xs font-semibold mt-1">
                      {thermalEffect.description}
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Lab Bench Row */}
            <div className="flex-1 flex items-end justify-center gap-4 lg:gap-8 py-2">
              <PHMeter phValue={phValue} className="hidden md:block mb-4" />

              <BeakerVesselSVG
                volume={volume}
                capacity={BEAKER_CAPACITY}
                liquidColor={currentColor}
                isPouring={isPouring}
                pourColor={lastPourColor}
                precipitate={reactionResult?.precipitate}
                bubbles={Boolean(
                  reactionResult?.bubbles ||
                    isPouring ||
                    thermalEffect.extraBubbles,
                )}
                visibleSolids={visibleSolids}
                temperature={temperature}
                burner={burner}
                stirrerOn={stirrerOn}
                isExothermic={Boolean(
                  reactionResult?.heat && reactionResult.heat > 20,
                )}
                onDrop={(e) => {
                  try {
                    const chem = JSON.parse(e.dataTransfer.getData("chemical"));
                    if (chem && chem.id && chem.name) {
                      handleDrop(e, chem);
                    }
                  } catch {
                    // Invalid drag payload
                  }
                }}
                onDragOver={(e) => e.preventDefault()}
              />

              <Thermometer temperature={temperature} className="mb-6" />
            </div>

            {/* Beaker Contents Chips + 3D Bridge */}
            <div className="flex gap-2 flex-wrap justify-center">
              {stoichiometry.reagents.map((r) => {
                const matched3D =
                  findMatching3DMoleculeKey(r.name) ||
                  findMatching3DMoleculeKey(r.formula);
                return (
                  <div
                    key={r.id}
                    className="px-2.5 py-1 bg-white/10 rounded-full text-xs text-slate-200 border border-white/15 flex items-center gap-1.5">
                    <span>
                      {r.name} ({r.volumeMl} mL · {r.moles.toFixed(3)} mol)
                    </span>
                    {matched3D && (
                      <button
                        type="button"
                        onClick={() => open3DForChemical(r.name || r.formula)}
                        className="text-blue-300 hover:text-white"
                        title="Open 3D model">
                        <Box className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Phase 4 Lab -> 3D Modal */}
      <MoleculePreviewModal
        molecule={preview3DMolecule}
        onClose={() => {
          setPreview3DMolecule(null);
          setPreview3DKey(null);
        }}
        onOpenFullStudio={() => {
          if (preview3DMolecule) {
            saveStudio3DMolecule(preview3DMolecule);
            setPreview3DMolecule(null);
            router.push(
              preview3DKey
                ? `/student/tools/molecule-viewer?molecule=${encodeURIComponent(preview3DKey)}`
                : "/student/tools/molecule-viewer",
            );
          }
        }}
      />
    </div>
  );
}
