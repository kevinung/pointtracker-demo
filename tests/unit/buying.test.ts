import { describe, expect, it } from "vitest";
import { bestPast, type Listing, lowest, most, offerLabel, opensOn, type Own, pastDeals, type Purchase, quote, shopFor } from "@/lib/buying";
import { badLevels, readLevels } from "@/lib/offer";
import { listingOf, PRICE_LIST } from "@/lib/price-list";
import { evaluate } from "@/lib/valuation";

const none: Own = { purchases: [], offers: [], limits: [] };
const bought = (programId: string, day: string, points: number, bonus = 0): Purchase => ({ id: day, programId, day, bought: points, bonus, paidCents: 100, inBalance: false });
const shop = (id: string, today: string, own: Partial<Own> = {}) => shopFor(id, listingOf(id)!, { ...none, ...own }, today);
const DEC = "2026-12-28";
const JAN = "2027-01-01";

describe("the price of an amount", () => {
  it("counts a bonus, a discount and a fee", () => {
    expect(quote(shop("hilton", DEC), 88000)).toEqual({ bought: 40000, bonus: 48000, got: 88000, paidCents: 40000, each: 45 });
    expect(quote(shop("united", DEC), 10000)).toEqual({ bought: 10000, bonus: 0, got: 10000, paidCents: 20680, each: 207 });
    // 5,000 at 2.50 cents is $125, plus $22. The fee counts in the price of a point.
    expect(quote(shop("virgin-atlantic", DEC), 6000)).toEqual({ bought: 5000, bonus: 1000, got: 6000, paidCents: 14700, each: 245 });
  });
  it("buys more when that costs less", () => {
    // 9,000 at full price is $338.40, and 10,000 at 45% off is $206.80.
    expect(quote(shop("united", DEC), 9000)).toMatchObject({ bought: 10000, paidCents: 20680 });
    expect(quote(shop("american", JAN), 29000)).toMatchObject({ bought: 30000, paidCents: 90240 });
  });
  it("rounds up to the program's steps and its smallest purchase", () => {
    expect(quote(shop("delta", JAN), 3001)).toMatchObject({ bought: 4000 });
    expect(quote(shop("hyatt", JAN), 1)).toMatchObject({ bought: 3000 });
  });
  it("finds the same answer as trying every amount", () => {
    for (const [id, today] of [["jetblue", DEC], ["virgin-atlantic", DEC], ["aeroplan", JAN], ["american", JAN], ["united", DEC]] as const) {
      const here = shop(id, today);
      for (const need of [1, 4999, 11000, 43001, 50000, 90909, 180000]) {
        let best: number | null = null;
        for (let q = here.listing.min; q <= 400_000; q += here.listing.step) {
          const percent = here.levels.reduce((p, [from, x]) => (q >= from ? x : p), 0);
          const got = q + (here.kind === "bonus" ? Math.floor((q * percent) / 100) : 0);
          const paid = Math.round((q * here.listing.price * (here.kind === "off" ? 100 - percent : 100)) / 10_000) + (here.listing.feeCents ?? 0);
          if (got >= need && here.limits.every((l) => (l.bonusCounts ? got : q) <= l.left) && (best === null || paid < best)) best = paid;
        }
        expect([id, need, quote(here, need)?.paidCents ?? null]).toEqual([id, need, best]);
      }
    }
  });
  it("gives the lowest price of a point and where it starts", () => {
    expect(lowest(shop("aeroplan", JAN))).toEqual({ price: 183, from: 110000 });
    expect(lowest(shop("aeroplan", "2027-01-09"))).toEqual({ price: 261, from: 2000 });
    expect(lowest(shop("jetblue", DEC))).toEqual({ price: 143, from: 20000 });
  });
});

describe("limits", () => {
  it("start over on January 1, and a deal can raise them", () => {
    const purchases = [bought("hilton", "2026-09-02", 40000, 40000)];
    expect(shop("hilton", DEC, { purchases }).limits[0]).toMatchObject({ cap: 300000, used: 40000, left: 260000, from: "deal", nextOn: "2027-01-01" });
    expect(shop("hilton", JAN, { purchases }).limits[0]).toMatchObject({ cap: 160000, used: 0, left: 160000, from: "list", nextOn: "2028-01-01" });
  });
  it("roll forward by day, with the bonus counted where it counts", () => {
    const purchases = [bought("united", "2026-10-03", 10000, 7500), bought("united", "2026-11-15", 20000)];
    const on = (today: string) => shop("united", today, { purchases }).limits[0];
    expect(on("2026-12-31")).toMatchObject({ used: 37500, left: 12500, nextOn: "2027-01-01", frees: 17500 });
    expect(on("2027-01-01")).toMatchObject({ used: 20000, nextOn: "2027-02-13", frees: 20000 });
    expect(shop("united", "2026-12-31", { purchases }).limits[1]).toMatchObject({ used: 37500, left: 162500 });
    expect(opensOn(shop("united", "2026-12-31", { purchases }))).toBe("2027-01-01");
  });
  it("cover one day, one purchase or one deal", () => {
    expect(shop("southwest", DEC, { purchases: [bought("southwest", DEC, 60000), bought("southwest", "2026-12-27", 9000)] }).limits[0]).toMatchObject({ left: 40000 });
    expect(shop("aeroplan", JAN, { purchases: [bought("aeroplan", JAN, 200000)] }).limits[0]).toMatchObject({ used: 0, left: 250000 });
    const purchases = [bought("wyndham", "2026-11-30", 1000), bought("wyndham", "2026-12-01", 5000)];
    expect(shop("wyndham", DEC, { purchases }).limits[0]).toMatchObject({ used: 5000 });
    expect(shop("wyndham", JAN, { purchases }).limits[0]).toMatchObject({ used: 0 });
  });
  it("refuse an amount over any of them, and say the most that fits", () => {
    const purchases = [bought("united", "2026-11-15", 10000, 7500)];
    const here = shop("united", DEC, { purchases });
    expect(quote(here, 89000)).toBeNull();
    expect(most(here)).toMatchObject({ got: 32000, paidCents: 66176 });
    expect(most(shop("united", DEC, { purchases: [...purchases, bought("united", DEC, 32500)] }))).toBeNull();
    // With a 60% bonus that counts, 31,000 would give 49,600 and 32,000 would give 51,200.
    const offers = [{ programId: "united", kind: "bonus" as const, levels: [[2000, 60]] as [number, number][], endsOn: DEC, raisedLimit: null }];
    expect(most(shop("united", DEC, { offers }))).toMatchObject({ bought: 31000, got: 49600 });
  });
  it("use the user's own figure", () => {
    expect(shop("hilton", DEC, { limits: [{ programId: "hilton", period: "year", points: 360000 }] }).limits[0]).toMatchObject({ cap: 360000, from: "user" });
    expect(shop("ihg", DEC, { limits: [{ programId: "hilton", period: "year", points: 360000 }] }).limits[0]).toMatchObject({ cap: 150000, from: "list" });
  });
});

