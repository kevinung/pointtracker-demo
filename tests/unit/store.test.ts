import { beforeEach, describe, expect, it } from "vitest";
import * as actions from "@/demo/actions";
import { moveDeals, SAMPLE_DAY, sampleBonuses } from "@/demo/sample-dates";
import * as store from "@/demo/store";
import { bonusesOn } from "@/lib/conversion";
import { addDays, localDay } from "@/lib/dates";
import { PRICE_LIST } from "@/lib/price-list";

const today = localDay(new Date());
const uuid = () => crypto.randomUUID();
const balance = (id: string) => store.getProgram(id)?.balance;
const check = (over = {}) => ({
  requestId: uuid(), programId: "american", status: "booked" as const, what: "Flight to Seattle", cashCents: 45_000, maxCashCents: null, dueCents: 1_200,
  points: 25_000, missedPoints: 1_900, value: 140, purchaseId: null, plan: null, today, ...over,
});
const purchase = (over = {}) => ({ requestId: uuid(), programId: "hilton", day: today, bought: 40_000, bonus: 48_000, paidCents: 40_000, inBalance: false, today, ...over });

beforeEach(() => store.startOver());

describe("the sample data", () => {
  it("adds up", () => {
    expect(store.listPrograms().filter((p) => p.balance !== null).map((p) => [p.id, p.balance])).toEqual([
      ["chase", 82_000], ["amex", 45_000], ["american", 41_000], ["united", 31_000], ["hyatt", 9_000], ["marriott", 64_000], ["hilton", 12_000], ["ihg", 40_000],
    ]);
    expect(store.listChecks().map((c) => c.what)).toEqual(["Flight to Phoenix", "Flight to Denver", "Two nights in Chicago", "Night in San Diego", "Flight to Austin"]);
  });
  it("always has live bonuses and deals", () => {
    for (const day of [SAMPLE_DAY, "2027-01-01", "2028-02-29"]) expect(bonusesOn(sampleBonuses(day), day)).toHaveLength(3);
    moveDeals("2027-03-01");
    const live = Object.values(PRICE_LIST).flatMap((e) => ("deals" in e ? e.deals : [])).filter((d) => d.endsOn >= "2027-03-01");
    expect(live).toHaveLength(7);
    expect(live.map((d) => d.endsOn)).toContain(addDays("2027-03-01", 3));
  });
});

describe("checks", () => {
  it("takes points once, and gives them back once", async () => {
    const input = check();
    const saved = await actions.saveCheck(input);
    expect(await actions.saveCheck(input)).toEqual(saved);
    expect(balance("american")).toBe(16_000);
    const { id } = (saved as { data: { id: string } }).data;
    await actions.undoCheck(id, today);
    await actions.undoCheck(id, today);
    expect(balance("american")).toBe(41_000);
    expect(store.listLedger("american").map((e) => e.points)).toEqual([55_000, -14_000, -25_000, 25_000]);
  });
  it("leaves points alone for cash, and refuses too few or an old value", async () => {
    expect((await actions.saveCheck(check({ status: "cash" }))).ok).toBe(true);
    expect(balance("american")).toBe(41_000);
    expect(await actions.saveCheck(check({ points: 41_001 }))).toEqual({ ok: false, error: "You don't have enough points for this yet." });
    expect((await actions.saveCheck(check({ value: 150 }))).ok).toBe(false);
  });
});

describe("purchases", () => {
  it("counts bought points at their price in one booking only", async () => {
    const bought = await actions.savePurchase(purchase());
    const purchaseId = (bought as { data: { id: string } }).data.id;
    expect(balance("hilton")).toBe(100_000);
    const booking = { programId: "hilton", value: 35, cashCents: 60_000, dueCents: 0, missedPoints: 0, points: 90_000, purchaseId };
    expect((await actions.saveCheck(check(booking))).ok).toBe(true);
    expect(store.listChecks()[0]!.betterCents).toBe(60_000 - 40_000 - 700);
    expect((await actions.saveCheck(check({ ...booking, points: 5_000 }))).ok).toBe(false);
    // Only 10,000 are left to take back.
    expect(await actions.undoPurchase(purchaseId, today)).toEqual({ ok: true, data: { points: 10_000 } });
    expect(balance("hilton")).toBe(0);
  });
});

describe("imports", () => {
  const seen = (id: string) => { const p = store.getProgram(id)!; return { balance: p.balance, value: p.value, expiresOn: p.expiresOn }; };
  const row = (programId: string | null, points: number, over = {}) => ({ programId, name: "x", points, value: null, expiresOn: null, seen: programId ? seen(programId) : null, ...over });
  it("undoes everything but what changed since", async () => {
    const rows = [row("hyatt", 12_000, { value: 200 }), row("ihg", 50_000), row("delta", 7_000), row(null, 500, { name: "Corner Cafe", value: 100 })];
    const done = await actions.importBalances({ requestId: uuid(), fileName: "a.csv", rows, today });
    expect([balance("hyatt"), store.getProgram("hyatt")!.value, balance("delta")]).toEqual([12_000, 200, 7_000]);
    await actions.setBalance("ihg", 51_000, null, today);
    const undone = await actions.undoImport((done as { data: { id: string } }).data.id, today);
    expect(undone).toEqual({ ok: true, data: { fileName: "a.csv", kept: [{ name: "IHG One Rewards", balance: 51_000 }] } });
    expect([balance("hyatt"), store.getProgram("hyatt")!.value, balance("delta")]).toEqual([9_000, 150, null]);
    expect(store.listAllPrograms().some((p) => p.name === "Corner Cafe")).toBe(false);
  });
  it("stops when the preview is out of date", async () => {
    const rows = [row("hyatt", 12_000)];
    await actions.setBalance("hyatt", 9_500, null, today);
    expect((await actions.importBalances({ requestId: uuid(), fileName: "a.csv", rows, today })).ok).toBe(false);
    expect(balance("hyatt")).toBe(9_500);
  });
});

it("keeps a visitor's own program and value, and refuses what it can't store", async () => {
  await actions.addAccount({ programId: null, name: "Corner Cafe", points: 500, value: 100, expiresOn: null, lastActivityOn: null, today });
  expect(store.listPrograms().at(-1)).toMatchObject({ name: "Corner Cafe", balance: 500, value: 100 });
  expect((await actions.addAccount({ programId: null, name: "Club 1234 5678", points: 1, value: 1, expiresOn: null, lastActivityOn: null, today })).ok).toBe(false);
  expect((await actions.setBalance("american", 1.5, null, today)).ok).toBe(false);
});
