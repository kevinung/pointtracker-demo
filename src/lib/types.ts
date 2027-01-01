export type Kind = "card" | "airline" | "hotel" | "other";
export const KIND_NAMES: Record<Kind, string> = { card: "Credit card", airline: "Airline", hotel: "Hotel", other: "Other" };

export type Program = {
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
  expiresOn: string | null;
};

export type LedgerKind = "starting" | "adjusted" | "redeemed" | "undone";
export type LedgerEntry = { id: string; kind: LedgerKind; points: number; day: string; what: string | null };

export type SavedCheck = {
  id: string;
  status: "booked" | "skipped";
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
  programId: string;
  status: "booked" | "skipped";
  what: string;
  cashCents: number;
  maxCashCents: number | null;
  dueCents: number;
  points: number;
  missedPoints: number;
  today: string;
};

export type NewAccount = { programId: string | null; name: string; points: number; value: number; expiresOn: string | null; today: string };
