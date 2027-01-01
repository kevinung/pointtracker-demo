// The value math, with no screen code in it.
// Money is whole cents. Points are whole. A value is whole hundredths of a cent per point (150 = 1.50 cents).

/** A result this close to the cash price, in percent, counts as about even. */
export const EVEN_PERCENT = 5;

export type Verdict = "better" | "worse" | "even" | "none";

export type Check = {
  cashCents: number;
  /** The most the user would really pay in cash, when that's less than the cash price. */
  maxCashCents: number | null;
  /** Cash still due when paying with points. */
  dueCents: number;
  points: number;
  /** Points that paying cash would have earned. */
  missedPoints: number;
  value: number;
  /** Points used here that were bought for it, and what buying cost. They count at that price, and the rest at the value. */
  bought?: { points: number; cents: number } | null;
};

export type Result = {
  verdict: Verdict;
  /** How much better than cash using points is. Negative is worse. */
  betterCents: number;
  /** The cash price the check used. */
  priceCents: number;
  missedCents: number;
  /** What paying cash and using points each really cost. */
  cashCostCents: number;
  /** What the points used are worth, with any bought ones at the price paid. */
  pointsWorthCents: number;
  pointsCostCents: number;
  /** Value per point before and after counting the points not earned. Never below 0. */
  simpleValue: number;
  netValue: number;
  breakEvenPoints: number;
};

/** Whole-number division, rounding halves away from zero. */
export function divide(a: number, b: number): number {
  const left = Math.abs(a) % b;
  const whole = (Math.abs(a) - left) / b + (left * 2 >= b ? 1 : 0);
  return a < 0 && whole > 0 ? -whole : whole;
}

export const worthCents = (points: number, value: number) => divide(points * value, 100);

export function evaluate(check: Check): Result {
  const { cashCents, maxCashCents, dueCents, points, missedPoints, value, bought } = check;
  const priceCents = maxCashCents === null ? cashCents : Math.min(cashCents, maxCashCents);
  const missedCents = worthCents(missedPoints, value);
  const cashCostCents = priceCents - missedCents;
  const pointsWorthCents = bought ? worthCents(points - bought.points, value) + bought.cents : worthCents(points, value);
  const pointsCostCents = dueCents + pointsWorthCents;
  const betterCents = cashCostCents - pointsCostCents;
  const left = Math.max(0, cashCostCents - dueCents);

  let verdict: Verdict = betterCents > 0 ? "better" : "worse";
  if (dueCents >= priceCents) verdict = "none";
  else if (Math.abs(betterCents) * 100 <= priceCents * EVEN_PERCENT) verdict = "even";

  return {
    verdict,
    betterCents,
    priceCents,
    missedCents,
    cashCostCents,
    pointsWorthCents,
    pointsCostCents,
    simpleValue: divide(Math.max(0, priceCents - dueCents) * 100, points),
    netValue: divide(left * 100, points),
    breakEvenPoints: (left * 100 - ((left * 100) % value)) / value,
  };
}
