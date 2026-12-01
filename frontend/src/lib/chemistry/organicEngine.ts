export interface CanvasPoint {
  x: number;
  y: number;
}

export type CanvasBondKind = "single" | "double" | "triple" | "wedge" | "dash";

export interface CanvasBond {
  start: CanvasPoint;
  end: CanvasPoint;
  type: CanvasBondKind;
}

export interface CanvasAtomLabel {
  position: CanvasPoint;
  label: string;
}

export interface FormalCharge {
  position: CanvasPoint;
  symbol: "+" | "-" | "•" | ":";
}

export type MechanismArrowKind =
  | "curved_full"
  | "curved_half"
  | "reaction"
  | "equilibrium"
  | "resonance";

export interface MechanismArrow {
  start: CanvasPoint;
  end: CanvasPoint;
  kind: MechanismArrowKind;
}

export interface AnalyzedVertex {
  id: number;
  x: number;
  y: number;
  elem: string;
  bondOrderSum: number;
  implicitH: number;
  maxValence: number;
  isOvervalent: boolean;
  charge: number;
  radical: boolean;
}

export interface OrganicGraphAnalysis {
  vertices: AnalyzedVertex[];
  formula: string;
  formulaDisplay: string;
  molarMass: number;
  ihd: number;
  ringCount: number;
  atomCounts: Record<string, number>;
  smiles: string;
  valenceErrors: Array<{ vertexId: number; x: number; y: number; message: string }>;
}

const ATOMIC_MASSES: Record<string, number> = {
  C: 12.011,
  H: 1.008,
  O: 15.999,
  N: 14.007,
  S: 32.06,
  P: 30.974,
  F: 18.998,
  Cl: 35.45,
  Br: 79.904,
  I: 126.904,
};

const NEUTRAL_VALENCES: Record<string, number> = {
  C: 4,
  N: 3,
  O: 2,
  S: 2,
  P: 3,
  F: 1,
  Cl: 1,
  Br: 1,
  I: 1,
  H: 1,
};

