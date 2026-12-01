import { ELEMENTS, type Element } from "@/data/periodic-table-data";

export type OrbitalLetter = "s" | "p" | "d" | "f";

export interface ParsedSubshell {
  n: number;
  l: OrbitalLetter;
  label: string;
  electrons: number;
  capacity: number;
}

export interface OrbitalBox {
  spinUp: boolean;
  spinDown: boolean;
}

export interface ValenceSubshellBoxes {
  label: string;
  l: OrbitalLetter;
  electrons: number;
  capacity: number;
  orbitals: OrbitalBox[];
}

export interface ParsedElectronConfig {
  subshells: ParsedSubshell[];
  shells: number[];
  valenceSubshells: ValenceSubshellBoxes[];
  block: OrbitalLetter;
  valenceElectrons: number;
  isAufbauException: boolean;
}

const SUPERSCRIPT_MAP: Record<string, string> = {
  "⁰": "0",
  "¹": "1",
  "²": "2",
  "³": "3",
  "⁴": "4",
  "⁵": "5",
  "⁶": "6",
  "⁷": "7",
  "⁸": "8",
  "⁹": "9",
};

const SUBSHELL_CAPACITIES: Record<OrbitalLetter, number> = {
  s: 2,
  p: 6,
  d: 10,
  f: 14,
};

const ORBITAL_COUNT: Record<OrbitalLetter, number> = {
  s: 1,
  p: 3,
  d: 5,
  f: 7,
};

const L_INDEX: Record<OrbitalLetter, number> = {
  s: 0,
  p: 1,
  d: 2,
  f: 3,
};

const NOBLE_CORES: Record<string, string> = {
  "[He]": "1s2",
  "[Ne]": "1s2 2s2 2p6",
  "[Ar]": "1s2 2s2 2p6 3s2 3p6",
  "[Kr]": "1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6",
  "[Xe]": "1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6 4d10 5s2 5p6",
  "[Rn]": "1s2 2s2 2p6 3s2 3p6 3d10 4s2 4p6 4d10 4f14 5s2 5p6 5d10 6s2 6p6",
};

const AUFBAU_EXCEPTION_NUMBERS = new Set<number>([
  24, 29, 41, 42, 44, 45, 46, 47, 57, 58, 64, 78, 79, 89, 90, 91, 92, 93, 96,
  103, 110, 111,
]);

function normalizeSuperscripts(raw: string): string {
  return raw.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (ch) => SUPERSCRIPT_MAP[ch] ?? ch);
}

function buildOrbitalBoxes(
  l: OrbitalLetter,
  electrons: number,
): OrbitalBox[] {
  const numBoxes = ORBITAL_COUNT[l];
  const boxes: OrbitalBox[] = Array.from({ length: numBoxes }, () => ({
    spinUp: false,
    spinDown: false,
  }));
  let rem = Math.max(0, Math.min(electrons, SUBSHELL_CAPACITIES[l]));
  for (let i = 0; i < numBoxes && rem > 0; i++) {
    boxes[i].spinUp = true;
    rem -= 1;
  }
  for (let i = 0; i < numBoxes && rem > 0; i++) {
    boxes[i].spinDown = true;
    rem -= 1;
  }
  return boxes;
}

function aufbauEnergySort(a: ParsedSubshell, b: ParsedSubshell): number {
  const eA = a.n + L_INDEX[a.l];
  const eB = b.n + L_INDEX[b.l];
  if (eA !== eB) return eA - eB;
  return a.n - b.n;
}

/**
 * Parse a condensed or full electron configuration string (with Unicode superscripts)
 * into shells, subshells, Hund's-rule orbital boxes, block, and valence count.
 */
