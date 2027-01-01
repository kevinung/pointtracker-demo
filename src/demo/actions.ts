import type { OwnOffer, Period } from "@/lib/buying";
import { CARDS } from "@/lib/cards";
import type { Card } from "@/lib/conversion";
import { isDay, isToday } from "@/lib/dates";
import { MAX_CENTS, MAX_POINTS, MAX_VALUE } from "@/lib/format";
import { LOOKS_LIKE_NUMBER, MAX_ROWS, NUMBER_NAME } from "@/lib/import";
import { badLevels } from "@/lib/offer";
import { listingOf } from "@/lib/price-list";
import { CHECK_STATUSES, type NewBalance, type NewCheck, type NewImport, type NewPastCheck, type NewPurchase, type Outcome, type Undone } from "@/lib/types";
import * as store from "./store";

// What the screens call to save something. Everything is checked again here, then kept in this browser.

const FAILED = "That didn't save. Try again.";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const whole = (n: unknown, min: number, max: number): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= min && n <= max;
const programId = (id: unknown): id is string => typeof id === "string" && /^[a-z0-9-]{1,40}$/.test(id);
/** A day that has already happened, for the user. */
const past = (day: unknown, today: string): day is string => isDay(day) && day <= today;
const fail = (error: string = FAILED): Outcome<never> => ({ ok: false, error });

async function run<T>(work: () => Outcome<T>): Promise<Outcome<T>> {
  try {
    return work();
  } catch {
    return fail();
  }
}

export async function saveCheck(input: NewCheck): Promise<Outcome<{ id: string }>> {
  return run(() => {
    const good =
      programId(input.programId) && typeof input.requestId === "string" && UUID.test(input.requestId) &&
      CHECK_STATUSES.includes(input.status) && typeof input.what === "string" &&
      whole(input.cashCents, 1, MAX_CENTS) && (input.maxCashCents === null || whole(input.maxCashCents, 1, MAX_CENTS)) &&
      whole(input.dueCents, 0, MAX_CENTS) && whole(input.points, 1, MAX_POINTS) && whole(input.missedPoints, 0, MAX_POINTS) &&
      whole(input.value, 1, MAX_VALUE) && isToday(input.today, new Date()) &&
      (input.purchaseId === null || (input.status === "booked" && typeof input.purchaseId === "string" && UUID.test(input.purchaseId))) &&
      (input.plan === null || (input.status !== "booked" && typeof input.plan === "object" && whole(input.plan.points, 1, input.points) && whole(input.plan.cents, 1, MAX_CENTS)));
    if (!good) return fail();
    const saved = store.saveCheck({ ...input, what: input.what.trim().slice(0, 120) });
    if (saved === "missing") return fail();
    if (saved === "value-changed") return fail("What these points are worth to you has changed. Reload the page and check again.");
    if (saved === "purchase-used") return fail("The points you bought have changed, or another booking counts them. Reload the page and check again.");
    if (saved === "short") return fail("You don't have enough points for this yet.");
    return { ok: true, data: saved };
  });
}

export async function undoCheck(checkId: string, today: string): Promise<Outcome> {
  return run(() => {
    if (typeof checkId !== "string" || !UUID.test(checkId) || !isToday(today, new Date())) return fail();
    return (store.undoCheck(checkId, today)) ? { ok: true, data: undefined } : fail();
  });
}

/** Only for programs on the price list. */
export async function savePurchase(input: NewPurchase): Promise<Outcome<{ id: string }>> {
  return run(() => {
    const good =
      programId(input.programId) && listingOf(input.programId) !== null && typeof input.requestId === "string" && UUID.test(input.requestId) &&
      whole(input.bought, 1, MAX_POINTS) && whole(input.bonus, 0, MAX_POINTS) && whole(input.paidCents, 1, MAX_CENTS) &&
      typeof input.inBalance === "boolean" && isToday(input.today, new Date()) && past(input.day, input.today);
    if (!good) return fail();
    const saved = store.savePurchase(input);
    return saved === "missing" ? fail() : { ok: true, data: saved };
  });
}