const SUBSCRIPTS: Record<string, string> = {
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

function toSubscript(n: number): string {
  if (n <= 1) return "";
  return String(n)
    .split("")
    .map((d) => SUBSCRIPTS[d] ?? d)
    .join("");
}

function bondOrderValue(kind: CanvasBondKind): number {
  if (kind === "double") return 2;
  if (kind === "triple") return 3;
  return 1;
}

function bondSmilesPrefix(order: number): string {
  if (order === 2) return "=";
  if (order === 3) return "#";
  return "";
}

/**
 * Analyze the 2D organic graph in real time for formula, molar mass, IHD, valence errors, and SMILES.
 */
export function analyzeOrganicGraph(
  bonds: CanvasBond[],
  atomLabels: CanvasAtomLabel[],
  charges: FormalCharge[] = [],
  snapThreshold = 15,
): OrganicGraphAnalysis {
  const pts: Array<{ x: number; y: number; elem: string; charge: number; radical: boolean }> = [];

  const getOrCreateVertex = (p: CanvasPoint, defaultElem = "C"): number => {
    for (let i = 0; i < pts.length; i++) {
      if (Math.hypot(pts[i].x - p.x, pts[i].y - p.y) <= snapThreshold) {
        return i;
      }
    }
    pts.push({ x: p.x, y: p.y, elem: defaultElem, charge: 0, radical: false });
    return pts.length - 1;
  };

  const edges: Array<{ a: number; b: number; order: number }> = [];
  for (const bond of bonds) {
    const a = getOrCreateVertex(bond.start, "C");
    const b = getOrCreateVertex(bond.end, "C");
    if (a === b) continue;
    edges.push({ a, b, order: bondOrderValue(bond.type) });
  }

  for (const lbl of atomLabels) {
    const idx = getOrCreateVertex(lbl.position, lbl.label);
    pts[idx].elem = lbl.label;
  }

  for (const ch of charges) {
    const idx = getOrCreateVertex(ch.position, "C");
    if (ch.symbol === "+") pts[idx].charge += 1;
    else if (ch.symbol === "-") pts[idx].charge -= 1;
    else if (ch.symbol === "•") pts[idx].radical = true;
  }

  if (pts.length === 0) {
    return {
      vertices: [],
      formula: "—",
      formulaDisplay: "—",
      molarMass: 0,
      ihd: 0,
      ringCount: 0,
      atomCounts: {},
      smiles: "",
      valenceErrors: [],
    };
  }

  const adj: Array<Array<{ to: number; order: number }>> = pts.map(() => []);
  const bondOrderSum = pts.map(() => 0);

  for (const e of edges) {
    bondOrderSum[e.a] += e.order;
    bondOrderSum[e.b] += e.order;
    adj[e.a].push({ to: e.b, order: e.order });
    adj[e.b].push({ to: e.a, order: e.order });
  }

  const valenceErrors: Array<{ vertexId: number; x: number; y: number; message: string }> = [];
  const atomCounts: Record<string, number> = {};

  const vertices: AnalyzedVertex[] = pts.map((p, idx) => {
    const baseValence = NEUTRAL_VALENCES[p.elem] ?? 4;
    let maxValence = baseValence;
    if (p.elem === "N" && p.charge > 0) maxValence = 4;
    else if (p.elem === "O" && p.charge > 0) maxValence = 3;
    else if ((p.elem === "O" || p.elem === "S" || p.elem === "N") && p.charge < 0) {
      maxValence = Math.max(0, baseValence - 1);
    } else if (p.elem === "C" && p.charge !== 0) {
      maxValence = 3;
    }
    if (p.radical && maxValence > 1) maxValence -= 1;

    const sum = bondOrderSum[idx];
    const isOvervalent = sum > maxValence;
    const implicitH = p.elem === "H" ? 0 : Math.max(0, maxValence - sum);

    if (isOvervalent) {
      valenceErrors.push({
        vertexId: idx,
        x: p.x,
        y: p.y,
        message: `${p.elem} has ${sum} bonds (max ${maxValence})`,
      });
    }

    atomCounts[p.elem] = (atomCounts[p.elem] ?? 0) + 1;
    if (implicitH > 0) {
      atomCounts.H = (atomCounts.H ?? 0) + implicitH;
    }

    return {
      id: idx,
      x: p.x,
      y: p.y,
      elem: p.elem,
      bondOrderSum: sum,
      implicitH,
      maxValence,
      isOvervalent,
      charge: p.charge,
      radical: p.radical,
    };
  });

  // Hill system formula
  const orderedElems: string[] = [];
  if (atomCounts.C) {
    orderedElems.push("C");
    if (atomCounts.H) orderedElems.push("H");
    Object.keys(atomCounts)
      .filter((k) => k !== "C" && k !== "H")
      .sort()
      .forEach((k) => orderedElems.push(k));
  } else {
    Object.keys(atomCounts)
      .sort()
      .forEach((k) => orderedElems.push(k));
  }

  const formula = orderedElems
    .map((el) => `${el}${atomCounts[el] > 1 ? atomCounts[el] : ""}`)
    .join("");
  const formulaDisplay = orderedElems
    .map((el) => `${el}${toSubscript(atomCounts[el])}`)
    .join("");

  let molarMass = 0;
  for (const [el, count] of Object.entries(atomCounts)) {
    molarMass += (ATOMIC_MASSES[el] ?? 12.011) * count;
  }
  molarMass = Number(molarMass.toFixed(2));

  const cCount = atomCounts.C ?? 0;
  const hCount = atomCounts.H ?? 0;
  const xCount =
    (atomCounts.F ?? 0) +
    (atomCounts.Cl ?? 0) +
    (atomCounts.Br ?? 0) +
    (atomCounts.I ?? 0);
  const nCount = atomCounts.N ?? 0;
  const ihdRaw = cCount > 0 ? cCount + 1 - (hCount + xCount - nCount) / 2 : 0;
  const ihd = Math.max(0, Number(ihdRaw.toFixed(1)));

  // Connected components for Euler ring count: R = E - V + C
  const seenComp = new Set<number>();
  let components = 0;
  for (let i = 0; i < vertices.length; i++) {
    if (seenComp.has(i)) continue;
    components += 1;
    const queue = [i];
    seenComp.add(i);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const edge of adj[cur]) {
        if (!seenComp.has(edge.to)) {
          seenComp.add(edge.to);
          queue.push(edge.to);
        }
      }
    }
  }
  const ringCount = Math.max(0, edges.length - vertices.length + components);

  // Clean DFS SMILES generator (handles branches & ring closures across components)
  const visited = new Set<number>();
  const ringLabelMap = new Map<string, number>();
  let nextRingId = 1;

  // Pre-assign ring closure ids cleanly using DFS tree edges
  const parentOf = new Array<number>(vertices.length).fill(-1);
  const preVisit = new Set<number>();
  const preDfs = (u: number, p: number) => {
    preVisit.add(u);
    parentOf[u] = p;
    for (const { to } of adj[u]) {
      if (to === p) continue;
      if (!preVisit.has(to)) {
        preDfs(to, u);
      } else {
        const key = u < to ? `${u}-${to}` : `${to}-${u}`;
        if (!ringLabelMap.has(key)) {
          ringLabelMap.set(key, nextRingId++);
        }
      }
    }
  };
  for (let i = 0; i < vertices.length; i++) {
    if (!preVisit.has(i)) preDfs(i, -1);
  }

  const vertexRings = new Map<number, string[]>();
  ringLabelMap.forEach((rid, key) => {
    const [aStr, bStr] = key.split("-");
    const a = Number(aStr);
    const b = Number(bStr);
    const edgeObj = adj[a].find((e) => e.to === b);
    const prefix = edgeObj ? bondSmilesPrefix(edgeObj.order) : "";
    const tag = rid >= 10 ? `%${rid}` : `${rid}`;
    (vertexRings.get(a) ?? vertexRings.set(a, []).get(a)!).push(`${prefix}${tag}`);
    (vertexRings.get(b) ?? vertexRings.set(b, []).get(b)!).push(tag);
  });

  const formatAtomSmiles = (v: AnalyzedVertex): string => {
    const base = v.elem;
    const rings = (vertexRings.get(v.id) ?? []).join("");
    if (v.charge !== 0) {
      const sign = v.charge > 0 ? "+" : "-";
      const mag = Math.abs(v.charge) > 1 ? String(Math.abs(v.charge)) : "";
      return `[${base}${v.implicitH > 0 ? `H${v.implicitH > 1 ? v.implicitH : ""}` : ""}${sign}${mag}]${rings}`;
    }
    return `${base}${rings}`;
  };

  const buildSmiles = (u: number, parent: number): string => {
    visited.add(u);
    let str = formatAtomSmiles(vertices[u]);
    const treeChildren: Array<{ to: number; order: number }> = [];
    for (const edge of adj[u]) {
      if (edge.to === parent) continue;
      const key = u < edge.to ? `${u}-${edge.to}` : `${edge.to}-${u}`;
      if (ringLabelMap.has(key)) continue;
      if (!visited.has(edge.to)) {
        treeChildren.push(edge);
      }
    }

    for (let i = 0; i < treeChildren.length; i++) {
      const child = treeChildren[i];
      if (visited.has(child.to)) continue;
      const bondSym = bondSmilesPrefix(child.order);
      const sub = buildSmiles(child.to, u);
      if (i < treeChildren.length - 1) {
        str += `(${bondSym}${sub})`;
      } else {
        str += `${bondSym}${sub}`;
      }
    }
    return str;
  };

  const componentSmiles: string[] = [];
  for (let i = 0; i < vertices.length; i++) {
    if (!visited.has(i)) {
      componentSmiles.push(buildSmiles(i, -1));
    }
  }

  return {
    vertices,
    formula,
    formulaDisplay,
    molarMass,
    ihd,
    ringCount,
    atomCounts,
    smiles: componentSmiles.join("."),
    valenceErrors,
  };
}