export function parseElectronConfig(
  config: string,
  atomicNumber?: number,
): ParsedElectronConfig {
  let normalized = normalizeSuperscripts(config).trim();
  let corePrefixLen = 0;

  for (const [core, expansion] of Object.entries(NOBLE_CORES)) {
    if (normalized.startsWith(core)) {
      normalized = normalized.replace(core, expansion);
      corePrefixLen = expansion.split(/\s+/).length;
      break;
    }
  }

  const subshells: ParsedSubshell[] = [];
  const regex = /(\d)([spdf])(\d+)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(normalized)) !== null) {
    const n = Number(match[1]);
    const l = match[2] as OrbitalLetter;
    const electrons = Number(match[3]);
    subshells.push({
      n,
      l,
      label: `${n}${l}`,
      electrons,
      capacity: SUBSHELL_CAPACITIES[l],
    });
  }

  const maxN = subshells.reduce((mx, s) => Math.max(mx, s.n), 1);
  const shells = Array.from({ length: maxN }, () => 0);
  for (const s of subshells) {
    shells[s.n - 1] += s.electrons;
  }

  const postCore =
    corePrefixLen > 0 ? subshells.slice(corePrefixLen) : subshells.slice();
  const sortedPostCore = postCore.slice().sort(aufbauEnergySort);
  const displayCandidates =
    sortedPostCore.length > 0 ? sortedPostCore.slice(-3) : subshells.slice(-2);

  const valenceSubshells: ValenceSubshellBoxes[] = displayCandidates.map((s) => ({
    label: s.label,
    l: s.l,
    electrons: s.electrons,
    capacity: s.capacity,
    orbitals: buildOrbitalBoxes(s.l, s.electrons),
  }));

  let block: OrbitalLetter = "s";
  if (
    atomicNumber !== undefined &&
    ((atomicNumber >= 57 && atomicNumber <= 71) ||
      (atomicNumber >= 89 && atomicNumber <= 103))
  ) {
    block = "f";
  } else if (subshells.length > 0) {
    const highest = subshells.slice().sort(aufbauEnergySort).pop()!;
    block = highest.l;
  }

  const outerShellElectrons = shells[shells.length - 1] ?? 0;
  const incompleteInner = postCore
    .filter((s) => s.n < maxN && s.electrons < s.capacity)
    .reduce((sum, s) => sum + s.electrons, 0);
  const valenceElectrons = outerShellElectrons + incompleteInner;

  const totalElectrons = shells.reduce((a, b) => a + b, 0);
  const effectiveNum = atomicNumber ?? totalElectrons;
  const isAufbauException = AUFBAU_EXCEPTION_NUMBERS.has(effectiveNum);

  return {
    subshells,
    shells,
    valenceSubshells,
    block,
    valenceElectrons,
    isAufbauException,
  };
}

/** First ionization energy in kJ/mol for elements 1..103. */
const FIRST_IONIZATION_ENERGIES: Record<number, number> = {
  1: 1312, 2: 2372, 3: 520, 4: 900, 5: 801, 6: 1086, 7: 1402, 8: 1314, 9: 1681, 10: 2081,
  11: 496, 12: 738, 13: 578, 14: 787, 15: 1012, 16: 1000, 17: 1251, 18: 1521, 19: 419, 20: 590,
  21: 633, 22: 659, 23: 651, 24: 653, 25: 717, 26: 762, 27: 760, 28: 737, 29: 745, 30: 906,
  31: 579, 32: 762, 33: 947, 34: 941, 35: 1140, 36: 1351, 37: 403, 38: 549, 39: 600, 40: 640,
  41: 652, 42: 684, 43: 702, 44: 710, 45: 720, 46: 804, 47: 731, 48: 868, 49: 558, 50: 709,
  51: 834, 52: 869, 53: 1008, 54: 1170, 55: 376, 56: 503, 57: 538, 58: 534, 59: 527, 60: 533,
  61: 540, 62: 545, 63: 547, 64: 593, 65: 566, 66: 573, 67: 581, 68: 589, 69: 597, 70: 603,
  71: 524, 72: 659, 73: 761, 74: 770, 75: 760, 76: 840, 77: 880, 78: 870, 79: 890, 80: 1007,
  81: 589, 82: 716, 83: 703, 84: 812, 85: 899, 86: 1037, 87: 380, 88: 509, 89: 499, 90: 587,
  91: 568, 92: 598, 93: 605, 94: 581, 95: 576, 96: 578, 97: 598, 98: 606, 99: 619, 100: 627,
  101: 635, 102: 642, 103: 470,
};

