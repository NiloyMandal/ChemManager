// molecularData.ts - Data-driven molecular definitions with CPK standards
import {
  CPK_ELEMENTS,
  type AtomData,
  type BondData,
  type BondOrder,
  type MoleculeData,
  type CPKElementInfo,
} from "@/lib/chemistry/molecule3dEngine";

export type { AtomData, BondData, BondOrder, MoleculeData, CPKElementInfo };

// 1. CPK Standard Colors & Radii (extended 27-element palette)
export const ELEMENTS: Record<string, CPKElementInfo> = CPK_ELEMENTS;

// Helper to build a 2x2x2 NaCl rock-salt cubic unit cell
function buildNaClLattice(): MoleculeData {
  const atoms: AtomData[] = [];
  const bonds: BondData[] = [];
  const spacing = 2.0;
  const idxMap = new Map<string, number>();

  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      for (let iz = 0; iz < 2; iz++) {
        const isNa = (ix + iy + iz) % 2 === 0;
        const idx = atoms.length;
        atoms.push({
          elem: isNa ? "Na" : "Cl",
          pos: [
            (ix - 0.5) * spacing,
            (iy - 0.5) * spacing,
            (iz - 0.5) * spacing,
          ],
        });
        idxMap.set(`${ix},${iy},${iz}`, idx);
      }
    }
  }

  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      for (let iz = 0; iz < 2; iz++) {
        const cur = idxMap.get(`${ix},${iy},${iz}`)!;
        const nbrs = [
          idxMap.get(`${ix + 1},${iy},${iz}`),
          idxMap.get(`${ix},${iy + 1},${iz}`),
          idxMap.get(`${ix},${iy},${iz + 1}`),
        ];
        for (const n of nbrs) {
          if (n !== undefined) bonds.push([cur, n, 1]);
        }
      }
    }
  }

  return {
    name: "NaCl Lattice",
    formula: "NaCl (Cubic)",
    description: "2×2×2 alternating rock-salt ionic crystal lattice unit cell.",
    atoms,
    bonds,
  };
}