export type RingTemplateKind =
  | "benzene"
  | "cyclohexane"
  | "cyclopentane"
  | "cyclobutane"
  | "cyclopropane"
  | "chair"
  | "naphthalene";

function regularPolygonBonds(
  sides: number,
  center: CanvasPoint,
  radius: number,
  alternatingDoubles = false,
): CanvasBond[] {
  const vertices: CanvasPoint[] = Array.from({ length: sides }, (_, i) => {
    const angle = (i / sides) * Math.PI * 2 - Math.PI / 2;
    return {
      x: Number((center.x + Math.cos(angle) * radius).toFixed(2)),
      y: Number((center.y + Math.sin(angle) * radius).toFixed(2)),
    };
  });
  return vertices.map((pt, i) => ({
    start: pt,
    end: vertices[(i + 1) % sides],
    type: alternatingDoubles && i % 2 === 0 ? "double" : "single",
  }));
}

/** Generate bond geometry for ring templates (optionally anchored to an existing vertex). */
export function generateRingBonds(
  kind: RingTemplateKind,
  clickPos: CanvasPoint,
  bondLength = 50,
  attachVertex?: CanvasPoint | null,
): CanvasBond[] {
  const center: CanvasPoint = attachVertex
    ? { x: attachVertex.x, y: attachVertex.y + bondLength }
    : clickPos;

  switch (kind) {
    case "benzene":
      return regularPolygonBonds(6, center, bondLength, true);
    case "cyclohexane":
      return regularPolygonBonds(6, center, bondLength, false);
    case "cyclopentane": {
      const r = bondLength / (2 * Math.sin(Math.PI / 5));
      return regularPolygonBonds(5, attachVertex ? { x: attachVertex.x, y: attachVertex.y + r } : clickPos, r, false);
    }
    case "cyclobutane": {
      const r = bondLength / Math.SQRT2;
      return regularPolygonBonds(4, attachVertex ? { x: attachVertex.x, y: attachVertex.y + r } : clickPos, r, false);
    }
    case "cyclopropane": {
      const r = bondLength / Math.sqrt(3);
      return regularPolygonBonds(3, attachVertex ? { x: attachVertex.x, y: attachVertex.y + r } : clickPos, r, false);
    }
    case "chair": {
      const cx = clickPos.x;
      const cy = clickPos.y;
      const pts: CanvasPoint[] = [
        { x: cx - 55, y: cy + 8 },
        { x: cx - 20, y: cy - 16 },
        { x: cx + 22, y: cy + 2 },
        { x: cx + 55, y: cy - 12 },
        { x: cx + 20, y: cy + 16 },
        { x: cx - 22, y: cy - 2 },
      ];
      return pts.map((pt, i) => ({
        start: pt,
        end: pts[(i + 1) % 6],
        type: "single",
      }));
    }
    case "naphthalene": {
      const r = bondLength;
      const dx = Math.sqrt(3) * r;
      const c1 = center;
      const c2 = { x: center.x + dx, y: center.y };
      const ring1 = regularPolygonBonds(6, c1, r, true);
      const v2: CanvasPoint[] = Array.from({ length: 6 }, (_, i) => {
        const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
        return {
          x: Number((c2.x + Math.cos(angle) * r).toFixed(2)),
          y: Number((c2.y + Math.sin(angle) * r).toFixed(2)),
        };
      });
      // Avoid duplicating the shared edge (vertices 4-5 on left ring match vertices 2-1 on right ring)
      const ring2Extra: CanvasBond[] = [
        { start: v2[5], end: v2[0], type: "double" },
        { start: v2[0], end: v2[1], type: "single" },
        { start: v2[1], end: v2[2], type: "double" },
        { start: v2[2], end: v2[3], type: "single" },
        { start: v2[4], end: v2[5], type: "single" },
      ];
      return [...ring1, ...ring2Extra];
    }
  }
}

