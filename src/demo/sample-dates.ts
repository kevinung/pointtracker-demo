import type { Bonus } from "@/lib/conversion";
import { addDays, daysBetween } from "@/lib/dates";
import { PRICE_LIST } from "@/lib/price-list";
import { BONUSES } from "./lists";

// The bonuses and deals in the lists were on this day, and most ended within the week.
// The demo moves them so that today always looks like this day, and says so on screen.
export const SAMPLE_DAY = "2026-12-28";

const later = (today: string) => Math.max(0, daysBetween(SAMPLE_DAY, today));
const on = (x: { startsOn?: string; endsOn: string }) => (x.startsOn ?? "") <= SAMPLE_DAY && x.endsOn >= SAMPLE_DAY;
const move = <T extends { startsOn?: string; endsOn: string }>(x: T, days: number): T =>
  ({ ...x, ...(x.startsOn && { startsOn: addDays(x.startsOn, days) }), endsOn: addDays(x.endsOn, days) });

export const sampleBonuses = (today: string): Bonus[] => BONUSES.map((b) => (on(b) ? move(b, later(today)) : b));

/** Moves the deals on the price list. Called once, when the demo opens. */
export function moveDeals(today: string) {
  for (const entry of Object.values(PRICE_LIST)) {
    if ("deals" in entry) entry.deals = entry.deals.map((d) => (on(d) ? move(d, later(today)) : d));
  }
}
