import type { Chemical, ReactionResult } from "@/data/reaction-database";
import { MOLECULES } from "@/components/molecularData";
import { getFlameColor } from "@/lib/chemistry/periodicEngine";

export type TitrationPresetId =
  | "strong_acid_strong_base"
  | "weak_acid_strong_base"
  | "weak_base_strong_acid";

export type TitrationIndicatorId =
  | "phenolphthalein"
  | "methyl_orange"
  | "bromothymol_blue"
  | "universal";

export interface TitrationPreset {
  id: TitrationPresetId;
  label: string;
  analyteName: string;
  analyteFormula: string;
  titrantName: string;
  titrantFormula: string;
  analyteType: "strong_acid" | "weak_acid" | "weak_base";
  kaOrKb: number;
  defaultIndicator: TitrationIndicatorId;
}

export const TITRATION_PRESETS: Record<TitrationPresetId, TitrationPreset> = {
  strong_acid_strong_base: {
    id: "strong_acid_strong_base",
    label: "Strong Acid + Strong Base (HCl + NaOH)",
    analyteName: "Hydrochloric Acid",
    analyteFormula: "HCl",
    titrantName: "Sodium Hydroxide",
    titrantFormula: "NaOH",
    analyteType: "strong_acid",
    kaOrKb: 1e6,
    defaultIndicator: "phenolphthalein",
  },
  weak_acid_strong_base: {
    id: "weak_acid_strong_base",
    label: "Weak Acid + Strong Base (CH₃COOH + NaOH)",
    analyteName: "Acetic Acid",
    analyteFormula: "CH₃COOH",
    titrantName: "Sodium Hydroxide",
    titrantFormula: "NaOH",
    analyteType: "weak_acid",
    kaOrKb: 1.8e-5,
    defaultIndicator: "phenolphthalein",
  },
  weak_base_strong_acid: {
    id: "weak_base_strong_acid",
    label: "Weak Base + Strong Acid (NH₃ + HCl)",
    analyteName: "Ammonia",
    analyteFormula: "NH₃",
    titrantName: "Hydrochloric Acid",
    titrantFormula: "HCl",
    analyteType: "weak_base",
    kaOrKb: 1.8e-5,
    defaultIndicator: "methyl_orange",
  },
};

const KW = 1e-14;

function clampPH(ph: number): number {
  if (!Number.isFinite(ph)) return 7;
  return Number(Math.max(0, Math.min(14, ph)).toFixed(2));
}

/**
 * Calculate solution pH at any added titrant volume using exact acid-base equilibria.
 */
export function calculateTitrationPH(
  presetId: TitrationPresetId,
  analyteVolMl: number,
  analyteMolarity: number,
  titrantVolMl: number,
  titrantMolarity: number,
): number {
  const preset = TITRATION_PRESETS[presetId];
  const vA = Math.max(0.001, analyteVolMl) / 1000;
  const vT = Math.max(0, titrantVolMl) / 1000;
  const vTotal = vA + vT;
  const nA = vA * Math.max(0.001, analyteMolarity);
  const nT = vT * Math.max(0.001, titrantMolarity);
  const diff = nA - nT;
  const tol = 1e-9;

  if (preset.analyteType === "strong_acid") {
    if (Math.abs(diff) <= tol) return 7.0;
    if (diff > 0) {
      const hConc = diff / vTotal;
      return clampPH(-Math.log10(hConc));
    }
    const ohConc = -diff / vTotal;
    return clampPH(14 + Math.log10(ohConc));
  }

  if (preset.analyteType === "weak_acid") {
    const ka = preset.kaOrKb;
    const pka = -Math.log10(ka);
    if (vT === 0) {
      const ca = nA / vTotal;
      const h = (-ka + Math.sqrt(ka * ka + 4 * ka * ca)) / 2;
      return clampPH(-Math.log10(h));
    }
    if (Math.abs(diff) <= tol) {
      const cSalt = nA / vTotal;
      const kb = KW / ka;
      const oh = (-kb + Math.sqrt(kb * kb + 4 * kb * cSalt)) / 2;
      return clampPH(14 + Math.log10(oh));
    }
    if (diff > 0) {
      // Buffer region (Henderson-Hasselbalch)
      return clampPH(pka + Math.log10(nT / diff));
    }
    // Excess strong base dominates pOH
    const ohExcess = -diff / vTotal;
    return clampPH(14 + Math.log10(ohExcess));
  }

  // weak_base + strong_acid
  const kb = preset.kaOrKb;
  const pkb = -Math.log10(kb);
  if (vT === 0) {
    const cb = nA / vTotal;
    const oh = (-kb + Math.sqrt(kb * kb + 4 * kb * cb)) / 2;
    return clampPH(14 + Math.log10(oh));
  }
  if (Math.abs(diff) <= tol) {
    const cSalt = nA / vTotal;
    const kaConj = KW / kb;
    const h = (-kaConj + Math.sqrt(kaConj * kaConj + 4 * kaConj * cSalt)) / 2;
    return clampPH(-Math.log10(h));
  }
  if (diff > 0) {
    const pOH = pkb + Math.log10(nT / diff);
    return clampPH(14 - pOH);
  }
  const hExcess = -diff / vTotal;
  return clampPH(-Math.log10(hExcess));
}