/** Says how many points came off the balance. */
export async function undoPurchase(purchaseId: string, today: string): Promise<Outcome<{ points: number }>> {
  return run(() => {
    if (typeof purchaseId !== "string" || !UUID.test(purchaseId) || !isToday(today, new Date())) return fail();
    const undone = store.undoPurchase(purchaseId, today);
    return undone ? { ok: true, data: undone } : fail();
  });
}

export async function saveOffer(offer: OwnOffer, today: string): Promise<Outcome> {
  return run(() => {
    const { programId: id, kind, levels, endsOn, raisedLimit } = offer;
    const good =
      programId(id) && listingOf(id) !== null && (kind === "bonus" || kind === "off") && badLevels(kind, levels) === null &&
      isToday(today, new Date()) && isDay(endsOn) && endsOn >= today && (raisedLimit === null || whole(raisedLimit, 1, MAX_POINTS));
    if (!good) return fail();
    store.saveOffer({ programId: id, kind, levels: levels.map(([from, percent]) => [from, percent]), endsOn, raisedLimit });
    return { ok: true, data: undefined };
  });
}

export async function removeOffer(id: string): Promise<Outcome> {
  return run(() => {
    if (!programId(id)) return fail();
    store.removeOffer(id);
    return { ok: true, data: undefined };
  });
}

/** Null goes back to the listed limit. */
export async function setLimit(id: string, period: Period, points: number | null): Promise<Outcome> {
  return run(() => {
    if (!programId(id) || !listingOf(id)?.limits.some((l) => l.period === period) || !(points === null || whole(points, 1, MAX_POINTS))) return fail();
    store.setLimit(id, period, points);
    return { ok: true, data: undefined };
  });
}

/** Null goes back to Frequent Miler's value. */
export async function setValue(id: string, value: number | null): Promise<Outcome> {
  return run(() => {
    if (!programId(id) || !(value === null || whole(value, 1, MAX_VALUE))) return fail();
    return (store.setValue(id, value)) ? { ok: true, data: undefined } : fail();
  });
}

export async function setBalance(id: string, points: number, lastActivityOn: string | null, today: string): Promise<Outcome<"saved" | "same">> {
  return run(() => {
    if (!programId(id) || !whole(points, 0, MAX_POINTS) || !isToday(today, new Date())) return fail();
    if (!(lastActivityOn === null || past(lastActivityOn, today))) return fail();
    const done = store.setBalance(id, points, today, lastActivityOn);
    return done === "missing" ? fail() : { ok: true, data: done };
  });
}

/** Null goes back to the program's rule. */
export async function setExpiration(id: string, day: string | null): Promise<Outcome> {
  return run(() => {
    if (!programId(id) || !(day === null || isDay(day))) return fail();
    return (store.setExpiration(id, day)) ? { ok: true, data: undefined } : fail();
  });
}

/** The kind of card only, from the list. Never a number. */
export async function setCard(bank: string, card: Card): Promise<Outcome> {
  return run(() => {
    if (typeof bank !== "string" || !Object.hasOwn(CARDS, bank) || !CARDS[bank]!.some(([kind]) => kind === card)) return fail();
    store.setCard(bank, card);
    return { ok: true, data: undefined };
  });
}

export async function setLastActivity(id: string, day: string, today: string): Promise<Outcome> {
  return run(() => {
    if (!programId(id) || !isToday(today, new Date()) || !past(day, today)) return fail();
    return (store.setLastActivity(id, day)) ? { ok: true, data: undefined } : fail();
  });
}

export async function setExempt(id: string, exempt: boolean): Promise<Outcome> {
  return run(() => {
    if (!programId(id) || typeof exempt !== "boolean") return fail();
    return (store.setExempt(id, exempt)) ? { ok: true, data: undefined } : fail();
  });
}

