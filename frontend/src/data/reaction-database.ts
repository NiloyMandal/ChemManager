// Reaction Database - Types and Utility Functions for Chemistry Lab
// Chemicals and reactions are now fetched from the backend API

export type ChemicalType =
  | "acid"
  | "base"
  | "neutral"
  | "indicator"
  | "metal"
  | "salt";

export interface Chemical {
  id: string;
  name: string;
  type: ChemicalType;
  color: string;
  hexColor: string; // For color mixing
  formula: string;
  state: "liquid" | "solid";
  phValue: number; // For pH calculations
}

export interface ReactionResult {
  equation?: string;
  description: string;
  resultColor?: string;
  resultHex?: string;
  bubbles?: boolean;
  precipitate?: "white" | "brown" | "blue" | "green" | "yellow";
  heat?: number; // Temperature increase in Celsius
  phChange?: number; // Resulting pH
  consumesSolids?: boolean;
  safetyWarning?: string;
}

// Helper function to create reaction key from chemical IDs
// Supports pairwise matching for 3+ chemical combos
// reactionDb keys are used for lookup instead of the removed REACTION_DATABASE constant
export function getReactionKey(
  chemicalIds: string[],
  reactionDb: Record<string, ReactionResult>,
  allChemicals: Chemical[],
): string {
  const unique = Array.from(new Set(chemicalIds));

  // Try full key first (includes water) for reactions like k+water
  const fullKey = unique.slice().sort().join("+");
  if (reactionDb[fullKey]) return fullKey;

  // For 3+ chemicals, try all 2-chemical pairs to find a matching reaction
  if (unique.length > 2) {
    // Prioritize non-indicator pairs first (acid+base, metal+acid, etc.)
    const nonIndicators = unique.filter((id) => {
      const chem = allChemicals.find((c) => c.id === id);
      return chem?.type !== "indicator";
    });
    // Try non-indicator pairs first
    for (let i = 0; i < nonIndicators.length; i++) {
      for (let j = i + 1; j < nonIndicators.length; j++) {
        const pairKey = [nonIndicators[i], nonIndicators[j]].sort().join("+");
        if (reactionDb[pairKey]) return pairKey;
      }
    }
    // Then try all pairs (including indicators)
    for (let i = 0; i < unique.length; i++) {
      for (let j = i + 1; j < unique.length; j++) {
        const pairKey = [unique[i], unique[j]].sort().join("+");
        if (reactionDb[pairKey]) return pairKey;
      }
    }
  }

  // Fall back to excluding water for general reactions
  const withoutWater = unique
    .filter((id) => id !== "water")
    .sort()
    .join("+");
  return withoutWater;
}

// Simple color mixing (hex to RGB and back)
export function mixColors(hexColors: string[]): string {
  if (hexColors.length === 0) return "#dbeafe"; // Default water blue
  if (hexColors.length === 1) return hexColors[0];

  // Convert hex to RGB, average, convert back
  const rgbColors = hexColors.map((hex) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result
      ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16),
        }
      : { r: 219, g: 234, b: 254 }; // Fallback
  });

  const avgR = Math.round(
    rgbColors.reduce((sum, c) => sum + c.r, 0) / rgbColors.length,
  );
  const avgG = Math.round(
    rgbColors.reduce((sum, c) => sum + c.g, 0) / rgbColors.length,
  );
  const avgB = Math.round(
    rgbColors.reduce((sum, c) => sum + c.b, 0) / rgbColors.length,
  );

  return `rgb(${avgR}, ${avgG}, ${avgB})`;
}

// Calculate average pH
export function calculatePH(chemicals: Chemical[]): number {
  if (chemicals.length === 0) return 7;
  const total = chemicals.reduce((sum, c) => sum + c.phValue, 0);
  return total / chemicals.length;
}

// Dynamic indicator reaction generator (Bug 1 fix)
// Returns a pH-based color result for any indicator + acid/base combo
export function getIndicatorReaction(
  chemicals: Chemical[],
): ReactionResult | null {
  const indicators = chemicals.filter((c) => c.type === "indicator");
  const nonIndicators = chemicals.filter((c) => c.type !== "indicator");

  if (indicators.length === 0 || nonIndicators.length === 0) return null;

  // Calculate pH of the non-indicator chemicals
  const pH = calculatePH(nonIndicators);
  const indicator = indicators[0]; // Use the first indicator

  if (indicator.id === "universal") {
    // Universal Indicator: full rainbow pH scale
    if (pH < 3)
      return {
        equation: "pH Test",
        description: `Universal Indicator turns RED in strong acid (pH ~${pH.toFixed(1)}).`,
        resultHex: "#dc2626",
        phChange: pH,
      };
    if (pH < 5)
      return {
        equation: "pH Test",
        description: `Universal Indicator turns ORANGE in acid (pH ~${pH.toFixed(1)}).`,
        resultHex: "#f97316",
        phChange: pH,
      };
    if (pH < 6)
      return {
        equation: "pH Test",
        description: `Universal Indicator turns YELLOW in weak acid (pH ~${pH.toFixed(1)}).`,
        resultHex: "#eab308",
        phChange: pH,
      };
    if (pH <= 8)
      return {
        equation: "pH Test",
        description: `Universal Indicator turns GREEN in neutral solution (pH ~${pH.toFixed(1)}).`,
        resultHex: "#22c55e",
        phChange: pH,
      };
    if (pH <= 11)
      return {
        equation: "pH Test",
        description: `Universal Indicator turns BLUE in base (pH ~${pH.toFixed(1)}).`,
        resultHex: "#2563eb",
        phChange: pH,
      };
    return {
      equation: "pH Test",
      description: `Universal Indicator turns PURPLE in strong base (pH ~${pH.toFixed(1)}).`,
      resultHex: "#7c3aed",
      phChange: pH,
    };
  }

  if (indicator.id === "phenolphthalein") {
    if (pH >= 8.2)
      return {
        equation: "pH Indicator Test",
        description: "Phenolphthalein turns PINK in basic solution!",
        resultHex: "#ec4899",
        phChange: pH,
      };
    return {
      equation: "pH Indicator Test",
      description:
        "Phenolphthalein remains COLORLESS in acidic/neutral solution.",
      resultHex: "#f8fafc",
      phChange: pH,
    };
  }

  if (indicator.id === "litmus") {
    if (pH < 6)
      return {
        equation: "pH Indicator Test",
        description: `Litmus turns RED in acidic solution (pH ~${pH.toFixed(1)}).`,
        resultHex: "#ef4444",
        phChange: pH,
      };
    if (pH > 8)
      return {
        equation: "pH Indicator Test",
        description: `Litmus turns BLUE in basic solution (pH ~${pH.toFixed(1)}).`,
        resultHex: "#3b82f6",
        phChange: pH,
      };
    return {
      equation: "pH Indicator Test",
      description: `Litmus stays PURPLE in neutral solution (pH ~${pH.toFixed(1)}).`,
      resultHex: "#a855f7",
      phChange: pH,
    };
  }

  return null;
}
