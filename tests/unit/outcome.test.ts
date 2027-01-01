import { describe, expect, it } from "vitest";
import { comparison, prices } from "@/lib/outcome";

describe("how a check reads", () => {
  const trip = { points: 25000, dueCents: 1200, cashCents: 45000 };
  it("puts what was used first", () => {
    expect(prices({ ...trip, status: "booked" }, "American")).toEqual({ main: "25,000 American + $12.00", other: "$450.00 cash" });
    expect(prices({ ...trip, status: "cash" }, "American")).toEqual({ main: "$450.00 cash", other: "25,000 American + $12.00" });
  });
  it("compares a cash booking with points, and the rest with cash", () => {
    expect(comparison("booked", 8800)).toEqual({ good: true, text: "$88 better than cash" });
    expect(comparison("skipped", -8800)).toEqual({ good: false, text: "$88 worse than cash" });
    expect(comparison("cash", 8800)).toEqual({ good: false, text: "$88 worse than points" });
    expect(comparison("cash", -8800)).toEqual({ good: true, text: "$88 better than points" });
  });
});