export function getIndicatorColorAtPH(
  indicator: TitrationIndicatorId,
  ph: number,
): { hex: string; label: string } {
  switch (indicator) {
    case "phenolphthalein":
      if (ph < 8.2) return { hex: "#e2e8f0", label: "Colorless" };
      if (ph < 9.8) return { hex: "#f472b6", label: "Faint Pink (Endpoint)" };
      return { hex: "#db2777", label: "Deep Magenta" };
    case "methyl_orange":
      if (ph < 3.1) return { hex: "#ef4444", label: "Red" };
      if (ph <= 4.4) return { hex: "#f97316", label: "Orange (Endpoint)" };
      return { hex: "#eab308", label: "Yellow" };
    case "bromothymol_blue":
      if (ph < 6.0) return { hex: "#facc15", label: "Yellow" };
      if (ph <= 7.6) return { hex: "#22c55e", label: "Green (Endpoint)" };
      return { hex: "#2563eb", label: "Blue" };
    case "universal":
      if (ph < 3) return { hex: "#dc2626", label: "Red (Strong Acid)" };
      if (ph < 5.5) return { hex: "#f97316", label: "Orange-Yellow (Acid)" };
      if (ph < 6.5) return { hex: "#eab308", label: "Yellow (Weak Acid)" };
      if (ph <= 7.6) return { hex: "#22c55e", label: "Green (Neutral)" };
      if (ph <= 10.5) return { hex: "#2563eb", label: "Blue (Base)" };
      return { hex: "#7c3aed", label: "Violet (Strong Base)" };
  }
}

export function generateTitrationCurve(
  presetId: TitrationPresetId,
  analyteVolMl: number,
  analyteMolarity: number,
  titrantMolarity: number,
  maxVolMl = 50,
  stepMl = 0.5,
): {
  points: Array<{ volume: number; ph: number }>;
  equivalenceVolumeMl: number;
  equivalencePH: number;
} {
  const eqVol = Number(
    ((analyteVolMl * analyteMolarity) / Math.max(0.001, titrantMolarity)).toFixed(2),
  );
  const eqPH = calculateTitrationPH(
    presetId,
    analyteVolMl,
    analyteMolarity,
    eqVol,
    titrantMolarity,
  );

  const volSet = new Set<number>();
  for (let v = 0; v <= maxVolMl + 1e-6; v += stepMl) {
    volSet.add(Number(v.toFixed(2)));
  }
  if (eqVol >= 0 && eqVol <= maxVolMl) {
    volSet.add(eqVol);
  }
  const volumes = Array.from(volSet).sort((a, b) => a - b);
  const points = volumes.map((volume) => ({
    volume,
    ph: calculateTitrationPH(
      presetId,
      analyteVolMl,
      analyteMolarity,
      volume,
      titrantMolarity,
    ),
  }));

  return { points, equivalenceVolumeMl: eqVol, equivalencePH: eqPH };
}

export interface FlameTestOutcome {
  metal: string;
  label: string;
  hex: string;
  detail: string;
}

const FLAME_ION_SYMBOLS = ["Cu", "Ba", "Sr", "Ca", "Li", "Na", "K"];