export async function addAccount(input: store.NewAccount): Promise<Outcome> {
  return run(() => {
    const good =
      (input.programId === null || programId(input.programId)) && typeof input.name === "string" &&
      whole(input.points, 0, MAX_POINTS) && whole(input.value, 1, MAX_VALUE) &&
      (input.expiresOn === null || isDay(input.expiresOn)) && isToday(input.today, new Date()) &&
      (input.lastActivityOn === null || past(input.lastActivityOn, input.today));
    if (!good) return fail();
    const name = input.name.trim().slice(0, 60);
    if (input.programId === null && !name) return fail("Enter the program's name.");
    if (LOOKS_LIKE_NUMBER.test(name)) return fail(NUMBER_NAME);
    const done = store.addAccount({ ...input, name });
    if (done === "exists") return fail("You've already added this program.");
    return done === "missing" ? fail() : { ok: true, data: undefined };
  });
}

const NOT_IMPORTED = "That didn't save, and nothing was imported. Try again.";
const CHANGED = "Something changed since you opened this preview. Choose the file again to see the latest.";

/** The import with a clean file name, or null when anything in it isn't as the preview sends it. */
function checkedImport<Row>(input: NewImport<Row>, good: (row: Row) => boolean): NewImport<Row> | null {
  const fine =
    typeof input.requestId === "string" && UUID.test(input.requestId) && typeof input.fileName === "string" && isToday(input.today, new Date()) &&
    Array.isArray(input.rows) && input.rows.length > 0 && input.rows.length <= MAX_ROWS && input.rows.every(good);
  return fine ? { ...input, fileName: input.fileName.trim().slice(0, 100) || "file.csv" } : null;
}

function imported(result: store.ImportResult): Outcome<{ id: string }> {
  if (result === "changed" || result === "missing") return fail(CHANGED);
  return { ok: true, data: result };
}

export async function importBalances(input: NewImport<NewBalance>): Promise<Outcome<{ id: string }>> {
  const done = await run(() => {
    const clean = checkedImport(input, (row) =>
      typeof row.name === "string" && whole(row.points, 0, MAX_POINTS) && (row.value === null || whole(row.value, 1, MAX_VALUE)) &&
      (row.expiresOn === null || isDay(row.expiresOn)) &&
      (row.programId === null ? row.value !== null && row.name.trim() !== "" && !LOOKS_LIKE_NUMBER.test(row.name) : programId(row.programId)));
    if (!clean) return fail(NOT_IMPORTED);
    const ids = clean.rows.flatMap((row) => row.programId ?? []);
    if (new Set(ids).size !== ids.length) return fail(NOT_IMPORTED);
    return imported(store.importBalances({ ...clean, rows: clean.rows.map((row) => ({ ...row, name: row.name.trim().slice(0, 60) })) }));
  });
  return !done.ok && done.error === FAILED ? fail(NOT_IMPORTED) : done;
}

export async function importChecks(input: NewImport<NewPastCheck>): Promise<Outcome<{ id: string }>> {
  const done = await run(() => {
    const clean = checkedImport(input, (row) =>
      programId(row.programId) && CHECK_STATUSES.includes(row.status) && typeof row.what === "string" && isDay(row.day) &&
      whole(row.cashCents, 1, MAX_CENTS) && (row.maxCashCents === null || whole(row.maxCashCents, 1, MAX_CENTS)) && whole(row.dueCents, 0, MAX_CENTS) &&
      whole(row.points, 1, MAX_POINTS) && whole(row.missedPoints, 0, MAX_POINTS) && whole(row.value, 1, MAX_VALUE) && typeof row.repeat === "boolean");
    if (!clean) return fail(NOT_IMPORTED);
    return imported(store.importChecks({ ...clean, rows: clean.rows.map((row) => ({ ...row, what: row.what.trim().slice(0, 120) })) }));
  });
  return !done.ok && done.error === FAILED ? fail(NOT_IMPORTED) : done;
}

export async function undoImport(importId: string, today: string): Promise<Outcome<Undone>> {
  return run(() => {
    if (typeof importId !== "string" || !UUID.test(importId) || !isToday(today, new Date())) return fail();
    const undone = store.undoImport(importId, today);
    return undone ? { ok: true, data: undone } : fail();
  });
}
