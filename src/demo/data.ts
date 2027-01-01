import { addDays } from "@/lib/dates";
import type { Kind, LedgerEntry, LedgerKind, SavedCheck } from "@/lib/types";
import { evaluate } from "@/lib/valuation";

// Frequent Miler's Reasonable Redemption Values, read on this date from https://frequentmiler.com/rrv/
export const PUBLISHED_ON = "2026-12-31";

export type ProgramInfo = { id: string; name: string; shortName: string; kind: Kind; publishedValue: number | null };

const program = (id: string, name: string, shortName: string, kind: Kind, publishedValue: number): ProgramInfo => ({ id, name, shortName, kind, publishedValue });

/** Values are whole hundredths of a cent per point: 150 means 1.50 cents. */
export const PROGRAMS: ProgramInfo[] = [
  program("chase", "Chase Ultimate Rewards", "Chase", "card", 150),
  program("amex", "Amex Membership Rewards", "Amex", "card", 150),
  program("capital-one", "Capital One Miles", "Capital One", "card", 145),
  program("citi", "Citi ThankYou Rewards", "Citi", "card", 150),
  program("bilt", "Bilt Rewards", "Bilt", "card", 155),
  program("american", "American AAdvantage", "American", "airline", 140),
  program("united", "United MileagePlus", "United", "airline", 130),
  program("delta", "Delta SkyMiles", "Delta", "airline", 110),
  program("southwest", "Southwest Rapid Rewards", "Southwest", "airline", 130),
  program("atmos", "Atmos Rewards (Alaska and Hawaiian)", "Atmos", "airline", 150),
  program("jetblue", "JetBlue TrueBlue", "JetBlue", "airline", 130),
  program("aeroplan", "Air Canada Aeroplan", "Aeroplan", "airline", 140),
  program("flying-blue", "Air France KLM Flying Blue", "Flying Blue", "airline", 130),
  program("hyatt", "World of Hyatt", "Hyatt", "hotel", 150),
  program("marriott", "Marriott Bonvoy", "Marriott", "hotel", 73),
  program("hilton", "Hilton Honors", "Hilton", "hotel", 35),
  program("ihg", "IHG One Rewards", "IHG", "hotel", 59),
];

export type Account = { expiresOn: string | null; ledger: LedgerEntry[] };
export type Check = SavedCheck & { programId: string };
export type State = {
  programs: ProgramInfo[];
  /** The user's own values, where they differ from the published one. */
  values: Record<string, number>;
  accounts: Record<string, Account>;
  /** Newest first. */
  checks: Check[];
  nextId: number;
};

/** Made-up balances and bookings. Dates count back from today, so the demo never looks old. */
export function sampleState(today: string): State {
  let nextId = 1;
  const id = () => String(nextId++);
  const entry = (kind: LedgerKind, points: number, daysAgo: number, what: string | null = null): LedgerEntry =>
    ({ id: id(), kind, points, day: addDays(today, -daysAgo), what });
  const account = (expiresIn: number | null, ...ledger: LedgerEntry[]): Account =>
    ({ expiresOn: expiresIn === null ? null : addDays(today, expiresIn), ledger });

  function check(status: Check["status"], what: string, programId: string, cashCents: number, points: number, dueCents: number, daysAgo: number): Check {
    const info = PROGRAMS.find((p) => p.id === programId)!;
    const value = info.publishedValue!;
    const { betterCents, netValue } = evaluate({ cashCents, maxCashCents: null, dueCents, points, missedPoints: 0, value });
    return { id: id(), programId, status, what, day: addDays(today, -daysAgo), shortName: info.shortName, points, dueCents, cashCents, betterCents, netValue, value };
  }

  const accounts = {
    chase: account(null, entry("starting", 70_000, 213), entry("adjusted", 12_000, 31)),
    amex: account(null, entry("starting", 45_000, 213)),
    american: account(585, entry("starting", 55_000, 213), entry("redeemed", -14_000, 145, "Flight to Austin")),
    united: account(null, entry("starting", 48_500, 213), entry("redeemed", -17_500, 47, "Flight to Denver")),
    hyatt: account(627, entry("starting", 24_000, 213), entry("redeemed", -15_000, 103, "Night in San Diego")),
    marriott: account(487, entry("starting", 64_000, 213)),
    ihg: account(43, entry("starting", 40_000, 213)),
  };
  const checks = [
    check("booked", "Flight to Denver", "united", 28_900, 17_500, 560, 47),
    check("skipped", "Two nights in Chicago", "marriott", 39_800, 70_000, 0, 66),
    check("booked", "Night in San Diego", "hyatt", 35_200, 15_000, 0, 103),
    check("booked", "Flight to Austin", "american", 21_000, 14_000, 560, 145),
  ];
  return { programs: PROGRAMS, values: {}, accounts, checks, nextId };
}

export type Form = { what: string; cash: string; points: string; due: string; missed: string; cap: string };
export const BLANK: Form = { what: "", cash: "", points: "", due: "", missed: "", cap: "" };

export type Example = { label: string; programId: string; form: Form };
export const EXAMPLES: [Example, ...Example[]] = [
  { label: "Good flight", programId: "american", form: { ...BLANK, what: "Flight to Seattle", cash: "450", points: "25,000", due: "12", missed: "1,900" } },
  { label: "Poor hotel deal", programId: "marriott", form: { ...BLANK, what: "Night in Nashville", cash: "420", points: "62,000" } },
  { label: "Not enough points", programId: "hyatt", form: { ...BLANK, what: "Night in New York", cash: "480", points: "24,000" } },
  { label: "Close call", programId: "united", form: { ...BLANK, what: "Flight to Boston", cash: "400", points: "30,000", due: "5.60" } },
  { label: "High fees", programId: "american", form: { ...BLANK, what: "Flight to Toronto", cash: "180", points: "10,000", due: "195" } },
];
