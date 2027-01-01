// How a saved or imported check reads, so the history and the import preview say the same.
import { dollars, money, points } from "./format";
import type { CheckStatus } from "./types";

type Check = { status: CheckStatus; points: number; dueCents: number; cashCents: number };

/** What was used, or would have been, and the other way to pay. */
export function prices(c: Check, program: string): { main: string; other: string } {
  const withPoints = `${points(c.points)} ${program}${c.dueCents > 0 ? ` + ${money(c.dueCents)}` : ""}`;
  const withCash = `${money(c.cashCents)} cash`;
  return c.status === "cash" ? { main: withCash, other: withPoints } : { main: withPoints, other: withCash };
}

/** A cash booking is compared with the points it didn't use. Everything else is compared with cash. */
export function comparison(status: CheckStatus, betterCents: number): { good: boolean; text: string } {
  const cash = status === "cash";
  const good = cash ? betterCents <= 0 : betterCents >= 0;
  return { good, text: `${dollars(betterCents)} ${good ? "better" : "worse"} than ${cash ? "points" : "cash"}` };
}
