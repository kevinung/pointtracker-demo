import { money } from "./format";
import type { LedgerEntry } from "./types";

/** What a change to a balance is called, on screen and in exports. */
export function entryLabel(entry: LedgerEntry): string {
  if (entry.file !== null) return entry.kind === "undone" ? `Import undone: ${entry.file}` : `Imported from ${entry.file}`;
  if (entry.paidCents !== null) return `${entry.kind === "undone" ? "Undone: points bought" : "Bought"} for ${money(entry.paidCents)}`;
  if (entry.kind === "starting") return "Starting balance";
  if (entry.kind === "adjusted") return "Balance updated";
  return `${entry.kind === "undone" ? "Undone" : "Booked"}: ${entry.what}`;
}
