"use client";

import { useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import {
  X,
  Thermometer,
  Droplet,
  Cloud,
  Snowflake,
  Search,
  ArrowLeft,
  GitCompare,
  Trophy,
  EyeOff,
  TrendingUp,
  Flame,
  Box,
  FlaskConical,
  Sparkles,
} from "lucide-react";
import {
  ELEMENTS,
  CATEGORIES,
  Element,
  getElectronegativityRange,
  getAtomicRadiusRange,
} from "@/data/periodic-table-data";
import { MOLECULES } from "@/components/molecularData";
import {
  parseElectronConfig,
  getFirstIonizationEnergy,
  getIonizationEnergyRange,
  getFlameColor,
  compareElements,
} from "@/lib/chemistry/periodicEngine";
import {
  BohrShellDiagram,
  OrbitalBoxDiagram,
  PeriodicTrendChart,
} from "@/components/periodic/ElementVisualizers";
import { cn } from "@/lib/ui";

type ViewMode =
  | "categories"
  | "electronegativity"
  | "atomic-radius"
  | "ionization-energy"
  | "blocks"
  | "state";

interface QuizQuestion {
  targetNumber: number;
  prompt: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  "alkali-metal": "bg-red-100 border-red-300 text-red-900",
  "alkaline-earth": "bg-orange-100 border-orange-300 text-orange-900",
  transition: "bg-blue-100 border-blue-300 text-blue-900",
  "post-transition": "bg-indigo-100 border-indigo-300 text-indigo-900",
  metalloid: "bg-teal-100 border-teal-300 text-teal-900",
  nonmetal: "bg-green-100 border-green-300 text-green-900",
  "polyatomic-nonmetal": "bg-green-100 border-green-300 text-green-900",
  "diatomic-nonmetal": "bg-emerald-100 border-emerald-300 text-emerald-900",
  halogen: "bg-cyan-100 border-cyan-300 text-cyan-900",
  "noble-gas": "bg-purple-100 border-purple-300 text-purple-900",
  lanthanide: "bg-pink-100 border-pink-300 text-pink-900",
  actinide: "bg-rose-100 border-rose-300 text-rose-900",
  unknown: "bg-slate-100 border-slate-300 text-slate-700",
};

const BLOCK_COLORS: Record<"s" | "p" | "d" | "f", string> = {
  s: "bg-rose-100 border-rose-300 text-rose-900",
  p: "bg-amber-100 border-amber-300 text-amber-900",
  d: "bg-sky-100 border-sky-300 text-sky-900",
  f: "bg-emerald-100 border-emerald-300 text-emerald-900",
};

function buildQuizQuestion(seed: number): QuizQuestion {
  const pool = ELEMENTS.filter((e) => e.number <= 54);
  const el = pool[seed % pool.length];
  const variant = seed % 3;
  if (variant === 0) {
    return {
      targetNumber: el.number,
      prompt: `Find the element with electron configuration ${el.electronConfig} (Period ${el.row <= 7 ? el.row : el.row - 3})`,
    };
  }
  if (variant === 1) {
    return {
      targetNumber: el.number,
      prompt: `Click Atomic Number ${el.number} (${el.category.replace("-", " ")})`,
    };
  }
  return {
    targetNumber: el.number,
    prompt: `Locate ${el.name} (${el.category.replace("-", " ")}, mass ~${Math.round(el.mass)} u)`,
  };
}

export default function PeriodicTable() {
  const router = useRouter();

  const [hovered, setHovered] = useState<Element | null>(null);
  const [selected, setSelected] = useState<Element | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("categories");
  const [temperature, setTemperature] = useState(298);
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Compare Mode
  const [compareMode, setCompareMode] = useState(false);
  const [comparePair, setComparePair] = useState<[Element | null, Element | null]>([
    null,
    null,
  ]);

  // Trend Explorer
  const [trendSeries, setTrendSeries] = useState<{
    mode: "period" | "group";
    index: number;
  } | null>(null);

  // Practice Quiz Mode
  const [quizMode, setQuizMode] = useState(false);
  const [hideSymbols, setHideSymbols] = useState(false);
  const [quizSeed, setQuizSeed] = useState(5);
  const [quizScore, setQuizScore] = useState(0);
  const [quizStreak, setQuizStreak] = useState(0);
  const [quizFeedback, setQuizFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const activeElement = selected || hovered;
  const enRange = useMemo(() => getElectronegativityRange(), []);
  const arRange = useMemo(() => getAtomicRadiusRange(), []);
  const ieRange = useMemo(() => getIonizationEnergyRange(), []);

  const elementBlocks = useMemo(() => {
    const map: Record<number, "s" | "p" | "d" | "f"> = {};
    for (const el of ELEMENTS) {
      map[el.number] = parseElectronConfig(el.electronConfig, el.number).block;
    }
    return map;
  }, []);

  const activeParsed = useMemo(() => {
    if (!activeElement) return null;
    return parseElectronConfig(activeElement.electronConfig, activeElement.number);
  }, [activeElement]);

  const activeIonization = useMemo(() => {
    if (!activeElement) return null;
    return getFirstIonizationEnergy(activeElement.number);
  }, [activeElement]);

  const activeFlame = useMemo(() => {
    if (!activeElement) return null;
    return getFlameColor(activeElement.symbol);
  }, [activeElement]);

  const activeRelatedMolecules = useMemo(() => {
    if (!activeElement) return [];
    return Object.entries(MOLECULES)
      .filter(([, mol]) => mol.atoms.some((a) => a.elem === activeElement.symbol))
      .map(([key, mol]) => ({ key, name: mol.name, formula: mol.formula }))
      .slice(0, 6);
  }, [activeElement]);

  const comparisonResult = useMemo(() => {
    if (!comparePair[0] || !comparePair[1]) return null;
    return compareElements(comparePair[0], comparePair[1]);
  }, [comparePair]);

  const quizQuestion = useMemo(() => buildQuizQuestion(quizSeed), [quizSeed]);

  const isMatch = (el: Element) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      el.name.toLowerCase().includes(query) ||
      el.symbol.toLowerCase().includes(query) ||
      el.number.toString().includes(query)
    );
  };

  const getStateAtTemp = (el: Element): "solid" | "liquid" | "gas" => {
    if (!el.meltingPoint || !el.boilingPoint)
      return el.standardState || "solid";
    if (temperature < el.meltingPoint) return "solid";
    if (temperature < el.boilingPoint) return "liquid";
    return "gas";
  };

  const getElementStyle = (el: Element): string => {
    if (searchQuery && !isMatch(el)) {
      return "bg-slate-50 border-slate-100 opacity-20 grayscale";
    }
    if (categoryFilter && el.category !== categoryFilter) {
      return "bg-slate-50 border-slate-100 opacity-30";
    }

    switch (viewMode) {
      case "electronegativity":
      case "atomic-radius":
      case "ionization-energy":
        return "bg-white border-slate-200";
      case "blocks":
        return BLOCK_COLORS[elementBlocks[el.number] ?? "s"];
      case "state": {
        const state = getStateAtTemp(el);
        if (state === "solid")
          return "bg-slate-100 border-slate-300 text-slate-700";
        if (state === "liquid") return "bg-sky-200 border-sky-400 text-sky-900";
        return "bg-rose-100 border-rose-300 text-rose-900";
      }
      default: {
        const key = el.category.replace(/\s+/g, "-").toLowerCase();
        return CATEGORY_COLORS[key] || CATEGORY_COLORS.unknown;
      }
    }
  };

  const getHeatmapStyle = (el: Element): React.CSSProperties => {
    if (
      (searchQuery && !isMatch(el)) ||
      (categoryFilter && el.category !== categoryFilter)
    )
      return {};

    if (viewMode === "electronegativity" && el.electronegativity) {
      const norm =
        (el.electronegativity - enRange.min) / (enRange.max - enRange.min);
      const hue = 240 - norm * 240;
      return {
        backgroundColor: `hsl(${hue}, 85%, 75%)`,
        borderColor: `hsl(${hue}, 85%, 50%)`,
      };
    }
    if (viewMode === "atomic-radius" && el.atomicRadius) {
      const norm =
        (el.atomicRadius - arRange.min) / (arRange.max - arRange.min);
      const hue = 140 - norm * 140;
      return {
        backgroundColor: `hsl(${hue}, 80%, 75%)`,
        borderColor: `hsl(${hue}, 80%, 50%)`,
      };
    }
    if (viewMode === "ionization-energy") {
      const ie = getFirstIonizationEnergy(el.number);
      if (ie !== null) {
        const norm = (ie - ieRange.min) / (ieRange.max - ieRange.min);
        const hue = 45 + norm * 220;
        return {
          backgroundColor: `hsl(${hue}, 82%, 78%)`,
          borderColor: `hsl(${hue}, 82%, 50%)`,
        };
      }
    }
    return {};
  };

  const nextQuizQuestion = useCallback(() => {
    setQuizSeed((s) => (s + 7) % 54);
    setQuizFeedback(null);
  }, []);

  const handleElementClick = (el: Element) => {
    if (quizMode) {
      if (el.number === quizQuestion.targetNumber) {
        setQuizScore((s) => s + 1);
        setQuizStreak((st) => st + 1);
        setQuizFeedback({
          ok: true,
          message: `Correct! That is ${el.name} (${el.symbol}).`,
        });
        try {
          confetti({ particleCount: 55, spread: 55, origin: { y: 0.7 } });
        } catch {
          // Ignore canvas/confetti failures in jsdom
        }
      } else {
        setQuizStreak(0);
        setQuizFeedback({
          ok: false,
          message: `Not quite — you clicked ${el.name} (${el.symbol}, #${el.number}).`,
        });
      }
      return;
    }

    if (compareMode) {
      setComparePair(([first, second]) => {
        if (!first || (first && second)) return [el, null];
        if (first.number === el.number) return [null, null];
        return [first, el];
      });
      return;
    }

    setSelected(selected?.number === el.number ? null : el);
  };

  const getTileMetricLabel = (el: Element): string => {
    if (quizMode && hideSymbols) return "";
    switch (viewMode) {
      case "electronegativity":
        return el.electronegativity ? el.electronegativity.toFixed(2) : "—";
      case "atomic-radius":
        return el.atomicRadius ? `${el.atomicRadius}p` : "—";
      case "ionization-energy": {
        const ie = getFirstIonizationEnergy(el.number);
        return ie ? `${ie}` : "—";
      }
      case "blocks":
        return `${elementBlocks[el.number] ?? "s"}`;
      case "state": {
        const st = getStateAtTemp(el);
        return st === "liquid" ? "Liq" : st === "gas" ? "Gas" : "Sol";
      }
      default:
        return el.mass.toFixed(1);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-900 p-2 md:p-6 rounded-2xl shadow-xl text-slate-900 dark:text-slate-100 overflow-hidden font-sans">
      {/* Header */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            className="p-2 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
            aria-label="Go back">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </button>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-slate-800">
              Smart Periodic Table
            </h1>
            <p className="text-slate-500 text-sm">
              Orbitals, Trends, Bonding Predictor &amp; Studio Links
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2.5 w-full xl:w-auto">
          <div className="relative group flex-grow md:flex-grow-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500" />
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full md:w-44 pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 hover:bg-slate-100 rounded-full"
                aria-label="Clear search">
                <X className="w-3 h-3 text-slate-400" />
              </button>
            )}
          </div>

          <select
            aria-label="Color view mode"
            value={viewMode}
            onChange={(e) => setViewMode(e.target.value as ViewMode)}
            className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none">
            <option value="categories">Categories</option>
            <option value="electronegativity">Electronegativity</option>
            <option value="atomic-radius">Atomic Radius</option>
            <option value="ionization-energy">Ionization Energy</option>
            <option value="blocks">s / p / d / f Blocks</option>
            <option value="state">State at Temp</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setCompareMode((v) => !v);
              setQuizMode(false);
            }}
            className={cn(
              "px-3 py-2 rounded-xl text-sm font-semibold border flex items-center gap-1.5 transition-colors",
              compareMode
                ? "bg-indigo-600 border-indigo-600 text-white"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50",
            )}>
            <GitCompare className="w-4 h-4" /> Compare 2
          </button>

          <button
            type="button"
            onClick={() => {
              setQuizMode((v) => !v);
              setCompareMode(false);
              setQuizFeedback(null);
            }}
            className={cn(
              "px-3 py-2 rounded-xl text-sm font-semibold border flex items-center gap-1.5 transition-colors",
              quizMode
                ? "bg-amber-500 border-amber-500 text-white"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50",
            )}>
            <Trophy className="w-4 h-4" /> Quiz Mode
          </button>

          <button
            type="button"
            onClick={() =>
              setTrendSeries((prev) =>
                prev ? null : { mode: "period", index: 2 },
              )
            }
            className={cn(
              "px-3 py-2 rounded-xl text-sm font-semibold border flex items-center gap-1.5 transition-colors",
              trendSeries
                ? "bg-emerald-600 border-emerald-600 text-white"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50",
            )}>
            <TrendingUp className="w-4 h-4" /> Trends
          </button>

          {viewMode === "state" && (
            <div className="flex items-center gap-3 px-3 py-1.5 bg-white border border-slate-200 rounded-xl">
              <Thermometer className="w-4 h-4 text-orange-500" />
              <input
                type="range"
                min="0"
                max="6000"
                value={temperature}
                onChange={(e) => setTemperature(Number(e.target.value))}
                className="w-24 accent-indigo-600 cursor-pointer"
              />
              <span className="text-xs font-mono font-bold text-slate-700 w-14 text-right">
                {temperature} K
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Quiz Banner */}
      {quizMode && (
        <div className="mb-4 bg-amber-50 border border-amber-200 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Find the Element
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white border border-amber-200 text-xs font-bold text-slate-700">
                Score: {quizScore} · Streak: {quizStreak}
              </span>
            </div>
            <p className="text-sm font-semibold text-slate-800">
              {quizQuestion.prompt}
            </p>
            {quizFeedback && (
              <p
                className={cn(
                  "text-xs font-medium",
                  quizFeedback.ok ? "text-emerald-700" : "text-rose-700",
                )}>
                {quizFeedback.message}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setHideSymbols((v) => !v)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5",
                hideSymbols
                  ? "bg-slate-800 text-white border-slate-800"
                  : "bg-white text-slate-700 border-slate-200",
              )}>
              <EyeOff className="w-3.5 h-3.5" />
              {hideSymbols ? "Symbols Hidden" : "Hide Symbols"}
            </button>
            <button
              type="button"
              onClick={nextQuizQuestion}
              className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold">
              Next Question
            </button>
          </div>
        </div>
      )}

      {/* Compare Mode Banner */}
      {compareMode && (
        <div className="mb-4 bg-indigo-50 border border-indigo-200 rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                Element Comparison &amp; Bond Predictor
              </span>
              <p className="text-xs text-slate-600">
                Click any two elements on the table to compare properties and predict bonding.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setComparePair([null, null])}
              className="px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-xs font-semibold text-indigo-700 hover:bg-indigo-100">
              Clear Selection
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-stretch">
            {[0, 1].map((slot) => {
              const el = comparePair[slot];
              return (
                <div
                  key={slot}
                  className="bg-white rounded-xl border border-slate-200 p-3 flex items-center gap-3">
                  <div
                    className={cn(
                      "w-12 h-12 rounded-xl flex flex-col items-center justify-center font-bold border-2",
                      slot === 0
                        ? "border-indigo-500 bg-indigo-50 text-indigo-900"
                        : "border-emerald-500 bg-emerald-50 text-emerald-900",
                    )}>
                    <span className="text-lg">{el ? el.symbol : "?"}</span>
                    <span className="text-[10px] font-mono">
                      {el ? `#${el.number}` : `El ${slot + 1}`}
                    </span>
                  </div>
                  {el ? (
                    <div className="text-xs space-y-0.5">
                      <p className="font-bold text-slate-800">{el.name}</p>
                      <p className="text-slate-500">
                        EN: {el.electronegativity ?? "—"} · Radius:{" "}
                        {el.atomicRadius ? `${el.atomicRadius} pm` : "—"}
                      </p>
                      <p className="text-slate-500">
                        IE: {getFirstIonizationEnergy(el.number) ?? "—"} kJ/mol
                      </p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">
                      Select Element {slot + 1} on grid
                    </p>
                  )}
                </div>
              );
            })}

            <div className="bg-white rounded-xl border border-indigo-200 p-3 flex flex-col justify-center">
              {comparisonResult ? (
                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-indigo-800">
                      {comparisonResult.bondType}
                    </span>
                    {comparisonResult.predictedFormula && (
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 font-mono font-bold">
                        {comparisonResult.predictedFormula}
                      </span>
                    )}
                  </div>
                  <p className="text-slate-600">
                    ΔEN:{" "}
                    <span className="font-semibold">
                      {comparisonResult.deltaEN ?? "N/A"}
                    </span>{" "}
                    · ΔMass: {comparisonResult.massDiff} u
                  </p>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    {comparisonResult.rationale}
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-400 text-center">
                  Select 2 elements to predict ΔEN, bond type &amp; formula.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Trend Explorer Picker + Chart */}
      {trendSeries && (
        <div className="mb-4 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs bg-white border border-slate-200 rounded-xl p-2.5">
            <span className="font-bold text-slate-600 uppercase tracking-wider mr-1">
              Period:
            </span>
            {[1, 2, 3, 4, 5, 6, 7].map((p) => (
              <button
                key={`p-${p}`}
                type="button"
                onClick={() => setTrendSeries({ mode: "period", index: p })}
                className={cn(
                  "px-2 py-0.5 rounded font-semibold",
                  trendSeries.mode === "period" && trendSeries.index === p
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}>
                P{p}
              </button>
            ))}
            <span className="font-bold text-slate-600 uppercase tracking-wider ml-3 mr-1">
              Group:
            </span>
            {[1, 2, 13, 14, 15, 16, 17, 18].map((g) => (
              <button
                key={`g-${g}`}
                type="button"
                onClick={() => setTrendSeries({ mode: "group", index: g })}
                className={cn(
                  "px-2 py-0.5 rounded font-semibold",
                  trendSeries.mode === "group" && trendSeries.index === g
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}>
                G{g}
              </button>
            ))}
          </div>
          <PeriodicTrendChart
            elements={ELEMENTS}
            mode={trendSeries.mode}
            index={trendSeries.index}
            onClose={() => setTrendSeries(null)}
          />
        </div>
      )}

      {/* FILTER BUTTONS / LEGEND */}
      <div className="flex flex-col md:flex-row justify-between items-end gap-4 mb-4">
        {viewMode === "categories" ? (
          <div className="flex gap-1.5 flex-wrap">
            {Object.keys(CATEGORIES).map((cat) => {
              const catKey = cat.replace(/\s+/g, "-").toLowerCase();
              const colorClass =
                CATEGORY_COLORS[catKey] || "bg-slate-100 border-slate-200";
              const bgOnly =
                colorClass.split(" ").find((c) => c.startsWith("bg-")) ||
                "bg-slate-200";

              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setCategoryFilter(categoryFilter === cat ? null : cat)
                  }
                  className={cn(
                    "pl-2 pr-3 py-1 rounded-full text-xs font-semibold border transition-all flex items-center gap-2",
                    categoryFilter === cat
                      ? colorClass +
                          " ring-1 ring-offset-1 ring-slate-400 scale-105"
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50",
                  )}>
                  <span
                    className={cn(
                      "w-2 h-2 rounded-full",
                      categoryFilter === cat
                        ? "bg-white/50"
                        : bgOnly.replace("100", "400"),
                    )}
                  />
                  {CATEGORIES[cat as keyof typeof CATEGORIES]?.label}
                </button>
              );
            })}
            {categoryFilter && (
              <button
                type="button"
                onClick={() => setCategoryFilter(null)}
                className="px-3 py-1 rounded-full text-xs font-medium bg-slate-800 text-white hover:bg-slate-900">
                Reset
              </button>
            )}
          </div>
        ) : (
          <div />
        )}

        {viewMode === "electronegativity" && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-lg border border-slate-100 shadow-sm text-xs">
            <span className="font-medium text-slate-500">0.7</span>
            <div className="h-2 w-24 rounded-full bg-gradient-to-r from-[hsl(240,85%,75%)] via-[hsl(120,85%,75%)] to-[hsl(0,85%,75%)]" />
            <span className="font-medium text-slate-500">4.0</span>
          </div>
        )}
        {viewMode === "atomic-radius" && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-lg border border-slate-100 shadow-sm text-xs">
            <span className="font-medium text-slate-500">Small</span>
            <div className="h-2 w-24 rounded-full bg-gradient-to-r from-[hsl(140,80%,75%)] via-[hsl(70,80%,75%)] to-[hsl(0,80%,75%)]" />
            <span className="font-medium text-slate-500">Large</span>
          </div>
        )}
        {viewMode === "ionization-energy" && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-lg border border-slate-100 shadow-sm text-xs">
            <span className="font-medium text-slate-500">{ieRange.min} kJ/mol</span>
            <div className="h-2 w-24 rounded-full bg-gradient-to-r from-[hsl(45,82%,78%)] via-[hsl(155,82%,78%)] to-[hsl(265,82%,78%)]" />
            <span className="font-medium text-slate-500">{ieRange.max} kJ/mol</span>
          </div>
        )}
        {viewMode === "blocks" && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-lg border border-slate-100 shadow-sm text-xs">
            {(["s", "p", "d", "f"] as const).map((b) => (
              <span
                key={b}
                className={cn(
                  "px-2 py-0.5 rounded font-bold uppercase border",
                  BLOCK_COLORS[b],
                )}>
                {b}-block
              </span>
            ))}
          </div>
        )}
        {viewMode === "state" && (
          <div className="flex items-center gap-3 px-3 py-1.5 bg-white rounded-lg border border-slate-100 shadow-sm text-xs">
            <span className="flex items-center gap-1">
              <Snowflake className="w-3 h-3 text-blue-500" /> Solid
            </span>
            <span className="flex items-center gap-1">
              <Droplet className="w-3 h-3 text-cyan-500" /> Liquid
            </span>
            <span className="flex items-center gap-1">
              <Cloud className="w-3 h-3 text-purple-500" /> Gas
            </span>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex flex-col flex-1 gap-4 min-h-0 relative">
        <div className="flex-1 overflow-auto pr-1 pb-4">
          <div className="grid grid-cols-[1.5rem_repeat(18,minmax(2rem,1fr))] gap-1 auto-rows-[2.2rem] md:auto-rows-[3.1rem]">
            {/* Clickable Group Headers (G1..G18) */}
            {Array.from({ length: 18 }, (_, i) => i + 1).map((g) => {
              const isActive =
                trendSeries?.mode === "group" && trendSeries.index === g;
              return (
                <button
                  key={`hdr-g-${g}`}
                  type="button"
                  onClick={() =>
                    setTrendSeries(
                      isActive ? null : { mode: "group", index: g },
                    )
                  }
                  style={{ gridColumn: g + 1, gridRow: 1 }}
                  className={cn(
                    "rounded text-[10px] font-bold flex items-center justify-center transition-colors",
                    isActive
                      ? "bg-indigo-600 text-white"
                      : "text-slate-400 hover:bg-slate-200 hover:text-slate-700",
                  )}
                  title={`Show Group ${g} trend chart`}>
                  {g}
                </button>
              );
            })}

            {/* Clickable Period Headers (P1..P7) */}
            {[1, 2, 3, 4, 5, 6, 7].map((p) => {
              const isActive =
                trendSeries?.mode === "period" && trendSeries.index === p;
              return (
                <button
                  key={`hdr-p-${p}`}
                  type="button"
                  onClick={() =>
                    setTrendSeries(
                      isActive ? null : { mode: "period", index: p },
                    )
                  }
                  style={{ gridColumn: 1, gridRow: p + 1 }}
                  className={cn(
                    "rounded text-[10px] font-bold flex items-center justify-center transition-colors",
                    isActive
                      ? "bg-emerald-600 text-white"
                      : "text-slate-400 hover:bg-slate-200 hover:text-slate-700",
                  )}
                  title={`Show Period ${p} trend chart`}>
                  P{p}
                </button>
              );
            })}

            {ELEMENTS.map((el) => {
              const style = getElementStyle(el);
              const isCompareA = comparePair[0]?.number === el.number;
              const isCompareB = comparePair[1]?.number === el.number;
              const inActiveTrend =
                (trendSeries?.mode === "period" &&
                  el.row === trendSeries.index) ||
                (trendSeries?.mode === "group" &&
                  el.col === trendSeries.index &&
                  el.row <= 7);
              const stateAtT =
                viewMode === "state" ? getStateAtTemp(el) : null;
              return (
                <motion.button
                  key={el.number}
                  type="button"
                  aria-label={`${el.name} (${el.symbol})`}
                  onClick={() => handleElementClick(el)}
                  onMouseEnter={() => {
                    if (!quizMode) setHovered(el);
                  }}
                  onMouseLeave={() => setHovered(null)}
                  style={{
                    gridColumn: el.col + 1,
                    gridRow: el.row + 1,
                    ...(viewMode === "electronegativity" ||
                    viewMode === "atomic-radius" ||
                    viewMode === "ionization-energy"
                      ? getHeatmapStyle(el)
                      : {}),
                  }}
                  className={cn(
                    "rounded-md border flex flex-col items-center justify-center cursor-pointer transition-all duration-200 relative",
                    style,
                    stateAtT === "liquid" &&
                      temperature > 450 &&
                      "ring-1 ring-amber-400 shadow-[0_0_10px_rgba(251,146,60,0.4)]",
                    inActiveTrend && "ring-2 ring-amber-500 z-10",
                    selected?.number === el.number &&
                      !compareMode &&
                      "ring-2 ring-indigo-600 z-20 scale-110 shadow-xl",
                    isCompareA && "ring-2 ring-indigo-600 z-20 scale-110 shadow-xl",
                    isCompareB && "ring-2 ring-emerald-600 z-20 scale-110 shadow-xl",
                    hovered?.number === el.number &&
                      !selected &&
                      "z-10 scale-110 shadow-lg brightness-95",
                  )}
                  whileTap={{ scale: 0.95 }}>
                  <span className="text-[0.5rem] md:text-[0.55rem] font-mono absolute top-0.5 left-1 opacity-60">
                    {el.number}
                  </span>
                  <span className="text-xs md:text-sm font-bold leading-none mt-1">
                    {quizMode && hideSymbols ? "?" : el.symbol}
                  </span>
                  <span className="hidden md:block text-[0.55rem] font-mono opacity-65 leading-none mt-0.5 tabular-nums">
                    {getTileMetricLabel(el)}
                  </span>
                </motion.button>
              );
            })}

            <div className="col-start-4 row-start-7 border border-dashed border-slate-300 rounded-md flex items-center justify-center text-[0.6rem] text-slate-400">
              57-71
            </div>
            <div className="col-start-4 row-start-8 border border-dashed border-slate-300 rounded-md flex items-center justify-center text-[0.6rem] text-slate-400">
              89-103
            </div>
          </div>
        </div>

        {/* Details Panel */}
        <AnimatePresence>
          {activeElement && !quizMode && (
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 40 }}
              className="relative w-full bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200 p-5 z-50 overflow-hidden space-y-4">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="absolute top-4 right-4 p-2 bg-slate-100 rounded-full hover:bg-slate-200 transition-colors"
                aria-label="Close element details">
                <X className="w-5 h-5" />
              </button>

              <div className="flex flex-col lg:flex-row items-start gap-6">
                {/* Identity */}
                <div className="flex items-center gap-5 shrink-0">
                  <div
                    className={cn(
                      "w-24 h-24 md:w-28 md:h-28 rounded-3xl flex flex-col items-center justify-center shadow-inner border-4 shrink-0",
                      CATEGORY_COLORS[
                        activeElement.category
                          .replace(/\s+/g, "-")
                          .toLowerCase()
                      ] || "bg-slate-100",
                    )}>
                    <span className="text-4xl font-black">
                      {activeElement.symbol}
                    </span>
                    <span className="text-xs font-mono mt-1 font-semibold opacity-70">
                      {activeElement.number}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-2xl md:text-3xl font-bold text-slate-800">
                      {activeElement.name}
                    </h2>
                    <p className="text-base text-slate-500 font-mono mb-1.5">
                      {activeElement.mass.toFixed(4)} u
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 font-medium capitalize">
                      <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200">
                        {activeElement.category}
                      </span>
                      <span className="px-2 py-0.5 bg-slate-100 rounded border border-slate-200">
                        {activeElement.standardState}
                      </span>
                      {activeFlame && (
                        <span
                          className="px-2 py-0.5 rounded border text-white font-semibold flex items-center gap-1"
                          style={{
                            backgroundColor: activeFlame.hex,
                            borderColor: activeFlame.hex,
                          }}>
                          <Flame className="w-3 h-3" />
                          Flame: {activeFlame.label}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bohr + Orbital Boxes */}
                {activeParsed && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 w-full">
                    <BohrShellDiagram
                      element={activeElement}
                      parsed={activeParsed}
                    />
                    <OrbitalBoxDiagram parsed={activeParsed} />
                  </div>
                )}

                {/* Properties */}
                <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 col-span-2 sm:col-span-3">
                    <p className="text-[0.6rem] uppercase tracking-wider text-slate-400 font-bold mb-0.5">
                      Electron Config &amp; Oxidation States
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-sm text-indigo-600 font-medium">
                        {activeElement.electronConfig}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {activeElement.oxidationStates?.length ? (
                          activeElement.oxidationStates.map((state) => (
                            <span
                              key={state}
                              className={cn(
                                "px-1.5 py-0.5 rounded text-[11px] font-bold border",
                                state > 0
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-red-50 text-red-700 border-red-200",
                              )}>
                              {state > 0 ? `+${state}` : state}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-slate-400 italic">
                            Unknown
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <PropCard
                    label="Electronegativity"
                    value={activeElement.electronegativity || "-"}
                  />
                  <PropCard
                    label="Radius"
                    value={
                      activeElement.atomicRadius
                        ? `${activeElement.atomicRadius} pm`
                        : "-"
                    }
                  />
                  <PropCard
                    label="1st Ionization"
                    value={activeIonization ? `${activeIonization} kJ/mol` : "-"}
                  />
                  <PropCard
                    label="Melting Point"
                    value={
                      activeElement.meltingPoint
                        ? `${activeElement.meltingPoint} K`
                        : "-"
                    }
                  />
                  <PropCard
                    label="Boiling Point"
                    value={
                      activeElement.boilingPoint
                        ? `${activeElement.boilingPoint} K`
                        : "-"
                    }
                  />
                  <PropCard
                    label="Density"
                    value={
                      activeElement.density
                        ? `${activeElement.density} g/cm³`
                        : "-"
                    }
                  />
                </div>
              </div>

              {/* Common Uses + Connected Studio Cross-Links */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="text-xs text-slate-600">
                  {activeElement.commonUses ? (
                    <p className="flex items-start gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-indigo-500 mt-0.5 shrink-0" />
                      <span>
                        <strong className="text-slate-800">Common Uses:</strong>{" "}
                        {activeElement.commonUses}
                      </span>
                    </p>
                  ) : (
                    <p className="text-slate-400">
                      Discovered:{" "}
                      {activeElement.yearDiscovered ?? "Ancient / Synthetic"}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeRelatedMolecules.map((mol) => (
                    <Link
                      key={mol.key}
                      href={`/student/tools/molecule-viewer?molecule=${encodeURIComponent(mol.key)}`}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-semibold flex items-center gap-1">
                      <Box className="w-3.5 h-3.5" /> 3D: {mol.name} ({mol.formula})
                    </Link>
                  ))}
                  <Link
                    href={`/student/tools/chemistry-lab?element=${encodeURIComponent(activeElement.symbol)}`}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1">
                    <FlaskConical className="w-3.5 h-3.5" /> Explore in Lab
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function PropCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white border border-slate-100 p-2 rounded-xl shadow-sm">
      <p className="text-[0.6rem] text-slate-400 uppercase font-bold">
        {label}
      </p>
      <p className="text-xs sm:text-sm font-semibold text-slate-700 capitalize break-words">
        {value}
      </p>
    </div>
  );
}
