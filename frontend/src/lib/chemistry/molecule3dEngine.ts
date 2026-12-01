export type BondOrder = 1 | 2 | 3 | 1.5;

export type AtomData = {
  elem: string;
  pos: [number, number, number];
};

export type BondData = [number, number] | [number, number, BondOrder];

export interface MoleculeTorsionConfig {
  axis: [number, number];
  rotatingIndices: number[];
  barrierKj: number;
  label: string;
}

export interface MoleculeData {
  name: string;
  formula: string;
  description?: string;
  atoms: AtomData[];
  bonds: BondData[];
  torsion?: MoleculeTorsionConfig;
}

export interface APIMolecule {
  id: number;
  name: string;
  formula?: string;
  description?: string;
  atoms_data?: Array<{ elem: string; pos: [number, number, number] }>;
  bonds_data?: Array<[number, number] | [number, number, BondOrder]>;
  torsion?: MoleculeTorsionConfig;
}

export interface CPKElementInfo {
  color: string;
  radius: number;
  vdwRadius: number;
  covalentRadius: number;
  electronegativity: number;
  valence: number;
  lonePairBaseValence: number;
  label: string;
}

export const CPK_ELEMENTS: Record<string, CPKElementInfo> = {
  C: { color: "#333333", radius: 0.7, vdwRadius: 1.7, covalentRadius: 0.76, electronegativity: 2.55, valence: 4, lonePairBaseValence: 4, label: "Carbon" },
  H: { color: "#FFFFFF", radius: 0.35, vdwRadius: 1.2, covalentRadius: 0.31, electronegativity: 2.2, valence: 1, lonePairBaseValence: 0, label: "Hydrogen" },
  O: { color: "#F00000", radius: 0.6, vdwRadius: 1.52, covalentRadius: 0.66, electronegativity: 3.44, valence: 2, lonePairBaseValence: 6, label: "Oxygen" },
  N: { color: "#3050F8", radius: 0.65, vdwRadius: 1.55, covalentRadius: 0.71, electronegativity: 3.04, valence: 3, lonePairBaseValence: 5, label: "Nitrogen" },
  F: { color: "#90E050", radius: 0.55, vdwRadius: 1.47, covalentRadius: 0.57, electronegativity: 3.98, valence: 1, lonePairBaseValence: 7, label: "Fluorine" },
  Cl: { color: "#1FF01F", radius: 0.75, vdwRadius: 1.75, covalentRadius: 1.02, electronegativity: 3.16, valence: 1, lonePairBaseValence: 7, label: "Chlorine" },
  Br: { color: "#A62929", radius: 0.82, vdwRadius: 1.85, covalentRadius: 1.2, electronegativity: 2.96, valence: 1, lonePairBaseValence: 7, label: "Bromine" },
  I: { color: "#940094", radius: 0.9, vdwRadius: 1.98, covalentRadius: 1.39, electronegativity: 2.66, valence: 1, lonePairBaseValence: 7, label: "Iodine" },
  S: { color: "#FFFF30", radius: 0.8, vdwRadius: 1.8, covalentRadius: 1.05, electronegativity: 2.58, valence: 2, lonePairBaseValence: 6, label: "Sulfur" },
  P: { color: "#FF8000", radius: 0.75, vdwRadius: 1.8, covalentRadius: 1.07, electronegativity: 2.19, valence: 3, lonePairBaseValence: 5, label: "Phosphorus" },
  B: { color: "#FFB5B5", radius: 0.68, vdwRadius: 1.92, covalentRadius: 0.84, electronegativity: 2.04, valence: 3, lonePairBaseValence: 3, label: "Boron" },
  Si: { color: "#F0C8A0", radius: 0.82, vdwRadius: 2.1, covalentRadius: 1.11, electronegativity: 1.9, valence: 4, lonePairBaseValence: 4, label: "Silicon" },
  Li: { color: "#CC80FF", radius: 0.78, vdwRadius: 1.82, covalentRadius: 1.28, electronegativity: 0.98, valence: 1, lonePairBaseValence: 0, label: "Lithium" },
  Na: { color: "#AB5CF2", radius: 0.85, vdwRadius: 2.27, covalentRadius: 1.66, electronegativity: 0.93, valence: 1, lonePairBaseValence: 0, label: "Sodium" },
  K: { color: "#8F40D4", radius: 0.95, vdwRadius: 2.75, covalentRadius: 2.03, electronegativity: 0.82, valence: 1, lonePairBaseValence: 0, label: "Potassium" },
  Mg: { color: "#8AFF00", radius: 0.78, vdwRadius: 1.73, covalentRadius: 1.41, electronegativity: 1.31, valence: 2, lonePairBaseValence: 0, label: "Magnesium" },
  Ca: { color: "#3DFF00", radius: 0.9, vdwRadius: 2.31, covalentRadius: 1.76, electronegativity: 1.0, valence: 2, lonePairBaseValence: 0, label: "Calcium" },
  Al: { color: "#BFA6A6", radius: 0.78, vdwRadius: 1.84, covalentRadius: 1.21, electronegativity: 1.61, valence: 3, lonePairBaseValence: 0, label: "Aluminum" },
  Fe: { color: "#E06633", radius: 0.82, vdwRadius: 1.94, covalentRadius: 1.32, electronegativity: 1.83, valence: 3, lonePairBaseValence: 0, label: "Iron" },
  Cu: { color: "#C88033", radius: 0.82, vdwRadius: 1.4, covalentRadius: 1.32, electronegativity: 1.9, valence: 2, lonePairBaseValence: 0, label: "Copper" },
  Zn: { color: "#7D80B0", radius: 0.8, vdwRadius: 1.39, covalentRadius: 1.22, electronegativity: 1.65, valence: 2, lonePairBaseValence: 0, label: "Zinc" },
  Ag: { color: "#C0C0C0", radius: 0.86, vdwRadius: 1.72, covalentRadius: 1.45, electronegativity: 1.93, valence: 1, lonePairBaseValence: 0, label: "Silver" },
  Au: { color: "#FFD123", radius: 0.88, vdwRadius: 1.66, covalentRadius: 1.36, electronegativity: 2.54, valence: 1, lonePairBaseValence: 0, label: "Gold" },
  He: { color: "#D9FFFF", radius: 0.5, vdwRadius: 1.4, covalentRadius: 0.28, electronegativity: 0, valence: 0, lonePairBaseValence: 2, label: "Helium" },
  Ne: { color: "#B3E3F5", radius: 0.58, vdwRadius: 1.54, covalentRadius: 0.58, electronegativity: 0, valence: 0, lonePairBaseValence: 8, label: "Neon" },
  Ar: { color: "#80D1E3", radius: 0.72, vdwRadius: 1.88, covalentRadius: 1.06, electronegativity: 0, valence: 0, lonePairBaseValence: 8, label: "Argon" },
  Xe: { color: "#429EB0", radius: 0.85, vdwRadius: 2.16, covalentRadius: 1.4, electronegativity: 2.6, valence: 4, lonePairBaseValence: 8, label: "Xenon" },
};

