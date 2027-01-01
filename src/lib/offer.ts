// Reads an offer as someone types it, and checks it the same way when it's saved.
import type { Level, OfferKind } from "./buying";
import { MAX_POINTS, readPoints } from "./format";

export const MAX_LEVELS = 5;
const MAX_PERCENT: Record<OfferKind, number> = { bonus: 300, off: 90 };

const INCOMPLETE = "Enter the points and the percent for each level.";

/** What's wrong with the levels, or null when they're fine. */
export function badLevels(kind: OfferKind, levels: unknown): string | null {
  if (!Array.isArray(levels) || levels.length === 0 || levels.length > MAX_LEVELS) return INCOMPLETE;
  let last = 0;
  for (const level of levels as unknown[]) {
    if (!Array.isArray(level) || level.length !== 2 || !level.every((n) => Number.isSafeInteger(n) && n > 0) || level[0] > MAX_POINTS) return INCOMPLETE;
    if (level[1] > MAX_PERCENT[kind]) return "That percent looks too high. Check it.";
    if (level[0] <= last) return "Each level needs its own number of points.";
    last = level[0];
  }
  return null;
}

/** The typed rows as levels, smallest first. Rows left empty don't count. */
export function readLevels(kind: OfferKind, rows: [from: string, percent: string][]): { levels: Level[] } | { error: string } {
  const levels = rows
    .filter((row) => row.some((text) => text.trim()))
    .map(([from, percent]): Level => [readPoints(from) ?? 0, readPoints(percent.replace("%", "")) ?? 0])
    .sort((a, b) => a[0] - b[0]);
  const error = badLevels(kind, levels);
  return error ? { error } : { levels };
}
