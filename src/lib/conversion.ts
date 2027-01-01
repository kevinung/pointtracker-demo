// The math for moving bank points to another program, with no screen code in it.
// Points and cents are whole, and a rate is two whole numbers.
import { divide, worthCents } from "./valuation";

/** '' is "not sure", which gets the lowest rate. 'basic' is a card with no annual fee. */
export type Card = "" | "top" | "mid" | "basic";

export type Rate = { out: number; in: number };
export type Route = {
  from: string;
  to: string;
  card: Card;
  rate: Rate;
  /** An announced change, and the day it starts. */
  next: (Rate & { on: string }) | null;
};
export type Bonus = {
  from: string;
  to: string;
  percent: number;
  startsOn: string;
  endsOn: string;
  sourcesAgree: boolean;
  sourceUrl: string;
};

export type Conversion = {
  sent: number;
  /** Points that stay in the bank, because points usually move in whole thousands. */
  kept: number;
  got: number;
  rate: Rate;
  /** The rate before the last change, when there was one. */
  before: (Rate & { on: string }) | null;
  /** A change still to come. */
  next: (Rate & { on: string }) | null;
  bonus: Bonus | null;
  feeCents: number;
  /** The best rate any card gets, when the card isn't known and that's better than this one. */
  better: Rate | null;
  /** How much more the points are worth to the user after moving. Null when either value isn't known. */
  gainCents: number | null;
};

const STEP = 1000;

/** What Amex charges to move points to a US airline: 0.06 cents a point, up to $99. */
export const AMEX_FEE = {
  programs: ["delta", "jetblue"],
  centsPer100: 6,
  maxCents: 9900,
  source: "https://thepointsguy.com/loyalty-programs/amex-excise-tax-offset-fees",
  readOn: "2026-04-26",
};

/** How many points a number of points becomes, rounded down. */
export const become = (points: number, rate: Rate, percent = 0): number => {
  const all = points * rate.out * (100 + percent);
  const by = rate.in * 100;
  return (all - (all % by)) / by;
};

/** Chase points from cards with no annual fee can't move on their own. */
export const stuck = (bank: string, card: Card) => bank === "chase" && card === "basic";

const more = (a: Rate, b: Rate) => a.out * b.in > b.out * a.in;
const rateOn = (route: Route, today: string): Rate => (route.next && route.next.on <= today ? route.next : route.rate);

/** The bonuses that are on today, soonest to end first. */
export const bonusesOn = (bonuses: Bonus[], today: string) =>
  bonuses.filter((b) => b.startsOn <= today && b.endsOn >= today).sort((a, b) => (a.endsOn < b.endsOn ? -1 : a.endsOn > b.endsOn ? 1 : b.percent - a.percent));

export type Move = {
  from: string;
  to: string;
  points: number;
  card: Card;
  /** What a point is worth to the user, before and after. */
  fromValue: number | null;
  toValue: number | null;
  today: string;
};

/** Null when these points can't move there. */
export function convert(move: Move, routes: Route[], bonuses: Bonus[]): Conversion | null {
  const { from, to, points, card, fromValue, toValue, today } = move;
  if (stuck(from, card)) return null;
  const all = routes.filter((r) => r.from === from && r.to === to);
  const route = all.find((r) => r.card === card) ?? all.find((r) => r.card === "");
  if (!route) return null;

  const rate = rateOn(route, today);
  const changed = route.next !== null && route.next.on <= today;
  // If a list ever has two at once, count on the smaller one.
  const bonus = bonusesOn(bonuses, today).filter((b) => b.from === from && b.to === to).sort((a, b) => a.percent - b.percent)[0] ?? null;
  const kept = points % STEP;
  const sent = points - kept;
  const got = become(sent, rate, bonus?.percent);
  const feeCents = from === "amex" && AMEX_FEE.programs.includes(to) ? Math.min(AMEX_FEE.maxCents, divide(sent * AMEX_FEE.centsPer100, 100)) : 0;

  return {
    sent, kept, got, rate, bonus, feeCents,
    before: changed ? { ...route.rate, on: route.next!.on } : null,
    next: changed ? null : route.next,
    better: card === "" ? all.map((r) => rateOn(r, today)).filter((r) => more(r, rate)).sort((a, b) => (more(a, b) ? -1 : 1))[0] ?? null : null,
    gainCents: fromValue === null || toValue === null ? null : worthCents(got, toValue) - feeCents - worthCents(sent, fromValue),
  };
}
