import { describe, it, expect } from "vitest";
import {
  analyzeOrganicGraph,
  generateRingBonds,
  generateFunctionalGroupStamp,
  generateZigZagChain,
  ORGANIC_CHALLENGES,
  verifyOrganicChallenge,
} from "../organicEngine";

describe("organicEngine", () => {
  it("computes live formula, molar mass, IHD, rings, and SMILES for benzene and ethanol", () => {
    const benzeneBonds = generateRingBonds("benzene", { x: 300, y: 300 }, 50);
    const benzeneAnalysis = analyzeOrganicGraph(benzeneBonds, []);
    expect(benzeneAnalysis.formula).toBe("C6H6");
    expect(benzeneAnalysis.molarMass).toBeCloseTo(78.11, 1);
    expect(benzeneAnalysis.ihd).toBe(4);
    expect(benzeneAnalysis.ringCount).toBe(1);
    expect(benzeneAnalysis.valenceErrors).toHaveLength(0);
    expect(benzeneAnalysis.smiles).toContain("1");

    const ethanol = analyzeOrganicGraph(
      [
        { start: { x: 0, y: 0 }, end: { x: 50, y: 0 }, type: "single" },
        { start: { x: 50, y: 0 }, end: { x: 100, y: 0 }, type: "single" },
      ],
      [{ position: { x: 100, y: 0 }, label: "O" }],
    );
    expect(ethanol.formula).toBe("C2H6O");
    expect(ethanol.smiles).toBe("CCO");
    expect(ethanol.valenceErrors).toHaveLength(0);
  });

  it("flags over-valent carbon (5 bonds)", () => {
    const c = { x: 200, y: 200 };
    const overvalent = analyzeOrganicGraph(
      [
        { start: c, end: { x: 250, y: 200 }, type: "double" },
        { start: c, end: { x: 150, y: 200 }, type: "double" },
        { start: c, end: { x: 200, y: 150 }, type: "single" },
      ],
      [],
    );
    expect(overvalent.valenceErrors.length).toBe(1);
    expect(overvalent.valenceErrors[0].message).toContain("max 4");
  });

  it("generates functional groups, zig-zag chains, and verifies challenges", () => {
    const cooh = generateFunctionalGroupStamp("COOH", { x: 100, y: 100 });
    expect(cooh.bonds.length).toBe(3);
    expect(cooh.atomLabels.map((l) => l.label)).toEqual(["O", "O"]);

    const chain = generateZigZagChain({ x: 0, y: 0 }, { x: 130, y: 0 }, 50);
    expect(chain.carbonCount).toBeGreaterThanOrEqual(3);
    expect(chain.bonds.length).toBe(chain.carbonCount - 1);

    const ethyneChallenge = ORGANIC_CHALLENGES.find((c) => c.id === "ethyne")!;
    const ethyneGraph = analyzeOrganicGraph(
      [{ start: { x: 0, y: 0 }, end: { x: 50, y: 0 }, type: "triple" }],
      [],
    );
    expect(verifyOrganicChallenge(ethyneChallenge, ethyneGraph).passed).toBe(true);
  });
});