export function getElement3DInfo(elem: string): CPKElementInfo {
  return CPK_ELEMENTS[elem] ?? CPK_ELEMENTS.C;
}

export function normalizeBond(bond: BondData): {
  a: number;
  b: number;
  order: BondOrder;
} {
  const order = bond.length >= 3 && bond[2] !== undefined ? bond[2] : 1;
  return { a: bond[0], b: bond[1], order };
}

export function distance3D(
  a: [number, number, number],
  b: [number, number, number],
): number {
  return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
}

export function angleDeg3D(
  a: [number, number, number],
  vertex: [number, number, number],
  c: [number, number, number],
): number {
  const v1: [number, number, number] = [
    a[0] - vertex[0],
    a[1] - vertex[1],
    a[2] - vertex[2],
  ];
  const v2: [number, number, number] = [
    c[0] - vertex[0],
    c[1] - vertex[1],
    c[2] - vertex[2],
  ];
  const len1 = Math.hypot(...v1);
  const len2 = Math.hypot(...v2);
  if (len1 < 1e-6 || len2 < 1e-6) return 0;
  const dot = v1[0] * v2[0] + v1[1] * v2[1] + v1[2] * v2[2];
  const cos = Math.max(-1, Math.min(1, dot / (len1 * len2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

export interface BondDipoleArrow {
  from: [number, number, number];
  to: [number, number, number];
  deltaEN: number;
  magnitude: number;
}

export interface DipoleAnalysisResult {
  bondDipoles: BondDipoleArrow[];
  partialCharges: Record<number, "delta+" | "delta-" | null>;
  netVector: [number, number, number];
  netMagnitude: number;
  isPolar: boolean;
}

/**
 * Compute bond dipole vectors and net molecular dipole from atom coordinates and Pauling EN.
 */
export function computeBondDipoles(
  atoms: AtomData[],
  bonds: BondData[],
): DipoleAnalysisResult {
  const bondDipoles: BondDipoleArrow[] = [];
  const atomScore: Record<number, number> = {};
  let netX = 0;
  let netY = 0;
  let netZ = 0;

  for (const raw of bonds) {
    const { a, b } = normalizeBond(raw);
    const atomA = atoms[a];
    const atomB = atoms[b];
    if (!atomA || !atomB) continue;
    const enA = getElement3DInfo(atomA.elem).electronegativity;
    const enB = getElement3DInfo(atomB.elem).electronegativity;
    const diff = enB - enA;
    const absDiff = Math.abs(diff);

    // Direction goes from partial positive (+) toward partial negative (-)
    const posIdx = diff >= 0 ? a : b;
    const negIdx = diff >= 0 ? b : a;
    const posAtom = atoms[posIdx];
    const negAtom = atoms[negIdx];

    const dx = negAtom.pos[0] - posAtom.pos[0];
    const dy = negAtom.pos[1] - posAtom.pos[1];
    const dz = negAtom.pos[2] - posAtom.pos[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-6) continue;

    const ux = dx / len;
    const uy = dy / len;
    const uz = dz / len;

    netX += ux * absDiff;
    netY += uy * absDiff;
    netZ += uz * absDiff;

    if (absDiff >= 0.35) {
      atomScore[posIdx] = (atomScore[posIdx] ?? 0) + absDiff;
      atomScore[negIdx] = (atomScore[negIdx] ?? 0) - absDiff;
      bondDipoles.push({
        from: posAtom.pos,
        to: negAtom.pos,
        deltaEN: Number(absDiff.toFixed(2)),
        magnitude: absDiff,
      });
    }
  }

  const partialCharges: Record<number, "delta+" | "delta-" | null> = {};
  for (let i = 0; i < atoms.length; i++) {
    const s = atomScore[i] ?? 0;
    if (s > 0.25) partialCharges[i] = "delta+";
    else if (s < -0.25) partialCharges[i] = "delta-";
    else partialCharges[i] = null;
  }

  const netMagnitude = Number(Math.hypot(netX, netY, netZ).toFixed(3));
  return {
    bondDipoles,
    partialCharges,
    netVector: [netX, netY, netZ],
    netMagnitude,
    isPolar: netMagnitude > 0.15,
  };
}

export interface LonePairLobe {
  atomIndex: number;
  atomPos: [number, number, number];
  direction: [number, number, number];
}

function normalizeVec(v: [number, number, number]): [number, number, number] {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len < 1e-6) return [0, 1, 0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

function crossVec(
  a: [number, number, number],
  b: [number, number, number],
): [number, number, number] {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/**
 * Infer VSEPR lone-pair lobe directions on heteroatoms (O, N, S, P, halogens).
 */
export function computeLonePairPositions(
  atoms: AtomData[],
  bonds: BondData[],
): LonePairLobe[] {
  const neighbors: Record<number, Array<{ idx: number; order: BondOrder }>> = {};
  for (const raw of bonds) {
    const { a, b, order } = normalizeBond(raw);
    if (!atoms[a] || !atoms[b]) continue;
    (neighbors[a] ??= []).push({ idx: b, order });
    (neighbors[b] ??= []).push({ idx: a, order });
  }

  const lobes: LonePairLobe[] = [];
  const LONE_PAIR_ELEMS = new Set(["O", "N", "S", "P", "F", "Cl", "Br", "I", "Xe"]);

  atoms.forEach((atom, i) => {
    if (!LONE_PAIR_ELEMS.has(atom.elem)) return;
    const info = getElement3DInfo(atom.elem);
    const bonded = neighbors[i] ?? [];
    if (bonded.length === 0) return;

    const bondOrderSum = bonded.reduce((s, n) => s + n.order, 0);
    // Approximate nonbonding electrons = valence - shared bonds (respecting octet/expanded simple count)
    const nonbonding = Math.max(0, info.lonePairBaseValence - Math.round(bondOrderSum));
    const pairCount = Math.min(3, Math.floor(nonbonding / 2));
    if (pairCount <= 0) return;

    // Average unit vector pointing from center toward neighbors
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;
    const neighborDirs: [number, number, number][] = [];
    for (const n of bonded) {
      const nb = atoms[n.idx];
      const u = normalizeVec([
        nb.pos[0] - atom.pos[0],
        nb.pos[1] - atom.pos[1],
        nb.pos[2] - atom.pos[2],
      ]);
      neighborDirs.push(u);
      sumX += u[0];
      sumY += u[1];
      sumZ += u[2];
    }

    const away = normalizeVec([-sumX, -sumY, -sumZ]);
    const ref: [number, number, number] =
      Math.abs(away[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    let perp = normalizeVec(crossVec(away, ref));
    if (neighborDirs.length >= 2) {
      const planeNormal = normalizeVec(crossVec(neighborDirs[0], neighborDirs[1]));
      if (Math.hypot(...planeNormal) > 0.1) {
        perp = planeNormal;
      }
    }

    if (pairCount === 1) {
      lobes.push({ atomIndex: i, atomPos: atom.pos, direction: away });
    } else if (pairCount === 2) {
      // Spread +/- ~54 deg around away vector along orthogonal plane
      const cosHalf = 0.6;
      const sinHalf = 0.8;
      lobes.push({
        atomIndex: i,
        atomPos: atom.pos,
        direction: normalizeVec([
          away[0] * cosHalf + perp[0] * sinHalf,
          away[1] * cosHalf + perp[1] * sinHalf,
          away[2] * cosHalf + perp[2] * sinHalf,
        ]),
      });
      lobes.push({
        atomIndex: i,
        atomPos: atom.pos,
        direction: normalizeVec([
          away[0] * cosHalf - perp[0] * sinHalf,
          away[1] * cosHalf - perp[1] * sinHalf,
          away[2] * cosHalf - perp[2] * sinHalf,
        ]),
      });
    } else {
      // Three lone pairs (e.g., terminal halogen) rotated 120 deg in cone opposite bond
      const perp2 = normalizeVec(crossVec(away, perp));
      for (let k = 0; k < 3; k++) {
        const theta = (k * 2 * Math.PI) / 3;
        const radialX = perp[0] * Math.cos(theta) + perp2[0] * Math.sin(theta);
        const radialY = perp[1] * Math.cos(theta) + perp2[1] * Math.sin(theta);
        const radialZ = perp[2] * Math.cos(theta) + perp2[2] * Math.sin(theta);
        lobes.push({
          atomIndex: i,
          atomPos: atom.pos,
          direction: normalizeVec([
            away[0] * 0.45 + radialX * 0.89,
            away[1] * 0.45 + radialY * 0.89,
            away[2] * 0.45 + radialZ * 0.89,
          ]),
        });
      }
    }
  });

  return lobes;
}

/**
 * Rotate selected atom indices around the vector defined by `axis` [idxA, idxB] by `angleDeg`.
 */
export function applyDihedralRotation(
  atoms: AtomData[],
  torsion: MoleculeTorsionConfig,
  angleDeg: number,
): AtomData[] {
  if (Math.abs(angleDeg) < 0.001) return atoms;
  const origin = atoms[torsion.axis[0]]?.pos;
  const target = atoms[torsion.axis[1]]?.pos;
  if (!origin || !target) return atoms;

  const k = normalizeVec([
    target[0] - origin[0],
    target[1] - origin[1],
    target[2] - origin[2],
  ]);
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rotSet = new Set(torsion.rotatingIndices);

  return atoms.map((atom, idx) => {
    if (!rotSet.has(idx)) return atom;
    const vx = atom.pos[0] - origin[0];
    const vy = atom.pos[1] - origin[1];
    const vz = atom.pos[2] - origin[2];
    const kCrossV = crossVec(k, [vx, vy, vz]);
    const kDotV = k[0] * vx + k[1] * vy + k[2] * vz;
    return {
      ...atom,
      pos: [
        origin[0] + vx * cos + kCrossV[0] * sin + k[0] * kDotV * (1 - cos),
        origin[1] + vy * cos + kCrossV[1] * sin + k[1] * kDotV * (1 - cos),
        origin[2] + vz * cos + kCrossV[2] * sin + k[2] * kDotV * (1 - cos),
      ],
    };
  });
}

function formatFormulaFromAtoms(atoms: AtomData[]): string {
  const counts: Record<string, number> = {};
  for (const a of atoms) {
    counts[a.elem] = (counts[a.elem] ?? 0) + 1;
  }
  const SUB = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];
  const sub = (n: number) =>
    n <= 1
      ? ""
      : String(n)
          .split("")
          .map((d) => SUB[Number(d)] ?? d)
          .join("");

  const keys = Object.keys(counts);
  const ordered: string[] = [];
  if (counts.C) {
    ordered.push("C");
    if (counts.H) ordered.push("H");
    keys
      .filter((k) => k !== "C" && k !== "H")
      .sort()
      .forEach((k) => ordered.push(k));
  } else {
    keys.sort().forEach((k) => ordered.push(k));
  }
  return ordered.map((el) => `${el}${sub(counts[el])}`).join("") || "Unknown";
}

function inferBondsFromDistances(atoms: AtomData[]): BondData[] {
  const bonds: BondData[] = [];
  for (let i = 0; i < atoms.length; i++) {
    const rA = getElement3DInfo(atoms[i].elem).covalentRadius;
    for (let j = i + 1; j < atoms.length; j++) {
      const rB = getElement3DInfo(atoms[j].elem).covalentRadius;
      const d = distance3D(atoms[i].pos, atoms[j].pos);
      if (d > 0.35 && d <= (rA + rB) * 1.25 + 0.15) {
        bonds.push([i, j, 1]);
      }
    }
  }
  return bonds;
}

/** Parse standard XYZ molecular coordinate format and infer covalent bonds. */
export function parseXYZ(text: string, fallbackName = "Imported XYZ"): MoleculeData {
  const lines = text.replace(/\r/g, "").split("\n");
  if (lines.length < 3) {
    throw new Error("Invalid XYZ file: expected atom count, comment line, and coordinates.");
  }
  const count = Number.parseInt(lines[0].trim(), 10);
  if (!Number.isFinite(count) || count <= 0) {
    throw new Error("Invalid XYZ atom count on line 1.");
  }
  const comment = lines[1]?.trim();
  const atoms: AtomData[] = [];
  for (let i = 2; i < lines.length && atoms.length < count; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 4) {
      throw new Error(`Invalid coordinate row at line ${i + 1}.`);
    }
    const elem = parts[0].charAt(0).toUpperCase() + parts[0].slice(1).toLowerCase();
    const x = Number.parseFloat(parts[1]);
    const y = Number.parseFloat(parts[2]);
    const z = Number.parseFloat(parts[3]);
    if (![x, y, z].every(Number.isFinite)) {
      throw new Error(`Non-numeric coordinates at line ${i + 1}.`);
    }
    atoms.push({ elem, pos: [x, y, z] });
  }
  if (atoms.length === 0) {
    throw new Error("No valid atom coordinates found in XYZ file.");
  }
  const bonds = inferBondsFromDistances(atoms);
  return {
    name: comment || fallbackName,
    formula: formatFormulaFromAtoms(atoms),
    atoms,
    bonds,
  };
}

/** Parse standard MDL V2000 .mol / .sdf structure files preserving bond orders. */
export function parseMolV2000(text: string, fallbackName = "Imported MOL"): MoleculeData {
  const lines = text.replace(/\r/g, "").split("\n");
  if (lines.length < 4) {
    throw new Error("Invalid MOL file: header is too short.");
  }
  const rawTitle = lines[0].trim();
  let countsIdx = lines.findIndex((l) => /V2000/i.test(l));
  if (countsIdx === -1) countsIdx = 3;

  const countsLine = lines[countsIdx] ?? "";
  let atomCount = Number.parseInt(countsLine.slice(0, 3).trim(), 10);
  let bondCount = Number.parseInt(countsLine.slice(3, 6).trim(), 10);
  if (!Number.isFinite(atomCount) || !Number.isFinite(bondCount)) {
    const tokens = countsLine.trim().split(/\s+/);
    atomCount = Number.parseInt(tokens[0] ?? "", 10);
    bondCount = Number.parseInt(tokens[1] ?? "0", 10);
  }
  if (!Number.isFinite(atomCount) || atomCount <= 0) {
    throw new Error("Invalid MOL V2000 atom count.");
  }
  if (!Number.isFinite(bondCount) || bondCount < 0) bondCount = 0;

  const atoms: AtomData[] = [];
  for (let i = 0; i < atomCount; i++) {
    const line = lines[countsIdx + 1 + i];
    if (!line) throw new Error("Unexpected end of atom block in MOL file.");
    const tokens = line.trim().split(/\s+/);
    const x = Number.parseFloat(tokens[0]);
    const y = Number.parseFloat(tokens[1]);
    const z = Number.parseFloat(tokens[2]);
    const rawSym = tokens[3] ?? "C";
    const elem = rawSym.charAt(0).toUpperCase() + rawSym.slice(1).toLowerCase();
    if (![x, y, z].every(Number.isFinite)) {
      throw new Error(`Invalid atom coordinates in MOL block row ${i + 1}.`);
    }
    atoms.push({ elem, pos: [x, y, z] });
  }

  const bonds: BondData[] = [];
  for (let i = 0; i < bondCount; i++) {
    const line = lines[countsIdx + 1 + atomCount + i];
    if (!line) break;
    const fixedA = Number.parseInt(line.slice(0, 3).trim(), 10);
    const fixedB = Number.parseInt(line.slice(3, 6).trim(), 10);
    const fixedOrder = Number.parseInt(line.slice(6, 9).trim(), 10);
    const tokens = line.trim().split(/\s+/);
    const a1 = Number.isFinite(fixedA) ? fixedA : Number.parseInt(tokens[0], 10);
    const b1 = Number.isFinite(fixedB) ? fixedB : Number.parseInt(tokens[1], 10);
    const rawOrder = Number.isFinite(fixedOrder)
      ? fixedOrder
      : Number.parseInt(tokens[2] ?? "1", 10);

    const aIdx = a1 - 1;
    const bIdx = b1 - 1;
    if (
      aIdx >= 0 &&
      bIdx >= 0 &&
      aIdx < atoms.length &&
      bIdx < atoms.length &&
      aIdx !== bIdx
    ) {
      const order: BondOrder =
        rawOrder === 2 ? 2 : rawOrder === 3 ? 3 : rawOrder === 4 ? 1.5 : 1;
      bonds.push([aIdx, bIdx, order]);
    }
  }

  return {
    name: rawTitle || fallbackName,
    formula: formatFormulaFromAtoms(atoms),
    atoms,
    bonds,
  };
}

export interface Studio2DBondInput {
  start: { x: number; y: number };
  end: { x: number; y: number };
  type: "single" | "double" | "triple" | "wedge" | "dash";
}

export interface Studio2DLabelInput {
  position: { x: number; y: number };
  label: string;
}

const TARGET_VALENCES: Record<string, number> = {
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

/**
 * Convert 2D OrganicCanvas bonds and atom labels into an approximate 3D ball-and-stick model
 * with z-offsets for wedge/dash stereochemistry and implicit hydrogens.
 */
export function convert2DCanvasTo3DMolecule(
  bonds: Studio2DBondInput[],
  atomLabels: Studio2DLabelInput[],
  name = "Canvas Structure",
): APIMolecule {
  const SNAP = 15;
  const vertices: Array<{ x: number; y: number; elem: string }> = [];

  const findOrCreateVertex = (pt: { x: number; y: number }, defaultElem = "C"): number => {
    for (let i = 0; i < vertices.length; i++) {
      if (Math.hypot(vertices[i].x - pt.x, vertices[i].y - pt.y) <= SNAP) {
        return i;
      }
    }
    vertices.push({ x: pt.x, y: pt.y, elem: defaultElem });
    return vertices.length - 1;
  };

  const rawEdges: Array<{ a: number; b: number; order: BondOrder; stereo: "none" | "wedge" | "dash" }> = [];
  for (const bond of bonds) {
    const a = findOrCreateVertex(bond.start);
    const b = findOrCreateVertex(bond.end);
    if (a === b) continue;
    const order: BondOrder =
      bond.type === "double" ? 2 : bond.type === "triple" ? 3 : 1;
    const stereo =
      bond.type === "wedge" ? "wedge" : bond.type === "dash" ? "dash" : "none";
    rawEdges.push({ a, b, order, stereo });
  }

  for (const lbl of atomLabels) {
    const idx = findOrCreateVertex(lbl.position, lbl.label);
    vertices[idx].elem = lbl.label;
  }

  if (vertices.length === 0) {
    return {
      id: Date.now(),
      name,
      formula: "CH₄",
      atoms_data: [{ elem: "C", pos: [0, 0, 0] }],
      bonds_data: [],
    };
  }

  // Center and scale ~50px SVG units -> 1.48 Å C-C bond length
  const SCALE = 1.48 / 50;
  const meanX = vertices.reduce((s, v) => s + v.x, 0) / vertices.length;
  const meanY = vertices.reduce((s, v) => s + v.y, 0) / vertices.length;

  const zOffsets = vertices.map(() => 0);
  for (const e of rawEdges) {
    if (e.stereo === "wedge") zOffsets[e.b] += 0.95;
    if (e.stereo === "dash") zOffsets[e.b] -= 0.95;
  }

  const atoms: AtomData[] = vertices.map((v, i) => ({
    elem: v.elem,
    pos: [
      Number(((v.x - meanX) * SCALE).toFixed(3)),
      Number((-(v.y - meanY) * SCALE).toFixed(3)),
      Number(zOffsets[i].toFixed(3)),
    ],
  }));

  const bonds3D: BondData[] = rawEdges.map((e) => [e.a, e.b, e.order]);

  // Add implicit hydrogens in 3D space
  const bondOrderSum = vertices.map(() => 0);
  const neighbors: number[][] = vertices.map(() => []);
  for (const e of rawEdges) {
    bondOrderSum[e.a] += e.order;
    bondOrderSum[e.b] += e.order;
    neighbors[e.a].push(e.b);
    neighbors[e.b].push(e.a);
  }

  const heavyCount = vertices.length;
  for (let i = 0; i < heavyCount; i++) {
    const elem = atoms[i].elem;
    const targetValence = TARGET_VALENCES[elem];
    if (!targetValence) continue;
    const neededH = Math.max(0, targetValence - Math.round(bondOrderSum[i]));
    if (neededH === 0) continue;

    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;
    for (const nIdx of neighbors[i]) {
      sumX += atoms[nIdx].pos[0] - atoms[i].pos[0];
      sumY += atoms[nIdx].pos[1] - atoms[i].pos[1];
      sumZ += atoms[nIdx].pos[2] - atoms[i].pos[2];
    }
    const away =
      neighbors[i].length > 0
        ? normalizeVec([-sumX, -sumY, -sumZ])
        : ([1, 0, 0] as [number, number, number]);
    const ref: [number, number, number] =
      Math.abs(away[2]) < 0.85 ? [0, 0, 1] : [0, 1, 0];
    const p1 = normalizeVec(crossVec(away, ref));
    const p2 = normalizeVec(crossVec(away, p1));
    const hLen = elem === "C" ? 1.09 : 0.98;

    for (let h = 0; h < neededH; h++) {
      let dir = away;
      if (neededH === 2) {
        const s = h === 0 ? 1 : -1;
        dir = normalizeVec([
          away[0] * 0.6 + p1[0] * 0.8 * s,
          away[1] * 0.6 + p1[1] * 0.8 * s,
          away[2] * 0.6 + p1[2] * 0.8 * s,
        ]);
      } else if (neededH >= 3) {
        const phi = (h * 2 * Math.PI) / neededH;
        const rx = p1[0] * Math.cos(phi) + p2[0] * Math.sin(phi);
        const ry = p1[1] * Math.cos(phi) + p2[1] * Math.sin(phi);
        const rz = p1[2] * Math.cos(phi) + p2[2] * Math.sin(phi);
        dir = normalizeVec([
          away[0] * 0.45 + rx * 0.89,
          away[1] * 0.45 + ry * 0.89,
          away[2] * 0.45 + rz * 0.89,
        ]);
      }
      const hIdx = atoms.length;
      atoms.push({
        elem: "H",
        pos: [
          Number((atoms[i].pos[0] + dir[0] * hLen).toFixed(3)),
          Number((atoms[i].pos[1] + dir[1] * hLen).toFixed(3)),
          Number((atoms[i].pos[2] + dir[2] * hLen).toFixed(3)),
        ],
      });
      bonds3D.push([i, hIdx, 1]);
    }
  }

  return {
    id: Date.now(),
    name,
    formula: formatFormulaFromAtoms(atoms),
    description: "Converted from your 2D Organic Canvas sketch.",
    atoms_data: atoms,
    bonds_data: bonds3D,
  };
}

export const STUDIO_3D_TRANSFER_KEY = "chemmanager_custom_3d_molecule";

export function saveStudio3DMolecule(molecule: APIMolecule): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STUDIO_3D_TRANSFER_KEY, JSON.stringify(molecule));
  } catch {
    // Ignore storage quota errors
  }
}

export function consumeStudio3DMolecule(): APIMolecule | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STUDIO_3D_TRANSFER_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(STUDIO_3D_TRANSFER_KEY);
    const parsed = JSON.parse(raw) as APIMolecule;
    if (parsed && Array.isArray(parsed.atoms_data) && parsed.atoms_data.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
