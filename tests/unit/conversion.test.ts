import { describe, expect, it } from "vitest";
import { become, type Bonus, bonusesOn, type Card, convert, type Route } from "@/lib/conversion";

const route = (from: string, to: string, out: number, into: number, over: Partial<Route> = {}): Route => ({ from, to, card: "", rate: { out, in: into }, next: null, ...over });
const ROUTES = [
  route("chase", "hyatt", 3, 4),
  route("chase", "hyatt", 1, 1, { card: "top" }),
  route("chase", "hyatt", 3, 4, { card: "mid" }),
  route("chase", "virgin-atlantic", 1, 1),
  route("bilt", "hyatt", 1, 1, { next: { on: "2027-01-01", out: 3, in: 4 } }),
  route("bilt", "accor", 2, 3),
  route("amex", "delta", 1, 1),
  route("citi", "choice", 21, 20),
  route("citi", "choice", 3, 2, { card: "top" }),
];
const bonus = (over: Partial<Bonus> = {}): Bonus => ({
  from: "chase", to: "virgin-atlantic", percent: 40, startsOn: "2026-11-17", endsOn: "2026-12-30", sourcesAgree: true, sourceUrl: "https://example.com/", ...over,
});
const go = (from: string, to: string, points: number, over: { card?: Card; today?: string; fromValue?: number; toValue?: number | null; bonuses?: Bonus[] } = {}) =>
  convert({ from, to, points, card: over.card ?? "", fromValue: over.fromValue ?? 150, toValue: over.toValue === undefined ? 150 : over.toValue, today: over.today ?? "2026-12-28" }, ROUTES, over.bonuses ?? []);

describe("converting", () => {
  it("uses the lowest rate until the card is known, and says another card does better", () => {
    expect(go("chase", "hyatt", 82000)).toMatchObject({ got: 61500, better: { out: 1, in: 1 }, gainCents: -30750 });
    expect(go("chase", "hyatt", 82000, { card: "top" })).toMatchObject({ got: 82000, better: null, gainCents: 0 });
    expect(go("chase", "hyatt", 82000, { card: "mid" })).toMatchObject({ got: 61500, better: null });
    expect(go("chase", "virgin-atlantic", 82000)).toMatchObject({ got: 82000, better: null });
    expect(go("citi", "choice", 10000, { card: "basic" })).toMatchObject({ got: 10500, better: null });
  });
  it("can't move Chase points from cards with no annual fee, or along a route that doesn't exist", () => {
    expect(go("chase", "hyatt", 82000, { card: "basic" })).toBeNull();
    expect(go("amex", "hyatt", 45000)).toBeNull();
  });
  it("changes the rate on the day it was announced for", () => {
    expect(go("bilt", "hyatt", 12500, { today: "2026-12-31" })).toMatchObject({ sent: 12000, kept: 500, got: 12000, before: null, next: { on: "2027-01-01" } });
    expect(go("bilt", "hyatt", 12500, { today: "2027-01-01" })).toMatchObject({ got: 9000, next: null, before: { on: "2027-01-01", out: 1, in: 1 } });
  });
  it("adds a bonus through its last day", () => {
    const bonuses = [bonus()];
    expect(go("chase", "virgin-atlantic", 82000, { bonuses, today: "2026-12-30" })).toMatchObject({ got: 114800, gainCents: 49200 });
    expect(go("chase", "virgin-atlantic", 82000, { bonuses, today: "2026-12-31" })).toMatchObject({ got: 82000, bonus: null });
    expect(go("chase", "virgin-atlantic", 82000, { bonuses, today: "2026-11-16" })?.bonus).toBeNull();
    expect(go("chase", "virgin-atlantic", 1000, { bonuses: [bonus(), bonus({ percent: 30 })] })?.got).toBe(1300);
  });
  it("takes Amex's fee for US airlines off the value, up to $99", () => {
    expect(go("amex", "delta", 45000, { toValue: 110 })).toMatchObject({ feeCents: 2700, gainCents: -20700 });
    expect(go("amex", "delta", 500000)?.feeCents).toBe(9900);
  });
  it("rounds down, and doesn't guess a value", () => {
    expect(go("bilt", "accor", 1999, { toValue: null })).toMatchObject({ sent: 1000, got: 666, gainCents: null });
    expect(go("bilt", "accor", 999)).toMatchObject({ sent: 0, got: 0, gainCents: 0 });
    expect(become(999_999_000, { out: 5, in: 1 }, 200)).toBe(14_999_985_000);
  });
  it("lists the bonuses that are on, soonest to end first", () => {
    const list = [bonus({ to: "b", endsOn: "2026-12-31" }), bonus({ to: "a" }), bonus({ to: "old", endsOn: "2026-12-27" }), bonus({ to: "new", startsOn: "2026-12-29" })];
    expect(bonusesOn(list, "2026-12-28").map((b) => b.to)).toEqual(["a", "b"]);
  });
});