export type FunctionalGroupKind =
  | "OH"
  | "COOH"
  | "CHO"
  | "NH2"
  | "NO2"
  | "CN"
  | "OCH3";

/** Generate bonds and atom labels for a 1-click functional group attachment. */
export function generateFunctionalGroupStamp(
  kind: FunctionalGroupKind,
  anchor: CanvasPoint,
  angleRad = -Math.PI / 6,
  bondLength = 50,
): { bonds: CanvasBond[]; atomLabels: CanvasAtomLabel[] } {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const ptAt = (dist: number, offsetAngle = 0): CanvasPoint => ({
    x: Number((anchor.x + Math.cos(angleRad + offsetAngle) * dist).toFixed(2)),
    y: Number((anchor.y + Math.sin(angleRad + offsetAngle) * dist).toFixed(2)),
  });
  const end = ptAt(bondLength);

  switch (kind) {
    case "OH":
      return {
        bonds: [{ start: anchor, end, type: "single" }],
        atomLabels: [{ position: end, label: "O" }],
      };
    case "NH2":
      return {
        bonds: [{ start: anchor, end, type: "single" }],
        atomLabels: [{ position: end, label: "N" }],
      };
    case "OCH3": {
      const methyl: CanvasPoint = {
        x: Number((end.x + Math.cos(angleRad + Math.PI / 3) * bondLength).toFixed(2)),
        y: Number((end.y + Math.sin(angleRad + Math.PI / 3) * bondLength).toFixed(2)),
      };
      return {
        bonds: [
          { start: anchor, end, type: "single" },
          { start: end, end: methyl, type: "single" },
        ],
        atomLabels: [{ position: end, label: "O" }],
      };
    }
    case "CN": {
      const nPt: CanvasPoint = {
        x: Number((end.x + cos * bondLength).toFixed(2)),
        y: Number((end.y + sin * bondLength).toFixed(2)),
      };
      return {
        bonds: [
          { start: anchor, end, type: "single" },
          { start: end, end: nPt, type: "triple" },
        ],
        atomLabels: [{ position: nPt, label: "N" }],
      };
    }
    case "CHO": {
      const oPt: CanvasPoint = {
        x: Number((end.x + Math.cos(angleRad - Math.PI / 3) * bondLength).toFixed(2)),
        y: Number((end.y + Math.sin(angleRad - Math.PI / 3) * bondLength).toFixed(2)),
      };
      return {
        bonds: [
          { start: anchor, end, type: "single" },
          { start: end, end: oPt, type: "double" },
        ],
        atomLabels: [{ position: oPt, label: "O" }],
      };
    }
    case "COOH": {
      const carbonylO: CanvasPoint = {
        x: Number((end.x + Math.cos(angleRad - Math.PI / 3) * bondLength).toFixed(2)),
        y: Number((end.y + Math.sin(angleRad - Math.PI / 3) * bondLength).toFixed(2)),
      };
      const hydroxylO: CanvasPoint = {
        x: Number((end.x + Math.cos(angleRad + Math.PI / 3) * bondLength).toFixed(2)),
        y: Number((end.y + Math.sin(angleRad + Math.PI / 3) * bondLength).toFixed(2)),
      };
      return {
        bonds: [
          { start: anchor, end, type: "single" },
          { start: end, end: carbonylO, type: "double" },
          { start: end, end: hydroxylO, type: "single" },
        ],
        atomLabels: [
          { position: carbonylO, label: "O" },
          { position: hydroxylO, label: "O" },
        ],
      };
    }
    case "NO2": {
      const o1: CanvasPoint = {
        x: Number((end.x + Math.cos(angleRad - Math.PI / 3) * bondLength).toFixed(2)),
        y: Number((end.y + Math.sin(angleRad - Math.PI / 3) * bondLength).toFixed(2)),
      };
      const o2: CanvasPoint = {
        x: Number((end.x + Math.cos(angleRad + Math.PI / 3) * bondLength).toFixed(2)),
        y: Number((end.y + Math.sin(angleRad + Math.PI / 3) * bondLength).toFixed(2)),
      };
      return {
        bonds: [
          { start: anchor, end, type: "single" },
          { start: end, end: o1, type: "double" },
          { start: end, end: o2, type: "single" },
        ],
        atomLabels: [
          { position: end, label: "N" },
          { position: o1, label: "O" },
          { position: o2, label: "O" },
        ],
      };
    }
  }
}

