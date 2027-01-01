import { describe, expect, it } from "vitest";
import { divide, evaluate, worthCents, type Check } from "@/lib/valuation";

const check = (over: Partial<Check>): Check => ({ cashCents: 0, maxCashCents: null, dueCents: 0, points: 1, missedPoints: 0, value: 150, ...over });

describe("the plan's worked examples", () => {
  it("hotel night: 1.20 cents a point, $105 worse at 1.50", () => {
    expect(evaluate(check({ cashCents: 42000, points: 35000 }))).toMatchObject({ simpleValue: 120, netValue: 120, betterCents: -10500, verdict: "worse" });
  });
  it("flight: 2.00 cents a point, $150 better at 1.50", () => {
    expect(evaluate(check({ cashCents: 65000, dueCents: 5000, points: 30000 }))).toMatchObject({ netValue: 200, betterCents: 15000, verdict: "better" });
  });
  it("points not earned: 1.75 before, 1.64 after, $111 better at 1.20", () => {
    expect(evaluate(check({ cashCents: 45000, dueCents: 1200, points: 25000, missedPoints: 2250, value: 120 }))).toMatchObject({
      missedCents: 2700, simpleValue: 175, netValue: 164, betterCents: 11100, breakEvenPoints: 34250, verdict: "better",
    });
  });
});

describe("the verdict", () => {
  it("is about even at exactly 5% of the cash price, either way", () => {
    expect(evaluate(check({ cashCents: 10000, points: 9500, value: 100 }))).toMatchObject({ betterCents: 500, verdict: "even" });
    expect(evaluate(check({ cashCents: 10000, points: 10500, value: 100 }))).toMatchObject({ betterCents: -500, verdict: "even" });
    expect(evaluate(check({ cashCents: 10000, points: 9499, value: 100 })).verdict).toBe("better");
    expect(evaluate(check({ cashCents: 10000, points: 10501, value: 100 })).verdict).toBe("worse");
  });
  it("is none when the cash still due is the cash price or more", () => {
    expect(evaluate(check({ cashCents: 18000, dueCents: 18000, points: 10000 }))).toMatchObject({ verdict: "none", netValue: 0, breakEvenPoints: 0 });
    expect(evaluate(check({ cashCents: 18000, dueCents: 19500, points: 10000 })).verdict).toBe("none");
  });
  it("uses the most the user would pay, but only when it's lower", () => {
    expect(evaluate(check({ cashCents: 120000, maxCashCents: 40000, points: 40000 }))).toMatchObject({ priceCents: 40000, verdict: "worse" });
    expect(evaluate(check({ cashCents: 40000, maxCashCents: 90000, points: 10000 })).priceCents).toBe(40000);
  });
});

describe("whole-number math", () => {
  it("rounds halves away from zero", () => {
    expect([divide(1, 2), divide(-1, 2), divide(149, 100), divide(-49, 100)]).toEqual([1, -1, 1, 0]);
    expect(worthCents(1, 150)).toBe(2);
  });
  it("stays whole at the largest amounts allowed", () => {
    const result = evaluate({ cashCents: 999_999_999, maxCashCents: null, dueCents: 0, points: 999_999_999, missedPoints: 999_999_999, value: 10_000 });
    for (const n of Object.values(result)) if (typeof n === "number") expect(Number.isSafeInteger(n)).toBe(true);
  });
});