export function getFirstIonizationEnergy(atomicNumber: number): number | null {
  return FIRST_IONIZATION_ENERGIES[atomicNumber] ?? null;
}

export function getIonizationEnergyRange(): { min: number; max: number } {
  const vals = Object.values(FIRST_IONIZATION_ENERGIES);
  return { min: Math.min(...vals), max: Math.max(...vals) };
}

export interface FlameColorInfo {
  label: string;
  hex: string;
  wavelengthNm?: string;
}

const FLAME_COLORS: Record<string, FlameColorInfo> = {
  Li: { label: "Crimson Red", hex: "#e11d48", wavelengthNm: "671 nm" },
  Na: { label: "Intense Yellow", hex: "#eab308", wavelengthNm: "589 nm" },
  K: { label: "Lilac / Violet", hex: "#a855f7", wavelengthNm: "766 nm" },
  Rb: { label: "Red-Violet", hex: "#c026d3", wavelengthNm: "780 nm" },
  Cs: { label: "Blue-Violet", hex: "#6366f1", wavelengthNm: "455 nm" },
  Ca: { label: "Brick Red / Orange", hex: "#ea580c", wavelengthNm: "622 nm" },
  Sr: { label: "Scarlet Red", hex: "#dc2626", wavelengthNm: "650 nm" },
  Ba: { label: "Apple Green", hex: "#65a30d", wavelengthNm: "524 nm" },
  Cu: { label: "Blue-Green", hex: "#0d9488", wavelengthNm: "510 nm" },
  B: { label: "Bright Green", hex: "#16a34a", wavelengthNm: "546 nm" },
  Pb: { label: "Pale Blue-White", hex: "#60a5fa" },
};

export function getFlameColor(symbol: string): FlameColorInfo | null {
  return FLAME_COLORS[symbol] ?? null;
}

const SUBSCRIPT_DIGITS: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
};