/** Generate a realistic 120-degree zig-zag carbon chain between start and cursor end. */
export function generateZigZagChain(
  start: CanvasPoint,
  end: CanvasPoint,
  bondLength = 50,
): { bonds: CanvasBond[]; carbonCount: number } {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy);
  const stepX = bondLength * Math.cos(Math.PI / 6); // 43.3px horizontal projection per 30 deg zig-zag
  const segments = Math.max(1, Math.min(14, Math.round(dist / stepX)));

  const baseAngle = Math.atan2(dy, dx);
  const cosB = Math.cos(baseAngle);
  const sinB = Math.sin(baseAngle);
  const stepY = bondLength * Math.sin(Math.PI / 6);

  const pts: CanvasPoint[] = [start];
  for (let i = 1; i <= segments; i++) {
    const localX = i * stepX;
    const localY = i % 2 === 1 ? -stepY : 0;
    pts.push({
      x: Number((start.x + localX * cosB - localY * sinB).toFixed(2)),
      y: Number((start.y + localX * sinB + localY * cosB).toFixed(2)),
    });
  }

  const bonds: CanvasBond[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    bonds.push({ start: pts[i], end: pts[i + 1], type: "single" });
  }
  return { bonds, carbonCount: pts.length };
}

export interface OrganicChallenge {
  id: string;
  name: string;
  hint: string;
  expectedFormula: string;
  minIhd: number;
  maxIhd: number;
  requiredRings?: number;
  requiredElements?: Record<string, number>;
}