/** Check if any metal salt/element in the beaker gives a diagnostic flame emission color. */
export function detectFlameTest(contents: Chemical[]): FlameTestOutcome {
  for (const c of contents) {
    for (const metal of FLAME_ION_SYMBOLS) {
      const hasToken =
        c.id.toLowerCase() === metal.toLowerCase() ||
        formulaContainsElement(c.formula, metal);
      if (hasToken) {
        const info = getFlameColor(metal);
        if (info) {
          return {
            metal,
            label: info.label,
            hex: info.hex,
            detail: `${c.name} (${c.formula}) excites ${metal}⁺/²⁺ ions, emitting a ${info.label} flame${info.wavelengthNm ? ` (${info.wavelengthNm})` : ""}.`,
          };
        }
      }
    }
  }
  return {
    metal: "None",
    label: "Faint Blue Burner Flame",
    hex: "#60a5fa",
    detail:
      contents.length === 0
        ? "Beaker is empty — wire loop shows only clean blue Bunsen flame."
        : "No strong alkali/alkaline-earth/copper emission ion detected in mixture.",
  };
}

export function runLitmusTest(ph: number): {
  redPaper: string;
  bluePaper: string;
  summary: string;
} {
  if (ph < 6.2) {
    return {
      redPaper: "Stays Red",
      bluePaper: "Turns Red",
      summary: `Acidic solution (pH ${ph.toFixed(1)}): turns blue litmus paper RED.`,
    };
  }
  if (ph > 7.8) {
    return {
      redPaper: "Turns Blue",
      bluePaper: "Stays Blue",
      summary: `Basic solution (pH ${ph.toFixed(1)}): turns red litmus paper BLUE.`,
    };
  }
  return {
    redPaper: "Stays Red",
    bluePaper: "Stays Blue",
    summary: `Neutral solution (pH ${ph.toFixed(1)}): neither red nor blue litmus changes color.`,
  };
}

export function runSplintTest(
  contents: Chemical[],
  reactionResult: ReactionResult | null,
): { gas: string; outcome: string; summary: string } {
  const eq = (reactionResult?.equation ?? "").toUpperCase();
  const desc = (reactionResult?.description ?? "").toUpperCase();

  if (reactionResult?.bubbles || eq.includes("H2") || desc.includes("HYDROGEN")) {
    if (eq.includes("CO2") || desc.includes("CARBON DIOXIDE")) {
      return {
        gas: "CO₂",
        outcome: "Extinguishes Flame & Turns Limewater Milky",
        summary: "Burning splint goes out immediately — characteristic of CO₂ gas.",
      };
    }
    if (eq.includes("O2") || desc.includes("OXYGEN")) {
      return {
        gas: "O₂",
        outcome: "Relights Glowing Splint",
        summary: "Glowing splint bursts back into flame — confirms O₂ evolution.",
      };
    }
    return {
      gas: "H₂",
      outcome: "Squeaky Pop",
      summary: "Lit splint produces a sharp 'squeaky pop' — confirms H₂ gas.",
    };
  }

  const hasPeroxide = contents.some((c) => c.formula.toUpperCase().includes("H2O2"));
  if (hasPeroxide) {
    return {
      gas: "O₂ (trace)",
      outcome: "Sparks Brighter",
      summary: "Trace oxygen decomposition brightens a glowing splint.",
    };
  }

  return {
    gas: "None",
    outcome: "No Gas Ignition",
    summary: "No effervescent gas detected; splint burns normally.",
  };
}

export function checkThermalEffect(
  contents: Chemical[],
  tempC: number,
): { description: string | null; extraBubbles: boolean; resultHex?: string } {
  if (contents.length === 0 || tempC < 60) {
    return { description: null, extraBubbles: false };
  }

  const hasCarbonate = contents.some(
    (c) =>
      c.formula.toUpperCase().includes("CO3") ||
      c.name.toLowerCase().includes("carbonate"),
  );
  if (hasCarbonate && tempC >= 80) {
    return {
      description:
        "Thermal decomposition active: carbonate releases CO₂ bubbles upon strong heating (Δ).",
      extraBubbles: true,
    };
  }

  const hasCopperSulfate = contents.some(
    (c) => c.formula.toUpperCase().includes("CUSO4"),
  );
  if (hasCopperSulfate && tempC >= 85) {
    return {
      description:
        "Heating drives off hydration water, lightening hydrated copper(II) sulfate crystals.",
      extraBubbles: true,
      resultHex: "#cbd5e1",
    };
  }

  if (tempC >= 98) {
    return {
      description: `Solution boiling vigorously at ${Math.round(tempC)}°C — rapid vaporization and kinetic collision rate.`,
      extraBubbles: true,
    };
  }

  return {
    description: `Heated to ${Math.round(tempC)}°C — increased molecular kinetic energy and reaction rate.`,
    extraBubbles: false,
  };
}