describe("offers", () => {
  const offers = [{ programId: "hilton", kind: "bonus" as const, levels: [[5000, 140]] as [number, number][], endsOn: "2026-12-30", raisedLimit: null }];
  it("of the user's own replace the public one until their last day", () => {
    expect(shop("hilton", "2026-12-30", { offers })).toMatchObject({ deal: { source: null, endsOn: "2026-12-30" }, levels: [[5000, 140]] });
    expect(shop("hilton", "2026-12-30", { offers }).limits[0]).toMatchObject({ cap: 300000 });
    expect(shop("hilton", "2026-12-31", { offers }).levels).toEqual([[3000, 120]]);
    expect(shop("hilton", JAN, { offers })).toMatchObject({ deal: null, levels: [] });
  });
  it("end up in the past deals", () => {
    expect(pastDeals(listingOf("hilton")!, DEC)[0]).toMatchObject({ endedOn: "2026-11-21" });
    expect(pastDeals(listingOf("hilton")!, JAN)[0]).toEqual({ endedOn: "2026-12-31", offer: "120% bonus", price: 45 });
    expect(bestPast(listingOf("ihg")!, JAN)).toMatchObject({ endedOn: "2026-12-14", price: 50 });
    expect(bestPast(listingOf("wyndham")!, DEC)).toBeNull();
    expect(offerLabel({ kind: "off", levels: [[1000, 10], [2000, 20]] })).toBe("Up to 20% off");
  });
  it("are read as typed, and refused when they can't be right", () => {
    expect(readLevels("bonus", [["10,000", "50%"], ["5,000", "25"], ["", ""]])).toEqual({ levels: [[5000, 25], [10000, 50]] });
    expect(readLevels("bonus", [["", ""]])).toHaveProperty("error");
    expect(readLevels("bonus", [["5,000", ""]])).toHaveProperty("error");
    expect(readLevels("off", [["5,000", "95"]])).toEqual({ error: "That percent looks too high. Check it." });
    expect(badLevels("bonus", [[5000, 20], [5000, 30]])).toBe("Each level needs its own number of points.");
    for (const bad of [null, "x", [[1.5, 20]], [[1000]], [[1000, -5]], Array(6).fill([1, 1])]) expect(badLevels("bonus", bad)).not.toBeNull();
  });
});

describe("a booking with bought points", () => {
  const trip = { cashCents: 60000, maxCashCents: null, dueCents: 0, points: 100000, missedPoints: 0, value: 35 };
  it("counts them at the price paid, and the rest at the usual value", () => {
    // $400 for 88,000, and 12,000 at 0.35 cents is $42.
    expect(evaluate({ ...trip, bought: { points: 88000, cents: 40000 } })).toMatchObject({ pointsCostCents: 44200, betterCents: 15800, verdict: "better" });
    expect(evaluate({ ...trip, bought: null })).toEqual(evaluate(trip));
    // The example in valuation.md.
    expect(evaluate({ cashCents: 65000, maxCashCents: null, dueCents: 5000, points: 30000, missedPoints: 0, value: 150, bought: { points: 30000, cents: 52500 } }).betterCents).toBe(7500);
  });
});

describe("the price list", () => {
  const day = /^20\d\d-\d\d-\d\d$/;
  const sold = Object.entries(PRICE_LIST).filter((e): e is [string, Listing] => "price" in e[1]);
  it("has whole prices, ordered levels, dated deals and a source for everything", () => {
    expect(sold.length).toBe(15);
    for (const [id, l] of sold) {
      for (const n of [l.price, l.min, l.step, l.feeCents ?? 0, ...l.limits.map((x) => x.points), ...l.past.map((p) => p.price)]) expect([id, Number.isSafeInteger(n)]).toEqual([id, true]);
      expect(l.min % l.step).toBe(0);
      if (l.always) expect(badLevels("off", l.always)).toBeNull();
      expect(new Set(l.limits.map((x) => x.period)).size).toBe(l.limits.length);
      expect(l.limits.length).toBeGreaterThan(0);
      for (const d of l.deals) expect([badLevels(d.kind, d.levels), day.test(d.endsOn)]).toEqual([null, true]);
      for (const d of l.past) expect(d.endedOn).toMatch(day);
      for (const s of [l.source, ...l.limits.map((x) => x.source), ...l.deals.map((d) => d.source)]) expect(s.url).toMatch(/^https:\/\//);
    }
  });
});