export const ORGANIC_CHALLENGES: OrganicChallenge[] = [
  {
    id: "ethanol",
    name: "Ethanol",
    hint: "2-carbon chain attached to an -OH group (C₂H₆O).",
    expectedFormula: "C2H6O",
    minIhd: 0,
    maxIhd: 0,
    requiredElements: { C: 2, O: 1 },
  },
  {
    id: "propane",
    name: "Propane",
    hint: "3-carbon saturated alkane chain (C₃H₈).",
    expectedFormula: "C3H8",
    minIhd: 0,
    maxIhd: 0,
    requiredElements: { C: 3 },
  },
  {
    id: "ethene",
    name: "Ethene",
    hint: "2 carbons joined by a double bond (C₂H₄).",
    expectedFormula: "C2H4",
    minIhd: 1,
    maxIhd: 1,
    requiredElements: { C: 2 },
  },
  {
    id: "ethyne",
    name: "Ethyne (Acetylene)",
    hint: "2 carbons joined by a triple bond (C₂H₂).",
    expectedFormula: "C2H2",
    minIhd: 2,
    maxIhd: 2,
    requiredElements: { C: 2 },
  },
  {
    id: "benzene",
    name: "Benzene",
    hint: "6-carbon aromatic ring with 3 alternating double bonds (C₆H₆).",
    expectedFormula: "C6H6",
    minIhd: 4,
    maxIhd: 4,
    requiredRings: 1,
    requiredElements: { C: 6 },
  },
  {
    id: "cyclohexane",
    name: "Cyclohexane",
    hint: "Saturated 6-carbon ring (C₆H₁₂).",
    expectedFormula: "C6H12",
    minIhd: 1,
    maxIhd: 1,
    requiredRings: 1,
    requiredElements: { C: 6 },
  },
  {
    id: "acetone",
    name: "Propanone (Acetone)",
    hint: "3-carbon chain with a carbonyl (=O) on the central carbon (C₃H₆O).",
    expectedFormula: "C3H6O",
    minIhd: 1,
    maxIhd: 1,
    requiredElements: { C: 3, O: 1 },
  },
  {
    id: "acetic-acid",
    name: "Ethanoic (Acetic) Acid",
    hint: "2-carbon carboxylic acid: methyl carbon + -COOH group (C₂H₄O₂).",
    expectedFormula: "C2H4O2",
    minIhd: 1,
    maxIhd: 1,
    requiredElements: { C: 2, O: 2 },
  },
  {
    id: "phenol",
    name: "Phenol",
    hint: "Benzene ring attached to an -OH group (C₆H₆O).",
    expectedFormula: "C6H6O",
    minIhd: 4,
    maxIhd: 4,
    requiredRings: 1,
    requiredElements: { C: 6, O: 1 },
  },
  {
    id: "propan-2-ol",
    name: "Propan-2-ol (Isopropanol)",
    hint: "3-carbon chain with -OH on carbon #2 (C₃H₈O).",
    expectedFormula: "C3H8O",
    minIhd: 0,
    maxIhd: 0,
    requiredElements: { C: 3, O: 1 },
  },
];

export function verifyOrganicChallenge(
  challenge: OrganicChallenge,
  analysis: OrganicGraphAnalysis,
): { passed: boolean; feedback: string } {
  if (analysis.vertices.length === 0) {
    return {
      passed: false,
      feedback: `Canvas is empty. Try drawing ${challenge.name}.`,
    };
  }
  if (analysis.valenceErrors.length > 0) {
    return {
      passed: false,
      feedback: `Fix valence error first: ${analysis.valenceErrors[0].message}.`,
    };
  }
  if (analysis.formula !== challenge.expectedFormula) {
    return {
      passed: false,
      feedback: `Your structure has formula ${analysis.formulaDisplay} (IHD ${analysis.ihd}), expected ${challenge.expectedFormula}.`,
    };
  }
  if (
    challenge.requiredRings !== undefined &&
    analysis.ringCount !== challenge.requiredRings
  ) {
    return {
      passed: false,
      feedback: `Formula matches, but found ${analysis.ringCount} ring(s) instead of ${challenge.requiredRings}.`,
    };
  }
  if (analysis.ihd < challenge.minIhd || analysis.ihd > challenge.maxIhd) {
    return {
      passed: false,
      feedback: `Check bond unsaturation (IHD ${analysis.ihd}, expected ${challenge.minIhd}).`,
    };
  }
  return {
    passed: true,
    feedback: `Great work! Valid ${challenge.name} structure (${analysis.formulaDisplay}, ${analysis.molarMass} g/mol).`,
  };
}