export interface BeakerEntry {
  chemical: Chemical;
  volumeMl: number;
  molarity: number;
}

export interface StoichiometrySummary {
  totalVolumeMl: number;
  weightedPH: number;
  reagents: Array<{
    id: string;
    name: string;
    formula: string;
    moles: number;
    volumeMl: number;
  }>;
  limitingNote: string | null;
}

/** Compute real mole-weighted pH and limiting/excess reagent insights across beaker additions. */
export function calculateStoichiometry(entries: BeakerEntry[]): StoichiometrySummary {
  if (entries.length === 0) {
    return {
      totalVolumeMl: 0,
      weightedPH: 7,
      reagents: [],
      limitingNote: null,
    };
  }

  const byId = new Map<
    string,
    { id: string; name: string; formula: string; type: Chemical["type"]; phValue: number; moles: number; volumeMl: number }
  >();
  let totalVolumeMl = 0;

  for (const entry of entries) {
    totalVolumeMl += entry.volumeMl;
    const moles =
      entry.chemical.state === "solid"
        ? Number(((entry.volumeMl / 1000) * entry.molarity * 2).toFixed(4))
        : Number(((entry.volumeMl / 1000) * entry.molarity).toFixed(4));
    const existing = byId.get(entry.chemical.id);
    if (existing) {
      existing.moles = Number((existing.moles + moles).toFixed(4));
      existing.volumeMl += entry.volumeMl;
    } else {
      byId.set(entry.chemical.id, {
        id: entry.chemical.id,
        name: entry.chemical.name,
        formula: entry.chemical.formula,
        type: entry.chemical.type,
        phValue: entry.chemical.phValue,
        moles,
        volumeMl: entry.volumeMl,
      });
    }
  }

  const reagents = Array.from(byId.values());

  // Mole-weighted pH estimate considering acids and bases neutralizing 1:1
  const nonIndicators = reagents.filter((r) => r.type !== "indicator");
  let weightedPH = 7;
  if (nonIndicators.length > 0) {
    const acidMoles = nonIndicators
      .filter((r) => r.type === "acid")
      .reduce((s, r) => s + r.moles, 0);
    const baseMoles = nonIndicators
      .filter((r) => r.type === "base")
      .reduce((s, r) => s + r.moles, 0);

    if (acidMoles > 0 && baseMoles > 0) {
      const volL = Math.max(0.01, totalVolumeMl / 1000);
      if (Math.abs(acidMoles - baseMoles) < 0.002) {
        weightedPH = 7;
      } else if (acidMoles > baseMoles) {
        const conc = (acidMoles - baseMoles) / volL;
        weightedPH = clampPH(-Math.log10(Math.max(1e-7, conc)));
      } else {
        const conc = (baseMoles - acidMoles) / volL;
        weightedPH = clampPH(14 + Math.log10(Math.max(1e-7, conc)));
      }
    } else {
      const totalMoles = nonIndicators.reduce((s, r) => s + Math.max(0.001, r.moles), 0);
      const sumWeighted = nonIndicators.reduce(
        (s, r) => s + r.phValue * Math.max(0.001, r.moles),
        0,
      );
      weightedPH = Number((sumWeighted / totalMoles).toFixed(2));
    }
  }

  let limitingNote: string | null = null;
  const activeReactants = nonIndicators.filter((r) => r.id !== "water");
  if (activeReactants.length >= 2) {
    const sorted = activeReactants.slice().sort((a, b) => a.moles - b.moles);
    const lim = sorted[0];
    const exc = sorted[sorted.length - 1];
    if (Math.abs(lim.moles - exc.moles) < 1e-4) {
      limitingNote = `Stoichiometric balance: ${lim.formula} and ${exc.formula} added in equal (${lim.moles.toFixed(3)} mol) amounts.`;
    } else {
      limitingNote = `Limiting reagent: ${lim.name} (${lim.moles.toFixed(3)} mol) · In excess: ${exc.name} (${exc.moles.toFixed(3)} mol).`;
    }
  }

  return {
    totalVolumeMl,
    weightedPH,
    reagents: reagents.map(({ id, name, formula, moles, volumeMl }) => ({
      id,
      name,
      formula,
      moles,
      volumeMl,
    })),
    limitingNote,
  };
}

