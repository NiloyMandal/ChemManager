/** Shared configuration constants for the Admin dashboard */

export const BATCH_OPTIONS = [
  "JEE Advanced",
  "JEE Mains",
  "NEET",
  "Foundation",
] as const;

export type BatchOption = (typeof BATCH_OPTIONS)[number];
