import type { OwnLimit, OwnOffer, Purchase } from "@/lib/buying";
import type { Card } from "@/lib/conversion";
import { addDays } from "@/lib/dates";
import type { CheckStatus, LedgerKind, PastImport } from "@/lib/types";
import { evaluate } from "@/lib/valuation";
import { PROGRAMS } from "./lists";

export type Account = { programId: string; expiresOn: string | null; lastActivityOn: string | null; exempt: boolean };
export type Entry = { id: number; programId: string; kind: LedgerKind; points: number; day: string; checkId?: string; importId?: string; purchaseId?: string };
export type Check = {
  id: string; requestId: string; importId?: string; programId: string; status: CheckStatus; what: string; day: string;
  cashCents: number; maxCashCents: number | null; dueCents: number; points: number; missedPoints: number; value: number;
  betterCents: number; netValue: number; purchaseId: string | null; undone: boolean;
};
/** What a balances import did to a program, so undo can put it back, and can tell if the program changed since. */
export type ImportChange = {
  importId: string; programId: string; madeProgram: boolean; oldPoints: number | null; newPoints: number;
  oldExpiresOn: string | null; newExpiresOn: string | null; oldValue: number | null; changedValue: boolean; lastValuationId: number | null;
};

/** Lists that only grow are oldest first. */
export type State = {
  /** Programs the visitor added. */
  programs: { id: string; name: string }[];
  /** The visitor's own values. The last one for a program counts, and null goes back to the published value. */
  valuations: { id: number; programId: string; value: number | null }[];
  accounts: Account[];
  /** Points history. It's never changed, only added to. */
  entries: Entry[];
  checks: Check[];
  purchases: (Purchase & { requestId: string; undone: boolean })[];
  offers: OwnOffer[];
  limits: OwnLimit[];
  cards: Record<string, Card>;
  imports: (PastImport & { requestId: string })[];
  changes: ImportChange[];
  nextId: number;
};

/** Made-up balances and bookings. Dates count back from today, so the demo never looks old. */
export function sampleState(today: string): State {
  const ago = (days: number) => addDays(today, -days);
  const state: State = {
    programs: [], valuations: [], accounts: [], entries: [], checks: [], purchases: [], offers: [], limits: [], cards: {}, imports: [], changes: [], nextId: 1,
  };
  const entry = (programId: string, kind: LedgerKind, points: number, days: number, from: Partial<Entry> = {}) =>
    state.entries.push({ id: state.nextId++, programId, kind, points, day: ago(days), ...from });
  const account = (programId: string, points: number, activeDaysAgo: number | null = null) => {
    state.accounts.push({ programId, expiresOn: null, lastActivityOn: activeDaysAgo === null ? null : ago(activeDaysAgo), exempt: false });
    entry(programId, "starting", points, 213);
  };
  const check = (status: CheckStatus, what: string, programId: string, cashCents: number, points: number, dueCents: number, days: number) => {
    const value = PROGRAMS.find((p) => p.id === programId)!.publishedValue!;
    const { betterCents, netValue } = evaluate({ cashCents, maxCashCents: null, dueCents, points, missedPoints: 0, value });
    const id = crypto.randomUUID();
    state.checks.push({
      id, requestId: id, programId, status, what, day: ago(days), cashCents, maxCashCents: null, dueCents, points, missedPoints: 0, value, betterCents, netValue,
      purchaseId: null, undone: false,
    });
    if (status === "booked") entry(programId, "redeemed", -points, days, { checkId: id });
  };

  account("chase", 70_000);
  account("amex", 45_000);
  account("american", 55_000);
  account("united", 48_500);
  account("hyatt", 19_000);
  account("marriott", 64_000, 230);
  account("hilton", 12_000, 150);
  account("ihg", 40_000, 322);

  check("booked", "Flight to Austin", "american", 21_000, 14_000, 560, 145);
  const id = crypto.randomUUID();
  state.purchases.push({ id, requestId: id, programId: "hyatt", day: ago(120), bought: 5_000, bonus: 0, paidCents: 13_000, inBalance: false, undone: false });
  entry("hyatt", "bought", 5_000, 120, { purchaseId: id });
  check("booked", "Night in San Diego", "hyatt", 35_200, 15_000, 0, 103);
  check("skipped", "Two nights in Chicago", "marriott", 39_800, 70_000, 0, 66);
  check("booked", "Flight to Denver", "united", 28_900, 17_500, 560, 47);
  entry("chase", "adjusted", 12_000, 31);
  check("cash", "Flight to Phoenix", "united", 13_900, 14_000, 560, 20);
  return state;
}
