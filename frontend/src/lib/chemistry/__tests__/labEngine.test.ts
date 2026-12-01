import { describe, it, expect } from "vitest";
import type { Chemical } from "@/data/reaction-database";
import {
  calculateTitrationPH,
  getIndicatorColorAtPH,
  generateTitrationCurve,
  detectFlameTest,
  runLitmusTest,
  runSplintTest,
  calculateStoichiometry,
  formulaContainsElement,
  findMatching3DMoleculeKey,
} from "../labEngine";

describe("labEngine", () => {
  it("computes accurate strong acid-strong base and weak acid titration pH & curve", () => {
    // 25 mL 0.1 M HCl + 25 mL 0.1 M NaOH -> equivalence at pH 7.0
    expect(
      calculateTitrationPH("strong_acid_strong_base", 25, 0.1, 25, 0.1),
    ).toBeCloseTo(7.0, 2);
    expect(
      calculateTitrationPH("strong_acid_strong_base", 25, 0.1, 0, 0.1),
    ).toBeCloseTo(1.0, 2);

    // Weak acid + strong base equivalence is basic (> 7)
    const eqWeak = calculateTitrationPH("weak_acid_strong_base", 25, 0.1, 25, 0.1);
    expect(eqWeak).toBeGreaterThan(8);

    const curve = generateTitrationCurve("strong_acid_strong_base", 25, 0.1, 0.1);
    expect(curve.equivalenceVolumeMl).toBe(25);
    expect(curve.points.length).toBeGreaterThan(50);

    expect(getIndicatorColorAtPH("phenolphthalein", 9.0).label).toContain("Pink");
    expect(getIndicatorColorAtPH("phenolphthalein", 4.0).label).toBe("Colorless");
  });

  it("performs qualitative flame, litmus, splint, and stoichiometry checks", () => {
    const hcl: Chemical = {
      id: "hcl",
      name: "Hydrochloric Acid",
      type: "acid",
      color: "bg-red-100",
      hexColor: "#fee2e2",
      formula: "HCl",
      state: "liquid",
      phValue: 1,
    };
    const naoh: Chemical = {
      id: "naoh",
      name: "Sodium Hydroxide",
      type: "base",
      color: "bg-blue-100",
      hexColor: "#dbeafe",
      formula: "NaOH",
      state: "liquid",
      phValue: 13,
    };

    expect(detectFlameTest([naoh]).metal).toBe("Na");
    expect(runLitmusTest(2.0).bluePaper).toBe("Turns Red");
    expect(runSplintTest([hcl], { description: "Hydrogen gas bubbles", bubbles: true, equation: "Zn + 2HCl -> ZnCl2 + H2" }).gas).toBe("H₂");

    const stoich = calculateStoichiometry([
      { chemical: hcl, volumeMl: 50, molarity: 1.0 },
      { chemical: naoh, volumeMl: 25, molarity: 1.0 },
    ]);
    expect(stoich.totalVolumeMl).toBe(75);
    expect(stoich.weightedPH).toBeLessThan(2);
    expect(stoich.limitingNote).toContain("Sodium Hydroxide");
  });

  it("matches element tokens in formulas and maps chemicals to 3D models", () => {
    expect(formulaContainsElement("NaOH", "Na")).toBe(true);
    expect(formulaContainsElement("NaCl", "N")).toBe(false);
    expect(formulaContainsElement("NH₃", "N")).toBe(true);
    expect(findMatching3DMoleculeKey("H₂SO₄")).toBe("sulfuricAcid");
    expect(findMatching3DMoleculeKey("Water")).toBe("water");
  });
});
