/**
 * Centralized type definitions for ChemMastery (Frontend-Only Mock)
 */

export type UserRole = "STUDENT" | "ADMIN" | "PARENT";

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  token?: string;
}

export interface StudentStats {
  id: string;
  userId: string;
  points: number;
  streak: number;
  rank: number | null;
}

export interface StudentProfile extends User {
  studentStats: StudentStats | null;
}

export interface Resource {
  id: string;
  title: string;
  type: "VIDEO" | "DOCUMENT" | "INTERACTIVE" | "SIMULATION";
  url: string;
  access: "FREE" | "PREMIUM";
  tags: string[];
}

// Session types for NextAuth
export interface SessionUser {
  id: string;
  email: string;
  name?: string | null;
  image?: string | null;
  role: UserRole;
  token?: string;
}

export interface CustomSession {
  user: SessionUser;
  expires: string;
}

// Chemistry Lab types — aligned with @/data/reaction-database.ts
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
  hexColor: string;
  formula: string;
  state: "solid" | "liquid";
  phValue: number;
}

export interface ReactionResult {
  equation?: string;
  description: string;
  resultColor?: string;
  resultHex?: string;
  bubbles?: boolean;
  precipitate?: "white" | "brown" | "blue" | "green" | "yellow";
  heat?: number;
  phChange?: number;
  consumesSolids?: boolean;
  safetyWarning?: string;
}
