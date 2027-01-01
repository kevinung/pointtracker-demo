import { describe, expect, it } from "vitest";
import { daysBetween, isDay, isToday, localDay, niceDay } from "@/lib/dates";
import { cents, dollars, money, points, readMoney, readPoints, readValue, signedPoints } from "@/lib/format";

describe("reading what people type", () => {
  it("reads money as whole cents", () => {
    expect(["450", "$450", "1,234.5", ".99", "5.6", "0"].map(readMoney)).toEqual([45000, 45000, 123450, 99, 560, 0]);
    expect(["", "abc", "1.234", "-5", "12345678", "$"].map(readMoney)).toEqual([null, null, null, null, null, null]);
  });
  it("reads points as whole numbers", () => {
    expect(["25,000", " 7 ", "0"].map(readPoints)).toEqual([25000, 7, 0]);
    expect(["2.5", "-1", "1234567890", ""].map(readPoints)).toEqual([null, null, null, null]);
  });
  it("reads a value between 0.01 and 100 cents", () => {
    expect(["1.5", "0.35", "100"].map(readValue)).toEqual([150, 35, 10000]);
    expect(["0", "100.01", "x"].map(readValue)).toEqual([null, null, null]);
  });
});

it("writes amounts", () => {
  expect([money(45000), money(-2660), money(5), money(123456789)]).toEqual(["$450.00", "\u2212$26.60", "$0.05", "$1,234,567.89"]);
  expect([dollars(6140), dollars(-3260), dollars(99950)]).toEqual(["$61", "$33", "$1,000"]);
  expect([cents(150), cents(35), points(-14000), signedPoints(2000)]).toEqual(["1.50\u00a2", "0.35\u00a2", "\u221214,000", "+2,000"]);
});

describe("dates", () => {
  it("knows real dates", () => {
    expect(["2026-12-31", "2028-02-29"].every(isDay)).toBe(true);
    expect(["2026-02-30", "2026-13-01", "12/31/2026", "", null].some(isDay)).toBe(false);
  });
  it("counts and writes days", () => {
    expect(daysBetween("2026-12-31", "2027-02-12")).toBe(43);
    expect(niceDay("2027-02-12")).toBe("Feb 12, 2027");
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
  it("accepts the user's today from any time zone, and nothing further away", () => {
    const now = new Date("2026-12-31T00:30:00Z");
    expect([isToday("2026-12-30", now), isToday("2027-01-01", now), isToday("2027-01-02", now), isToday("nope", now)]).toEqual([true, true, false, false]);
  });
});