// 3. Molecule Definitions (scalable JSON-like structure with bond orders)
export const MOLECULES: Record<string, MoleculeData> = {
  methane: {
    name: "Methane",
    formula: "CH₄",
    description: "Tetrahedral sp³ alkane (bond angle 109.5°, nonpolar).",
    atoms: [
      { elem: "C", pos: [0, 0, 0] },
      { elem: "H", pos: [0.63, 0.63, 0.63] },
      { elem: "H", pos: [0.63, -0.63, -0.63] },
      { elem: "H", pos: [-0.63, 0.63, -0.63] },
      { elem: "H", pos: [-0.63, -0.63, 0.63] },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
      [0, 4, 1],
    ],
  },

  water: {
    name: "Water",
    formula: "H₂O",
    description: "Bent VSEPR geometry (104.5°) with two lone pairs on oxygen.",
    atoms: [
      { elem: "O", pos: [0, 0, 0] },
      { elem: "H", pos: [0.76, -0.59, 0] },
      { elem: "H", pos: [-0.76, -0.59, 0] },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
    ],
  },

  benzene: {
    name: "Benzene",
    formula: "C₆H₆",
    description: "Planar aromatic 6-carbon ring with delocalized π bonds (order 1.5).",
    atoms: [
      { elem: "C", pos: [1.4, 0, 0] },
      { elem: "C", pos: [0.7, 1.21, 0] },
      { elem: "C", pos: [-0.7, 1.21, 0] },
      { elem: "C", pos: [-1.4, 0, 0] },
      { elem: "C", pos: [-0.7, -1.21, 0] },
      { elem: "C", pos: [0.7, -1.21, 0] },
      { elem: "H", pos: [2.48, 0, 0] },
      { elem: "H", pos: [1.24, 2.15, 0] },
      { elem: "H", pos: [-1.24, 2.15, 0] },
      { elem: "H", pos: [-2.48, 0, 0] },
      { elem: "H", pos: [-1.24, -2.15, 0] },
      { elem: "H", pos: [1.24, -2.15, 0] },
    ],
    bonds: [
      [0, 1, 1.5],
      [1, 2, 1.5],
      [2, 3, 1.5],
      [3, 4, 1.5],
      [4, 5, 1.5],
      [5, 0, 1.5],
      [0, 6, 1],
      [1, 7, 1],
      [2, 8, 1],
      [3, 9, 1],
      [4, 10, 1],
      [5, 11, 1],
    ],
  },

  ammonia: {
    name: "Ammonia",
    formula: "NH₃",
    description: "Trigonal pyramidal molecule (107°) with one lone pair on nitrogen.",
    atoms: [
      { elem: "N", pos: [0, 0.25, 0] },
      { elem: "H", pos: [0.94, -0.35, 0] },
      { elem: "H", pos: [-0.47, -0.35, 0.81] },
      { elem: "H", pos: [-0.47, -0.35, -0.81] },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
    ],
  },

  ethanol: {
    name: "Ethanol",
    formula: "C₂H₅OH",
    description: "Primary alcohol with polar hydroxyl (-OH) functional group.",
    atoms: [
      { elem: "C", pos: [-1.2, 0, 0] },
      { elem: "H", pos: [-1.2, 0.9, 0] },
      { elem: "H", pos: [-1.7, -0.4, 0.8] },
      { elem: "H", pos: [-1.7, -0.4, -0.8] },
      { elem: "C", pos: [0.2, 0, 0] },
      { elem: "H", pos: [0.2, -0.9, 0] },
      { elem: "H", pos: [0.2, 0.5, 0.9] },
      { elem: "O", pos: [1.0, 0.5, -0.5] },
      { elem: "H", pos: [1.8, 0.2, -0.2] },
    ],
    bonds: [
      [0, 4, 1],
      [4, 7, 1],
      [7, 8, 1],
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
      [4, 5, 1],
      [4, 6, 1],
    ],
  },

  carbonDioxide: {
    name: "Carbon Dioxide",
    formula: "CO₂",
    description: "Linear sp molecule (180°) with two C=O double bonds and zero net dipole.",
    atoms: [
      { elem: "C", pos: [0, 0, 0] },
      { elem: "O", pos: [-1.16, 0, 0] },
      { elem: "O", pos: [1.16, 0, 0] },
    ],
    bonds: [
      [0, 1, 2],
      [0, 2, 2],
    ],
  },

  hydrogenPeroxide: {
    name: "Hydrogen Peroxide",
    formula: "H₂O₂",
    description: "Skewed peroxide O–O single bond (~111.5° dihedral angle).",
    atoms: [
      { elem: "O", pos: [-0.73, 0, 0] },
      { elem: "O", pos: [0.73, 0, 0] },
      { elem: "H", pos: [-1.1, 0.72, 0.52] },
      { elem: "H", pos: [1.1, -0.72, -0.52] },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [1, 3, 1],
    ],
  },

  ethene: {
    name: "Ethene",
    formula: "C₂H₄",
    description: "Planar sp² alkene (120°) featuring a rigid C=C double bond.",
    atoms: [
      { elem: "C", pos: [-0.67, 0, 0] },
      { elem: "C", pos: [0.67, 0, 0] },
      { elem: "H", pos: [-1.24, 0.93, 0] },
      { elem: "H", pos: [-1.24, -0.93, 0] },
      { elem: "H", pos: [1.24, 0.93, 0] },
      { elem: "H", pos: [1.24, -0.93, 0] },
    ],
    bonds: [
      [0, 1, 2],
      [0, 2, 1],
      [0, 3, 1],
      [1, 4, 1],
      [1, 5, 1],
    ],
  },

  ethyne: {
    name: "Ethyne",
    formula: "C₂H₂",
    description: "Linear sp alkyne (180°) featuring a C≡C triple bond.",
    atoms: [
      { elem: "C", pos: [-0.6, 0, 0] },
      { elem: "C", pos: [0.6, 0, 0] },
      { elem: "H", pos: [-1.66, 0, 0] },
      { elem: "H", pos: [1.66, 0, 0] },
    ],
    bonds: [
      [0, 1, 3],
      [0, 2, 1],
      [1, 3, 1],
    ],
  },

  ethane: {
    name: "Ethane",
    formula: "C₂H₆",
    description: "Rotates freely around the C–C single bond (staggered vs. eclipsed conformers).",
    atoms: [
      { elem: "C", pos: [-0.77, 0, 0] },
      { elem: "C", pos: [0.77, 0, 0] },
      // Methyl 1 (fixed, staggered at 0/120/240)
      { elem: "H", pos: [-1.14, 1.02, 0] },
      { elem: "H", pos: [-1.14, -0.51, 0.88] },
      { elem: "H", pos: [-1.14, -0.51, -0.88] },
      // Methyl 2 (rotates around C-C axis; starts staggered by 60 deg from Methyl 1)
      { elem: "H", pos: [1.14, -1.02, 0] },
      { elem: "H", pos: [1.14, 0.51, -0.88] },
      { elem: "H", pos: [1.14, 0.51, 0.88] },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
      [0, 4, 1],
      [1, 5, 1],
      [1, 6, 1],
      [1, 7, 1],
    ],
    torsion: {
      axis: [0, 1],
      rotatingIndices: [5, 6, 7],
      barrierKj: 12.1,
      label: "C–C Dihedral Angle",
    },
  },

  sulfuricAcid: {
    name: "Sulfuric Acid",
    formula: "H₂SO₄",
    description: "Tetrahedral sulfur center with two S=O double bonds and two –OH groups.",
    atoms: [
      { elem: "S", pos: [0, 0, 0] },
      { elem: "O", pos: [0, 1.15, 0.85] },
      { elem: "O", pos: [0, 1.15, -0.85] },
      { elem: "O", pos: [1.18, -0.92, 0] },
      { elem: "O", pos: [-1.18, -0.92, 0] },
      { elem: "H", pos: [1.95, -0.55, 0.4] },
      { elem: "H", pos: [-1.95, -0.55, -0.4] },
    ],
    bonds: [
      [0, 1, 2],
      [0, 2, 2],
      [0, 3, 1],
      [0, 4, 1],
      [3, 5, 1],
      [4, 6, 1],
    ],
  },

  naclLattice: buildNaClLattice(),
};

// Utility: Get molecule keys for UI
export const getMoleculeKeys = (): Array<keyof typeof MOLECULES> => {
  return Object.keys(MOLECULES) as Array<keyof typeof MOLECULES>;
};
