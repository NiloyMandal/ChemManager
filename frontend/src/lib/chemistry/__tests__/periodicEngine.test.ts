import { describe, it, expect } from "vitest";
import { ELEMENTS } from "@/data/periodic-table-data";
import {
  parseElectronConfig,
  getFirstIonizationEnergy,
  getIonizationEnergyRange,
  getFlameColor,
  compareElements,
  getSeriesTrend,
} from "../periodicEngine";

describe("periodicEngine", () => {
  it("parses condensed electron configs, shells, Hund orbital boxes, and Aufbau exceptions", () => {
    const carbon = parseElectronConfig("1s² 2s² 2p²", 6);
    expect(carbon.shells).toEqual([2, 4]);
    expect(carbon.block).toBe("p");
    expect(carbon.isAufbauException).toBe(false);
    const pBox = carbon.valenceSubshells.find((s) => s.label === "2p");
    expect(pBox?.orbitals).toEqual([
      { spinUp: true, spinDown: false },
      { spinUp: true, spinDown: false },
      { spinUp: false, spinDown: false },
    ]);

    const chromium = parseElectronConfig("[Ar] 3d⁵ 4s¹", 24);
    expect(chromium.shells).toEqual([2, 8, 13, 1]);
    expect(chromium.block).toBe("d");
    expect(chromium.isAufbauException).toBe(true);

    const helium = parseElectronConfig("1s²", 2);
    expect(helium.block).toBe("s");
    expect(helium.shells).toEqual([2]);

    const lanthanum = parseElectronConfig("[Xe] 5d¹ 6s²", 57);
    expect(lanthanum.block).toBe("f");
  });

  it("provides ionization energy and flame test data", () => {
    expect(getFirstIonizationEnergy(1)).toBe(1312);
    expect(getFirstIonizationEnergy(2)).toBe(2372);
    const range = getIonizationEnergyRange();
    expect(range.min).toBeGreaterThan(300);
    expect(range.max).toBe(2372);

    expect(getFlameColor("Na")?.label).toContain("Yellow");
    expect(getFlameColor("Cu")?.label).toContain("Green");
    expect(getFlameColor("C")).toBeNull();
  });

  it("compares element pairs and predicts bond type and binary formula", () => {
    const na = ELEMENTS.find((e) => e.symbol === "Na")!;
    const cl = ELEMENTS.find((e) => e.symbol === "Cl")!;
    const nacl = compareElements(na, cl);
    expect(nacl.bondType).toBe("Ionic");
    expect(nacl.predictedFormula).toBe("NaCl");
    expect(nacl.deltaEN).toBeCloseTo(2.23, 2);

    const mg = ELEMENTS.find((e) => e.symbol === "Mg")!;
    const mgcl2 = compareElements(mg, cl);
    expect(mgcl2.bondType).toBe("Ionic");
    expect(mgcl2.predictedFormula).toBe("MgCl₂");

    const he = ELEMENTS.find((e) => e.symbol === "He")!;
    const inert = compareElements(na, he);
    expect(inert.bondType).toBe("Noble Gas (Inert)");
    expect(inert.predictedFormula).toBeNull();
  });

  it("returns sorted Period and Group trend series", () => {
    const p2 = getSeriesTrend(ELEMENTS, "period", 2);
    expect(p2.map((p) => p.symbol)).toEqual(["Li", "Be", "B", "C", "N", "O", "F", "Ne"]);

    const g1 = getSeriesTrend(ELEMENTS, "group", 1);
    expect(g1.map((p) => p.symbol)).toEqual(["H", "Li", "Na", "K", "Rb", "Cs", "Fr"]);
  });
});
