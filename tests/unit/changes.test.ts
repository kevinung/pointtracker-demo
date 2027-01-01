import { expect, it } from "vitest";
import { addAccount, programsIn, saveCheck, setBalance, setValue, undoCheck, type Change } from "@/demo/changes";
import { sampleState, type State } from "@/demo/data";

const today = "2027-01-15";
const start = sampleState(today);
const must = (change: Change): State => {
  if (!change.ok) throw new Error(change.error);
  return change.state;
};
const program = (state: State, id: string) => programsIn(state).find((p) => p.id === id)!;
const flight = { programId: "american", status: "booked", what: "", cashCents: 45000, maxCashCents: null, dueCents: 1200, points: 25000, missedPoints: 0, today } as const;

it("starts with balances that match their history, and with dates near today", () => {
  const held = programsIn(start).filter((p) => p.balance !== null);
  expect(Object.fromEntries(held.map((p) => [p.id, p.balance]))).toEqual({ chase: 82000, amex: 45000, american: 41000, united: 31000, hyatt: 9000, marriott: 64000, ihg: 40000 });
  expect(program(start, "ihg").expiresOn).toBe("2027-02-27");
  expect(start.checks.map((c) => c.betterCents)).toEqual([5590, -11300, 12700, 840]);
});

it("takes points for a booking and gives them back as a new entry", () => {
  const booked = must(saveCheck(start, flight));
  expect(program(booked, "american").balance).toBe(16000);
  expect(booked.checks[0]).toMatchObject({ what: "American booking", betterCents: 8800 });
  const undone = must(undoCheck(booked, booked.checks[0]!.id, today));
  expect(program(undone, "american").balance).toBe(41000);
  expect(undone.checks).toEqual(start.checks);
  expect(undone.accounts.american!.ledger.slice(-2).map((e) => e.kind)).toEqual(["redeemed", "undone"]);
});

it("keeps balances the same for a skipped check, and refuses a booking without enough points", () => {
  expect(program(must(saveCheck(start, { ...flight, status: "skipped" })), "american").balance).toBe(41000);
  expect(saveCheck(start, { ...flight, points: 41001 })).toEqual({ ok: false, error: "You don't have enough points for this yet." });
});

it("books with a program that has no balance, and undoes it", () => {
  const booked = must(saveCheck(start, { ...flight, programId: "delta" }));
  expect(program(booked, "delta").balance).toBeNull();
  expect(must(undoCheck(booked, booked.checks[0]!.id, today)).checks).toEqual(start.checks);
});

it("sets balances and values", () => {
  expect(program(must(setBalance(start, "ihg", 42000, today)), "ihg").balance).toBe(42000);
  const own = must(setValue(start, "ihg", 65));
  expect(program(own, "ihg").value).toBe(65);
  expect(program(must(setValue(own, "ihg", null)), "ihg").value).toBe(59);
});

it("adds a program once, and never a membership number", () => {
  const input = { programId: null, name: " Corner Cafe ", points: 500, value: 100, expiresOn: null, today };
  expect(programsIn(must(addAccount(start, input))).at(-1)).toMatchObject({ name: "Corner Cafe", balance: 500, value: 100, publishedValue: null });
  expect(addAccount(start, { ...input, name: "Club 1234 5678" }).ok).toBe(false);
  expect(addAccount(start, { ...input, programId: "ihg" })).toEqual({ ok: false, error: "You've already added this program." });
});
