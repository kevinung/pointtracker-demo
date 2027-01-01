import { toCsv, type Written } from "./csv";
import { plainValue } from "./format";
import { entryLabel } from "./ledger";
import { type CheckStatus, type LedgerEntry, type Program, STATUS_NAMES } from "./types";

export const BALANCE_COLUMNS = ["Program", "Points", "Cents per point", "Expires on"];
export const CHECK_COLUMNS = ["Date", "Program", "Booked or skipped", "What", "Cash price", "Cash due", "Points", "Points you'd have earned", "Most you'd pay", "Cents per point"];
/** Worked out, so it's in the export and ignored by an import. */
export const RESULT_COLUMN = "Better than cash";

export type ExportCheck = {
  day: string; program: string; status: CheckStatus; what: string; cashCents: number; dueCents: number;
  points: number; missedPoints: number; maxCashCents: number | null; value: number; betterCents: number;
};
export type ExportEntry = LedgerEntry & { program: string; after: number };

/** "450.00" or "-12.50", so a spreadsheet reads it as a number. */
const amount = (cents: number): Written => ({ number: `${cents < 0 ? "-" : ""}${plainValue(Math.abs(cents))}` });

export const balancesCsv = (programs: Program[]) =>
  toCsv([BALANCE_COLUMNS, ...programs.flatMap((p) => (p.balance === null ? [] : [[p.name, p.balance, amount(p.value), p.expiresOn]]))]);

export const checksCsv = (checks: ExportCheck[]) =>
  toCsv([[...CHECK_COLUMNS, RESULT_COLUMN], ...checks.map((c) => [
    c.day, c.program, STATUS_NAMES[c.status], c.what, amount(c.cashCents), amount(c.dueCents), c.points, c.missedPoints,
    c.maxCashCents === null ? null : amount(c.maxCashCents), amount(c.value), amount(c.betterCents),
  ])]);

export const historyCsv = (entries: ExportEntry[]) =>
  toCsv([["Date", "Program", "What", "Change", "Balance after"], ...entries.map((e) => [e.day, e.program, entryLabel(e), e.points, e.after])]);

export const emptyCsv = (kind: "balances" | "checks") => toCsv([kind === "balances" ? BALANCE_COLUMNS : CHECK_COLUMNS]);
