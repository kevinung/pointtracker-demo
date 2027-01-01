import { addMonths, daysBetween, niceDay } from "./dates";
import type { ExpirationFacts } from "./types";

/** Dates this close are pointed out. */
const SOON = 90;

export type Expiration =
  | { kind: "own" | "estimate"; day: string }
  /** Never: the rule or the user's card or status. Needed: there is a rule, but no activity date. Unknown: no rule and no date. */
  | { kind: "never" | "needed" | "unknown" };

/** The newest activity we know of, and the booking it came from, if it did. */
export function lastActivity(facts: ExpirationFacts): { day: string; booking: string | null } | null {
  const { lastActivityOn: entered, bookedOn, bookedWhat } = facts;
  if (bookedOn && facts.rule?.bookingCounts && (!entered || bookedOn >= entered)) return { day: bookedOn, booking: bookedWhat };
  return entered ? { day: entered, booking: null } : null;
}

/** What the program's rule says, whatever date the user entered. */
export function byRule(facts: ExpirationFacts): Expiration {
  if (!facts.rule) return { kind: "unknown" };
  if (facts.rule.months === null || facts.exempt) return { kind: "never" };
  const last = lastActivity(facts);
  return last ? { kind: "estimate", day: addMonths(last.day, facts.rule.months) } : { kind: "needed" };
}

/** A date the user entered wins over the rule. */
export const expirationOf = (facts: ExpirationFacts): Expiration =>
  facts.expiresOn ? { kind: "own", day: facts.expiresOn } : byRule(facts);

/** Without today, the days left aren't known. */
export function describe(expiration: Expiration, today: string | null): { text: string; soon: boolean; past: boolean } {
  if (expiration.kind !== "own" && expiration.kind !== "estimate") {
    const soon = expiration.kind === "needed";
    return { text: { never: "Doesn't expire", needed: "Last activity needed", unknown: "No expiration date" }[expiration.kind], soon, past: false };
  }
  const plain = (text: string, soon = false, past = false) => ({ text, soon, past });
  const guess = expiration.kind === "estimate";
  const day = niceDay(expiration.day);
  const left = today ? daysBetween(today, expiration.day) : null;
  if (left === null || left > SOON) return plain(`Expires ${guess ? "around " : ""}${day}`);
  if (left < 0) return plain(`${guess ? "May have expired" : "Expired"} ${day}`, true, true);
  if (left === 0) return plain(guess ? "May expire today" : "Expires today", true);
  return plain(`Expires in ${guess ? "about " : ""}${left} ${left === 1 ? "day" : "days"}`, true);
}
