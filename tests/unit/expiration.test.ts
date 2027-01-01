import { describe as group, expect, it } from "vitest";
import { addMonths } from "@/lib/dates";
import { byRule, describe, expirationOf, lastActivity } from "@/lib/expiration";
import type { ExpirationFacts, ExpirationRule } from "@/lib/types";

const rule: ExpirationRule = {
  months: 24, unit: "points", earnOnly: false, bookingCounts: true, note: "", exception: "I have the card", sourceName: "", sourceUrl: "", checkedOn: "2026-12-31",
};
const facts = (over: Partial<ExpirationFacts> = {}): ExpirationFacts => ({
  expiresOn: null, rule, lastActivityOn: null, bookedOn: null, bookedWhat: null, exempt: false, ...over,
});

it("adds months on the calendar, and stops at the end of a short month", () => {
  expect([["2026-09-19", 24], ["2026-08-31", 18], ["2026-08-30", 18], ["2024-02-29", 12], ["2026-12-31", 12], ["2027-08-31", 6]]
    .map(([day, months]) => addMonths(day as string, months as number)))
    .toEqual(["2028-09-19", "2028-02-29", "2028-02-29", "2025-02-28", "2027-12-31", "2028-02-29"]);
});

group("working out the date", () => {
  it("adds the rule to the newest activity", () => {
    expect(expirationOf(facts({ lastActivityOn: "2026-02-12" }))).toEqual({ kind: "estimate", day: "2028-02-12" });
    expect(lastActivity(facts({ lastActivityOn: "2026-02-12", bookedOn: "2026-09-19", bookedWhat: "Night" }))).toEqual({ day: "2026-09-19", booking: "Night" });
    expect(lastActivity(facts({ lastActivityOn: "2026-10-01", bookedOn: "2026-09-19", bookedWhat: "Night" }))).toEqual({ day: "2026-10-01", booking: null });
  });
  it("ignores bookings where only earning counts", () => {
    const earning = facts({ rule: { ...rule, bookingCounts: false }, bookedOn: "2026-09-19", bookedWhat: "Flight" });
    expect(expirationOf(earning)).toEqual({ kind: "needed" });
    expect(expirationOf({ ...earning, lastActivityOn: "2026-01-20" })).toEqual({ kind: "estimate", day: "2028-01-20" });
  });
  it("never expires by rule, or with the card or status", () => {
    expect(expirationOf(facts({ rule: { ...rule, months: null } }))).toEqual({ kind: "never" });
    expect(expirationOf(facts({ exempt: true, lastActivityOn: "2020-01-01" }))).toEqual({ kind: "never" });
  });
  it("lets the user's own date win, and still knows what the rule says", () => {
    const own = facts({ expiresOn: "2027-11-30", lastActivityOn: "2026-01-20" });
    expect(expirationOf(own)).toEqual({ kind: "own", day: "2027-11-30" });
    expect(byRule(own)).toEqual({ kind: "estimate", day: "2028-01-20" });
    expect(expirationOf(facts({ rule: null }))).toEqual({ kind: "unknown" });
  });
});

it("says an estimate is one, and points out dates within 90 days", () => {
  const say = (kind: "own" | "estimate", today: string | null) => describe({ kind, day: "2027-04-01" }, today);
  expect([null, "2026-12-31", "2027-01-01", "2027-03-31", "2027-04-01", "2027-04-02"].map((t) => [say("estimate", t).text, say("own", t).text, say("own", t).soon])).toEqual([
    ["Expires around Apr 1, 2027", "Expires Apr 1, 2027", false],
    ["Expires around Apr 1, 2027", "Expires Apr 1, 2027", false],
    ["Expires in about 90 days", "Expires in 90 days", true],
    ["Expires in about 1 day", "Expires in 1 day", true],
    ["May expire today", "Expires today", true],
    ["May have expired Apr 1, 2027", "Expired Apr 1, 2027", true],
  ]);
  expect((["never", "needed", "unknown"] as const).map((kind) => describe({ kind }, null).text)).toEqual(["Doesn't expire", "Last activity needed", "No expiration date"]);
});