function toSubscriptCount(n: number): string {
  if (n <= 1) return "";
  return String(n)
    .split("")
    .map((d) => SUBSCRIPT_DIGITS[d] ?? d)
    .join("");
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export type BondPredictionType =
  | "Noble Gas (Inert)"
  | "Metallic"
  | "Ionic"
  | "Polar Covalent"
  | "Nonpolar Covalent";

export interface ElementComparisonResult {
  deltaEN: number | null;
  bondType: BondPredictionType;
  predictedFormula: string | null;
  rationale: string;
  massDiff: number;
  radiusDiff: number | null;
  ionizationA: number | null;
  ionizationB: number | null;
}

const METAL_CATEGORIES = new Set([
  "alkali-metal",
  "alkaline-earth",
  "transition",
  "post-transition",
  "lanthanide",
  "actinide",
]);

function pickCationState(states?: number[]): number | null {
  if (!states || states.length === 0) return null;
  const positives = states.filter((s) => s > 0);
  if (positives.length === 0) return null;
  return positives[0];
}

function pickAnionState(states?: number[]): number | null {
  if (!states || states.length === 0) return null;
  const negatives = states.filter((s) => s < 0);
  if (negatives.length === 0) return null;
  return Math.abs(negatives[0]);
}

/** Compare two elements, predict their bond character, and suggest a binary formula. */
export function compareElements(a: Element, b: Element): ElementComparisonResult {
  const ionizationA = getFirstIonizationEnergy(a.number);
  const ionizationB = getFirstIonizationEnergy(b.number);
  const massDiff = Number(Math.abs(a.mass - b.mass).toFixed(3));
  const radiusDiff =
    a.atomicRadius !== undefined && b.atomicRadius !== undefined
      ? Math.abs(a.atomicRadius - b.atomicRadius)
      : null;

  const deltaEN =
    a.electronegativity !== undefined && b.electronegativity !== undefined
      ? Number(Math.abs(a.electronegativity - b.electronegativity).toFixed(2))
      : null;

  if (a.category === "noble-gas" || b.category === "noble-gas") {
    return {
      deltaEN,
      bondType: "Noble Gas (Inert)",
      predictedFormula: null,
      rationale:
        "Noble gases possess filled valence shells and rarely form stable binary compounds under standard conditions.",
      massDiff,
      radiusDiff,
      ionizationA,
      ionizationB,
    };
  }

  const aMetal = METAL_CATEGORIES.has(a.category);
  const bMetal = METAL_CATEGORIES.has(b.category);

  let bondType: BondPredictionType;
  let rationale: string;

  if (aMetal && bMetal) {
    bondType = "Metallic";
    rationale = "Both elements are metals, sharing delocalized valence electrons in a metallic lattice or alloy.";
  } else if (deltaEN !== null && deltaEN >= 1.7) {
    bondType = "Ionic";
    rationale = `Large electronegativity difference (ΔEN = ${deltaEN}) favors complete electron transfer to form ions.`;
  } else if (aMetal !== bMetal && deltaEN !== null && deltaEN >= 1.4) {
    bondType = "Ionic";
    rationale = `Metal + nonmetal combination (ΔEN = ${deltaEN}) typically forms an ionic crystal lattice.`;
  } else if (deltaEN !== null && deltaEN >= 0.4) {
    bondType = "Polar Covalent";
    rationale = `Moderate electronegativity difference (ΔEN = ${deltaEN}) creates an unequal, polarized shared electron pair.`;
  } else {
    bondType = "Nonpolar Covalent";
    rationale =
      deltaEN !== null
        ? `Small electronegativity difference (ΔEN = ${deltaEN}) shares electrons nearly equally.`
        : "Similar electronegativities favor covalent electron sharing.";
  }

  let predictedFormula: string | null = null;
  if (a.symbol === b.symbol) {
    const diatomics = new Set(["H", "N", "O", "F", "Cl", "Br", "I"]);
    predictedFormula = diatomics.has(a.symbol) ? `${a.symbol}₂` : a.symbol;
  } else if (bondType !== "Metallic") {
    const enA = a.electronegativity ?? 1.5;
    const enB = b.electronegativity ?? 1.5;
    const [moreElectropos, moreElectroneg] = enA <= enB ? [a, b] : [b, a];
    const catCharge = pickCationState(moreElectropos.oxidationStates);
    const anCharge = pickAnionState(moreElectroneg.oxidationStates);
    if (catCharge && anCharge) {
      const divisor = gcd(catCharge, anCharge);
      const countPos = anCharge / divisor;
      const countNeg = catCharge / divisor;
      predictedFormula = `${moreElectropos.symbol}${toSubscriptCount(countPos)}${moreElectroneg.symbol}${toSubscriptCount(countNeg)}`;
    }
  }

  return {
    deltaEN,
    bondType,
    predictedFormula,
    rationale,
    massDiff,
    radiusDiff,
    ionizationA,
    ionizationB,
  };
}

export interface SeriesTrendPoint {
  symbol: string;
  name: string;
  number: number;
  atomicRadius: number | null;
  electronegativity: number | null;
  ionizationEnergy: number | null;
}

/** Return sorted trend points for a Period (1..7) or main Group column (1..18). */
export function getSeriesTrend(
  elements: Element[] = ELEMENTS,
  mode: "period" | "group",
  index: number,
): SeriesTrendPoint[] {
  const filtered =
    mode === "period"
      ? elements.filter((el) => el.row === index)
      : elements.filter((el) => el.col === index && el.row <= 7);

  return filtered
    .slice()
    .sort((a, b) => a.number - b.number)
    .map((el) => ({
      symbol: el.symbol,
      name: el.name,
      number: el.number,
      atomicRadius: el.atomicRadius ?? null,
      electronegativity: el.electronegativity ?? null,
      ionizationEnergy: getFirstIonizationEnergy(el.number),
    }));
}