export function generateLabReportMarkdown(input: {
  entries: BeakerEntry[];
  equation?: string;
  description?: string;
  temperature: number;
  phValue: number;
  safetyScore: number;
  observations: string[];
}): string {
  const stoich = calculateStoichiometry(input.entries);
  const lines = [
    "# ChemManager Virtual Lab Report",
    "",
    `**Date:** ${new Date().toISOString().split("T")[0]}`,
    `**Final Volume:** ${stoich.totalVolumeMl} mL`,
    `**Final pH:** ${input.phValue.toFixed(2)}`,
    `**Temperature:** ${Math.round(input.temperature)} °C`,
    `**Safety Score:** ${input.safetyScore}%`,
    "",
    "## Reagents Added",
    ...stoich.reagents.map(
      (r) => `- **${r.name}** (${r.formula}): ${r.volumeMl} mL · ${r.moles.toFixed(4)} mol`,
    ),
    "",
    "## Reaction Outcome",
    input.equation ? `- **Equation:** \`${input.equation}\`` : "- **Equation:** No balanced reaction recorded",
    input.description ? `- **Notes:** ${input.description}` : "",
    stoich.limitingNote ? `- **Stoichiometry:** ${stoich.limitingNote}` : "",
    "",
    "## Observation Log",
    ...(input.observations.length > 0
      ? input.observations.map((o) => `- ${o}`)
      : ["- No qualitative tests or logs recorded."]),
    "",
  ];
  return lines.filter((l) => l !== undefined).join("\n");
}

/** Check whether a chemical formula string contains an exact element symbol token (case-sensitive). */
export function formulaContainsElement(formula: string, elementSymbol: string): boolean {
  if (!formula || !elementSymbol) return false;
  // Normalize subscript digits to ASCII
  const normalized = formula.replace(/[₀₁₂₃₄₅₆₇₈₉]/g, "");
  const matches: string[] = normalized.match(/[A-Z][a-z]?/g) ?? [];
  return matches.includes(elementSymbol);
}

/** Match a chemical name or formula against built-in or DB 3D molecules. */
export function findMatching3DMoleculeKey(
  nameOrFormula: string,
): string | null {
  const target = nameOrFormula.toLowerCase().trim();
  if (!target) return null;

  const ALIASES: Record<string, string> = {
    water: "water",
    h2o: "water",
    "h₂o": "water",
    methane: "methane",
    ch4: "methane",
    "ch₄": "methane",
    benzene: "benzene",
    c6h6: "benzene",
    ammonia: "ammonia",
    nh3: "ammonia",
    "nh₃": "ammonia",
    ethanol: "ethanol",
    c2h5oh: "ethanol",
    "carbon dioxide": "carbonDioxide",
    co2: "carbonDioxide",
    "co₂": "carbonDioxide",
    "hydrogen peroxide": "hydrogenPeroxide",
    h2o2: "hydrogenPeroxide",
    ethene: "ethene",
    c2h4: "ethene",
    ethyne: "ethyne",
    c2h2: "ethyne",
    ethane: "ethane",
    c2h6: "ethane",
    "sulfuric acid": "sulfuricAcid",
    h2so4: "sulfuricAcid",
    "h₂so₄": "sulfuricAcid",
    "sodium chloride": "naclLattice",
    nacl: "naclLattice",
  };

  for (const [alias, key] of Object.entries(ALIASES)) {
    if (target === alias || target.includes(alias)) {
      if (MOLECULES[key]) return key;
    }
  }
  return null;
}
