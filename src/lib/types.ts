import type { Own, Purchase } from "./buying";
import type { Bonus, Card, Route } from "./conversion";

export type Kind = "card" | "airline" | "hotel" | "other";
export const KIND_NAMES: Record<Kind, string> = { card: "Credit card", airline: "Airline", hotel: "Hotel", other: "Other" };

export type ExpirationRule = {
  /** Months without activity until points expire. Null when they don't. */
  months: number | null;
  unit: "points" | "miles";
  earnOnly: boolean;
  bookingCounts: boolean;
  note: string;
  exception: string | null;
  sourceName: string;
  sourceUrl: string;
  checkedOn: string;
};

/** What an expiration date is worked out from. */
export type ExpirationFacts = {
  /** A date the user entered. */
  expiresOn: string | null;
  /** Null for programs a user added, and for shared ones with no rule yet. */
  rule: ExpirationRule | null;
  lastActivityOn: string | null;
  bookedOn: string | null;
  bookedWhat: string | null;
  /** The user has the card or status in the rule's exception. */
  exempt: boolean;
};

export type Program = ExpirationFacts & {
  id: string;
  name: string;
  shortName: string;
  kind: Kind;
  /** What a point is worth to the user now, and Frequent Miler's figure when there is one. */
  value: number;
  publishedValue: number | null;
  publishedOn: string | null;
  /** Null until the user adds a balance for this program. */
  balance: number | null;
};

/** Some programs have no published value. They show up where no value is needed, until the user gives them one. */
export type AnyProgram = Omit<Program, "value"> & { value: number | null };

/** Everything the Convert tab shows. */
export type Transfers = {
  programs: AnyProgram[];
  routes: Route[];
  bonuses: Bonus[];
  /** The kind of card the user has, by bank. */
  cards: Record<string, Card>;
  ratesCheckedOn: string;
  bonusesCheckedOn: string;
};

export type LedgerKind = "starting" | "adjusted" | "redeemed" | "undone" | "bought";
export type LedgerEntry = {
  id: string; kind: LedgerKind; points: number; day: string; what: string | null; file: string | null;
  /** For points bought: what was paid, and how many were a bonus. */
  paidCents: number | null; bonus: number | null;
};

/** How a check ended: booked with points, booked with cash, or not booked. */
export const CHECK_STATUSES = ["booked", "cash", "skipped"] as const;
export type CheckStatus = (typeof CHECK_STATUSES)[number];
export const STATUS_NAMES: Record<CheckStatus, string> = { booked: "Booked with points", cash: "Booked with cash", skipped: "Not booked" };

export type SavedCheck = {
  id: string;
  status: CheckStatus;
  what: string;
  day: string;
  shortName: string;
  points: number;
  dueCents: number;
  cashCents: number;
  betterCents: number;
  netValue: number;
  value: number;
};

export type NewCheck = {
  requestId: string;
  programId: string;
  status: CheckStatus;
  what: string;
  cashCents: number;
  maxCashCents: number | null;
  dueCents: number;
  points: number;
  missedPoints: number;
  /** The value the answer on screen used. */
  value: number;
  /** The purchase made for this booking, so its points count at the price paid. */
  purchaseId: string | null;
  /** For a check that wasn't booked with points: the purchase the answer was based on. */
  plan: { points: number; cents: number } | null;
  today: string;
};

/** Everything the Buy tab shows that isn't on the price list. */
export type Buying = Own & { programs: Program[] };

export type NewPurchase = Omit<Purchase, "id"> & { requestId: string; today: string };

export type NewBalance = {
  /** Null makes a new program of the user's own, called `name`. */
  programId: string | null;
  name: string;
  points: number;
  /** Null leaves the value or the date as it is. */
  value: number | null;
  expiresOn: string | null;
  /** What the preview showed. If it's different by now, nothing is imported. */
  seen: { balance: number | null; value: number | null; expiresOn: string | null } | null;
};

export type NewPastCheck = Omit<NewCheck, "requestId" | "today" | "purchaseId" | "plan"> & {
  day: string;
  /** The user ticked this row knowing that it's logged already. */
  repeat: boolean;
};

export type NewImport<Row> = { requestId: string; fileName: string; rows: Row[]; today: string };
export type PastImport = { id: string; kind: "balances" | "checks"; fileName: string; rowCount: number; day: string; undoneOn: string | null };
/** Programs an undo left alone, because they changed after the import. */
export type Undone = { fileName: string; kept: { name: string; balance: number }[] };

export type Outcome<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
