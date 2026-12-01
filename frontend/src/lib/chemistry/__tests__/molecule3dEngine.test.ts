import { describe, it, expect } from "vitest";
import { MOLECULES } from "@/components/molecularData";
import {
  normalizeBond,
  distance3D,
  angleDeg3D,
  computeBondDipoles,
  computeLonePairPositions,
  applyDihedralRotation,
  parseXYZ,
  parseMolV2000,
  convert2DCanvasTo3DMolecule,
} from "../molecule3dEngine";

describe("molecule3dEngine", () => {
  it("normalizes legacy 2-tuple bonds and multi-order 3-tuple bonds", () => {
    expect(normalizeBond([0, 1])).toEqual({ a: 0, b: 1, order: 1 });
    expect(normalizeBond([1, 2, 2])).toEqual({ a: 1, b: 2, order: 2 });
    expect(normalizeBond([0, 1, 1.5])).toEqual({ a: 0, b: 1, order: 1.5 });
  });

  it("calculates exact 3D distances and bond angles", () => {
    expect(distance3D([0, 0, 0], [3, 4, 0])).toBeCloseTo(5, 4);
    expect(angleDeg3D([-1, 0, 0], [0, 0, 0], [1, 0, 0])).toBeCloseTo(180, 2);
    expect(angleDeg3D([1, 0, 0], [0, 0, 0], [0, 1, 0])).toBeCloseTo(90, 2);
  });

  it("identifies water as polar with 2 lone pairs and CO2 as nonpolar", () => {
    const waterDipole = computeBondDipoles(MOLECULES.water.atoms, MOLECULES.water.bonds);
    expect(waterDipole.isPolar).toBe(true);
    expect(waterDipole.partialCharges[0]).toBe("delta-");
    expect(waterDipole.partialCharges[1]).toBe("delta+");

    const waterLonePairs = computeLonePairPositions(MOLECULES.water.atoms, MOLECULES.water.bonds);
    expect(waterLonePairs.length).toBe(2);

    const co2Dipole = computeBondDipoles(
      MOLECULES.carbonDioxide.atoms,
      MOLECULES.carbonDioxide.bonds,
    );
    expect(co2Dipole.isPolar).toBe(false);
    expect(co2Dipole.netMagnitude).toBeLessThan(0.05);

    const nh3LonePairs = computeLonePairPositions(
      MOLECULES.ammonia.atoms,
      MOLECULES.ammonia.bonds,
    );
    expect(nh3LonePairs.length).toBe(1);
  });

  it("rotates ethane dihedral atoms cleanly", () => {
    const ethane = MOLECULES.ethane;
    const rotated = applyDihedralRotation(ethane.atoms, ethane.torsion!, 60);
    // C atoms stay fixed, rotating H5 changes coordinates while distance to C1 stays constant
    expect(rotated[0].pos).toEqual(ethane.atoms[0].pos);
    expect(rotated[5].pos[2]).not.toBeCloseTo(ethane.atoms[5].pos[2], 2);
    const distBefore = distance3D(ethane.atoms[1].pos, ethane.atoms[5].pos);
    const distAfter = distance3D(rotated[1].pos, rotated[5].pos);
    expect(distAfter).toBeCloseTo(distBefore, 3);
  });

  it("parses XYZ and MOL V2000 files", () => {
    const xyz = `3
Water Molecule
O  0.000  0.000  0.000
H  0.760 -0.590  0.000
H -0.760 -0.590  0.000`;
    const parsedXyz = parseXYZ(xyz);
    expect(parsedXyz.name).toBe("Water Molecule");
    expect(parsedXyz.atoms.length).toBe(3);
    expect(parsedXyz.bonds.length).toBe(2);
    expect(parsedXyz.formula).toBe("H₂O");

    const mol = `Ethene
  ChemManager

  2  1  0  0  0  0            999 V2000
   -0.6700    0.0000    0.0000 C   0  0  0
    0.6700    0.0000    0.0000 C   0  0  0
  1  2  2  0
M  END`;
    const parsedMol = parseMolV2000(mol);
    expect(parsedMol.name).toBe("Ethene");
    expect(parsedMol.atoms.length).toBe(2);
    expect(parsedMol.bonds).toEqual([[0, 1, 2]]);
  });

  it("converts a 2D OrganicCanvas sketch into an interactive 3D molecule", () => {
    const mol3d = convert2DCanvasTo3DMolecule(
      [
        { start: { x: 100, y: 100 }, end: { x: 150, y: 100 }, type: "single" },
        { start: { x: 150, y: 100 }, end: { x: 190, y: 130 }, type: "wedge" },
      ],
      [{ position: { x: 190, y: 130 }, label: "O" }],
      "Ethanol",
    );
    expect(mol3d.name).toBe("Ethanol");
    expect(mol3d.formula).toBe("C₂H₆O");
    expect(mol3d.atoms_data!.some((a) => a.elem === "H")).toBe(true);
    expect(mol3d.atoms_data!.some((a) => a.pos[2] > 0.5)).toBe(true);
  });
});
