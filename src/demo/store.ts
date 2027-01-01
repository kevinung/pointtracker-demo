import { useSyncExternalStore } from "react";
import type { OwnOffer, Period } from "@/lib/buying";
import type { Card } from "@/lib/conversion";
import { localDay } from "@/lib/dates";
import type { ExportCheck, ExportEntry } from "@/lib/export";
import { checkKey } from "@/lib/import";
import type { AnyProgram, Buying, LedgerEntry, NewBalance, NewCheck, NewImport, NewPastCheck, NewPurchase, PastImport, Program, SavedCheck, Transfers, Undone } from "@/lib/types";
import { evaluate } from "@/lib/valuation";
import { BONUSES_CHECKED_ON, PROGRAMS, RATES_CHECKED_ON, ROUTES, RULES } from "./lists";
import { sampleBonuses } from "./sample-dates";
import { sampleState, type State } from "./state";

// The demo has no server. Everything stays in this browser, and "Start over" brings the sample data back.

const KEY = "pointtracker-demo-v2";
const sample = () => sampleState(localDay(new Date()));

function load(): State {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as State;
  } catch {
    // Storage is blocked or unreadable, so start from the sample data.
  }
  return sample();
}

let state = load();
const listeners = new Set<() => void>();
const show = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
if (typeof window !== "undefined") {
  // Another tab saved something.
  window.addEventListener("storage", (event) => {
    if (event.key !== null && event.key !== KEY) return;
    state = load();
    show();
  });
}

/** Draws the screen again after every saved change. */
export const useDemo = () => useSyncExternalStore(subscribe, () => state);

/** All of the work, or none of it if something goes wrong. */
function change<T>(work: (draft: State) => T): T {
  const draft = structuredClone(state);
  const result = work(draft);
  state = draft;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Without storage, changes last until the page is closed.
  }
  show();
  return result;
}

export function startOver() {
  state = sample();
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
  show();
}

const newest = <T>(list: T[], by: (item: T) => string): T[] =>
  list.map((item, i) => ({ item, i })).sort((a, b) => by(b.item).localeCompare(by(a.item)) || b.i - a.i).map(({ item }) => item);
const entriesOf = (s: State, programId: string) => s.entries.filter((e) => e.programId === programId);
const balanceOf = (s: State, programId: string) => entriesOf(s, programId).reduce((sum, e) => sum + e.points, 0);
const ownValue = (s: State, programId: string) => s.valuations.findLast((v) => v.programId === programId) ?? { id: null, value: null };

function readPrograms(s: State): AnyProgram[] {
  const own = s.programs.map((p) => ({ ...p, shortName: p.name, kind: "other" as const, publishedValue: null, publishedOn: null }))
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
  return [...PROGRAMS, ...own].map((p) => {
    const account = s.accounts.find((a) => a.programId === p.id);
    const open = (id: string | undefined) => s.checks.find((c) => c.id === id && !c.undone);
    const booking = newest(entriesOf(s, p.id).filter((e) => e.kind === "redeemed" && open(e.checkId)), (e) => e.day)[0];
    return {
      ...p,
      value: ownValue(s, p.id).value ?? p.publishedValue,
      expiresOn: account?.expiresOn ?? null,
      lastActivityOn: account?.lastActivityOn ?? null,
      exempt: account?.exempt ?? false,
      bookedOn: booking?.day ?? null,
      bookedWhat: open(booking?.checkId)?.what ?? null,
      rule: RULES[p.id] ?? null,
      balance: account ? balanceOf(s, p.id) : null,
    };
  });
}
const nameOf = (s: State, programId: string) => [...PROGRAMS, ...s.programs].find((p) => p.id === programId)!.name;
const shortNameOf = (s: State, programId: string) => PROGRAMS.find((p) => p.id === programId)?.shortName ?? nameOf(s, programId);

export const listAllPrograms = () => readPrograms(state);
const hasValue = (p: AnyProgram): p is Program => p.value !== null;
/** The programs that have a value, so the math works for all of them. */
export const listPrograms = (): Program[] => listAllPrograms().filter(hasValue);
export const getProgram = (programId: string): Program | null => listPrograms().find((p) => p.id === programId) ?? null;

export const getTransfers = (today: string): Transfers => ({
  programs: listAllPrograms(), routes: ROUTES, bonuses: sampleBonuses(today), cards: state.cards, ratesCheckedOn: RATES_CHECKED_ON, bonusesCheckedOn: BONUSES_CHECKED_ON,
});
/** Every program some bank converts to. */
export const listDestinations = () => [...new Set(ROUTES.map((r) => r.to))];

/** '' means "not sure", and forgets the card. */
export const setCard = (programId: string, card: Card) => change((s) => {
  if (card === "") delete s.cards[programId];
  else s.cards[programId] = card;
});

const readLedger = (s: State, programId: string): LedgerEntry[] => entriesOf(s, programId).map((e) => {
  const bought = s.purchases.find((p) => p.id === e.purchaseId);
  return {
    id: String(e.id), kind: e.kind, points: e.points, day: e.day, what: s.checks.find((c) => c.id === e.checkId)?.what ?? null,
    file: s.imports.find((i) => i.id === e.importId)?.fileName ?? null, paidCents: bought?.paidCents ?? null, bonus: bought?.bonus ?? null,
  };
});
export const listLedger = (programId: string) => readLedger(state, programId);

const addEntry = (s: State, entry: Omit<State["entries"][number], "id">) => s.entries.push({ ...entry, id: s.nextId++ });
const addValue = (s: State, programId: string, value: number | null) => s.valuations.push({ id: s.nextId++, programId, value });
const addAccountTo = (s: State, programId: string, expiresOn: string | null = null, lastActivityOn: string | null = null) =>
  s.accounts.push({ programId, expiresOn, lastActivityOn, exempt: false });

/** Records the difference between the balance now and the new one. A last activity date only ever moves the saved one later. */
export const setBalance = (programId: string, points: number, day: string, lastActivityOn: string | null = null) => change((s): "saved" | "same" | "missing" => {
  const account = s.accounts.find((a) => a.programId === programId);
  if (!account) return "missing";
  const difference = points - balanceOf(s, programId);
  if (difference === 0) return "same";
  addEntry(s, { programId, kind: "adjusted", points: difference, day });
  if (lastActivityOn && lastActivityOn > (account.lastActivityOn ?? "")) account.lastActivityOn = lastActivityOn;
  return "saved";
});

/** Null goes back to the published value. False when there's nothing to go back to. */
export const setValue = (programId: string, value: number | null) => change((s) => {
  const program = readPrograms(s).find((p) => p.id === programId);
  if (!program || (value === null && program.publishedValue === null)) return false;
  addValue(s, programId, value);
  return true;
});

const setAccount = (programId: string, set: Partial<State["accounts"][number]>, allowed = true) => change((s) => {
  const account = s.accounts.find((a) => a.programId === programId);
  if (!account || !allowed) return false;
  Object.assign(account, set);
  return true;
});
export const setExpiration = (programId: string, day: string | null) => setAccount(programId, { expiresOn: day });
/** Only for programs whose points expire without activity. */
export const setLastActivity = (programId: string, day: string) => setAccount(programId, { lastActivityOn: day }, !!RULES[programId]?.months);
/** Whether the visitor has the card or status that stops this program's points from expiring. */
export const setExempt = (programId: string, exempt: boolean) => setAccount(programId, { exempt }, !!RULES[programId]?.exception);

export type NewAccount = { programId: string | null; name: string; points: number; value: number; expiresOn: string | null; lastActivityOn: string | null; today: string };

function addOwnProgram(s: State, name: string): string {
  const id = crypto.randomUUID();
  s.programs.push({ id, name });
  return id;
}

/** Adds a balance for a listed program, or for a new one of the visitor's own when programId is null. */
export const addAccount = (input: NewAccount) => change((s): "added" | "exists" | "missing" => {
  const programId = input.programId ?? addOwnProgram(s, input.name);
  const program = readPrograms(s).find((p) => p.id === programId);
  if (!program) return "missing";
  if (program.balance !== null) return "exists";
  addAccountTo(s, programId, input.expiresOn, input.lastActivityOn);
  addEntry(s, { programId, kind: "starting", points: input.points, day: input.today });
  if (program.value !== input.value) addValue(s, programId, input.value);
  return "added";
});

/** Saves a check with the value it used. Only one booked with points takes them off the balance, if the visitor keeps one. */
export const saveCheck = (input: NewCheck) => change((s): { id: string } | "missing" | "value-changed" | "short" | "purchase-used" => {
  const again = s.checks.find((c) => c.requestId === input.requestId);
  if (again) return { id: again.id };
  const program = readPrograms(s).find((p) => p.id === input.programId);
  if (!program) return "missing";
  if (program.value !== input.value) return "value-changed";
  const takesPoints = input.status === "booked" && program.balance !== null;
  if (takesPoints && program.balance! < input.points) return "short";

  let bought = input.plan;
  if (input.purchaseId !== null) {
    const purchase = s.purchases.find((p) => p.id === input.purchaseId && p.programId === program.id && !p.undone);
    if (!purchase || s.checks.some((c) => c.purchaseId === purchase.id && !c.undone)) return "purchase-used";
    bought = { points: Math.min(input.points, purchase.bought + purchase.bonus), cents: purchase.paidCents };
  }
  const { betterCents, netValue } = evaluate({ ...input, bought });
  const id = crypto.randomUUID();
  s.checks.push({
    id, requestId: input.requestId, programId: program.id, status: input.status, what: input.what || `${program.shortName} booking`, day: input.today,
    cashCents: input.cashCents, maxCashCents: input.maxCashCents, dueCents: input.dueCents, points: input.points, missedPoints: input.missedPoints,
    value: input.value, betterCents, netValue, purchaseId: input.purchaseId, undone: false,
  });
  if (takesPoints) addEntry(s, { programId: program.id, kind: "redeemed", points: -input.points, day: input.today, checkId: id });
  return { id };
});

/** Hides the check and gives back any points it took, as a new entry. Undoing twice changes nothing. */
export const undoCheck = (checkId: string, day: string) => change((s) => {
  const check = s.checks.find((c) => c.id === checkId);
  if (!check) return false;
  check.undone = true;
  const own = s.entries.filter((e) => e.checkId === checkId);
  const took = own.find((e) => e.kind === "redeemed");
  if (took && !own.some((e) => e.kind === "undone")) addEntry(s, { programId: took.programId, kind: "undone", points: -took.points, day, checkId });
  return true;
});

const openChecks = (s: State) => newest(s.checks.filter((c) => !c.undone), (c) => c.day);
export const listChecks = (): SavedCheck[] => openChecks(state).map((c) => ({
  id: c.id, status: c.status, what: c.what, day: c.day, shortName: shortNameOf(state, c.programId), points: c.points, dueCents: c.dueCents,
  cashCents: c.cashCents, betterCents: c.betterCents, netValue: c.netValue, value: c.value,
}));

/** What the visitor has bought, and the offers and limits they entered, with their programs. */
export const getBuying = (): Buying => ({
  programs: listPrograms(), purchases: newest(state.purchases.filter((p) => !p.undone), (p) => p.day), offers: state.offers, limits: state.limits,
});

/** Adds the points to the balance, and starts one if there isn't any, unless the balance has them already. */
export const savePurchase = (input: NewPurchase) => change((s): { id: string } | "missing" => {
  const again = s.purchases.find((p) => p.requestId === input.requestId);
  if (again) return { id: again.id };
  const { programId, requestId, day, bought, bonus, paidCents, inBalance } = input;
  if (!readPrograms(s).some((p) => p.id === programId)) return "missing";
  const id = crypto.randomUUID();
  s.purchases.push({ id, requestId, programId, day, bought, bonus, paidCents, inBalance, undone: false });
  if (!inBalance) {
    if (!s.accounts.some((a) => a.programId === programId)) addAccountTo(s, programId);
    addEntry(s, { programId, kind: "bought", points: bought + bonus, day, purchaseId: id });
  }
  return { id };
});

/** Takes the points back off, but never below zero, and says how many. Undoing twice changes nothing. */
export const undoPurchase = (purchaseId: string, day: string) => change((s): { points: number } | null => {
  const purchase = s.purchases.find((p) => p.id === purchaseId);
  if (!purchase) return null;
  purchase.undone = true;
  const own = s.entries.filter((e) => e.purchaseId === purchaseId);
  const done = own.find((e) => e.kind === "undone");
  if (done) return { points: -done.points };
  const added = own.find((e) => e.kind === "bought");
  const points = added ? Math.min(added.points, Math.max(0, balanceOf(s, added.programId))) : 0;
  if (added && points > 0) addEntry(s, { programId: added.programId, kind: "undone", points: -points, day, purchaseId });
  return { points };
});

export const removeOffer = (programId: string) => change((s) => { s.offers = s.offers.filter((o) => o.programId !== programId); });
export const saveOffer = (offer: OwnOffer) => change((s) => { s.offers = [...s.offers.filter((o) => o.programId !== offer.programId), offer]; });
/** Null goes back to the listed limit. */
export const setLimit = (programId: string, period: Period, points: number | null) => change((s) => {
  s.limits = s.limits.filter((l) => l.programId !== programId || l.period !== period);
  if (points !== null) s.limits.push({ programId, period, points });
});

/** One key for each check in the history, to spot rows that are logged already. */
export const listCheckKeys = () => openChecks(state).map(checkKey);
export const listImports = (): PastImport[] => [...state.imports].reverse();

function addImport(s: State, kind: PastImport["kind"], input: NewImport<unknown>): string {
  const id = crypto.randomUUID();
  s.imports.push({ id, requestId: input.requestId, kind, fileName: input.fileName, rowCount: input.rows.length, day: input.today, undoneOn: null });
  return id;
}

/** "changed" means something isn't as the preview showed it, and nothing was imported. */
export type ImportResult = { id: string } | "missing" | "changed";

/** All of the rows, or none of them. */
export const importBalances = (input: NewImport<NewBalance>) => change((s): ImportResult => {
  const again = s.imports.find((i) => i.requestId === input.requestId);
  if (again) return { id: again.id };
  const now = new Map(readPrograms(s).map((p) => [p.id, p]));
  for (const { programId, seen, value } of input.rows) {
    if (programId === null) continue;
    const program = now.get(programId);
    if (!program) return "missing";
    if (!seen || seen.balance !== program.balance || seen.value !== program.value || seen.expiresOn !== program.expiresOn) return "changed";
    if (program.value === null && value === null) return "changed";
  }
  const importId = addImport(s, "balances", input);
  for (const row of input.rows) {
    const programId = row.programId ?? addOwnProgram(s, row.name);
    const before = now.get(programId);
    const oldPoints = before?.balance ?? null;
    const expiresOn = row.expiresOn ?? before?.expiresOn ?? null;
    const account = s.accounts.find((a) => a.programId === programId);
    if (account) account.expiresOn = expiresOn;
    else addAccountTo(s, programId, expiresOn);
    if (oldPoints !== row.points) {
      addEntry(s, { programId, kind: oldPoints === null ? "starting" : "adjusted", points: row.points - (oldPoints ?? 0), day: input.today, importId });
    }
    const oldValue = ownValue(s, programId).value;
    const changedValue = row.value !== null && row.value !== before?.value;
    if (changedValue) addValue(s, programId, row.value);
    s.changes.push({
      importId, programId, madeProgram: row.programId === null, oldPoints, newPoints: row.points, oldExpiresOn: before?.expiresOn ?? null, newExpiresOn: expiresOn,
      oldValue, changedValue, lastValuationId: ownValue(s, programId).id,
    });
  }
  return { id: importId };
});

/** Adds past checks to the history. Balances stay as they are, because they already reflect these bookings. */
export const importChecks = (input: NewImport<NewPastCheck>) => change((s): ImportResult => {
  const again = s.imports.find((i) => i.requestId === input.requestId);
  if (again) return { id: again.id };
  const programs = new Set(readPrograms(s).map((p) => p.id));
  const logged = new Set(openChecks(s).map(checkKey));
  for (const row of input.rows) {
    if (!programs.has(row.programId)) return "missing";
    if (!row.repeat && logged.has(checkKey(row))) return "changed";
  }
  const importId = addImport(s, "checks", input);
  for (const row of input.rows) {
    const { betterCents, netValue } = evaluate(row);
    const id = crypto.randomUUID();
    s.checks.push({
      id, requestId: id, importId, programId: row.programId, status: row.status, what: row.what || `${shortNameOf(s, row.programId)} booking`, day: row.day,
      cashCents: row.cashCents, maxCashCents: row.maxCashCents, dueCents: row.dueCents, points: row.points, missedPoints: row.missedPoints, value: row.value,
      betterCents, netValue, purchaseId: null, undone: false,
    });
  }
  return { id: importId };
});

/** Puts back everything an import changed, except programs that changed since. Undoing twice changes nothing. */
export const undoImport = (importId: string, day: string) => change((s): Undone | null => {
  const past = s.imports.find((i) => i.id === importId);
  if (!past) return null;
  const undone: Undone = { fileName: past.fileName, kept: [] };
  if (past.undoneOn) return undone;
  past.undoneOn = day;
  for (const check of s.checks) if (check.importId === importId) check.undone = true;

  for (const c of s.changes.filter((x) => x.importId === importId)) {
    const account = s.accounts.find((a) => a.programId === c.programId);
    if (!account) continue;
    const balance = balanceOf(s, c.programId);
    const added = c.oldPoints === null && (entriesOf(s, c.programId).length !== 1 || account.lastActivityOn !== null || account.exempt);
    if (balance !== c.newPoints || account.expiresOn !== c.newExpiresOn || added || ownValue(s, c.programId).id !== c.lastValuationId) {
      undone.kept.push({ name: nameOf(s, c.programId), balance });
      continue;
    }
    if (c.oldPoints === null) {
      s.accounts = s.accounts.filter((a) => a !== account);
      s.entries = s.entries.filter((e) => e.programId !== c.programId);
    } else {
      if (c.oldPoints !== c.newPoints) addEntry(s, { programId: c.programId, kind: "undone", points: c.oldPoints - c.newPoints, day, importId });
      account.expiresOn = c.oldExpiresOn;
    }
    // A program the import made goes too, unless a check uses it. Then its value has to stay as well.
    if (c.madeProgram) {
      if (!s.checks.some((x) => x.programId === c.programId)) {
        s.programs = s.programs.filter((p) => p.id !== c.programId);
        s.valuations = s.valuations.filter((v) => v.programId !== c.programId);
      }
    } else if (c.changedValue) addValue(s, c.programId, c.oldValue);
  }
  undone.kept.sort((a, b) => a.name.localeCompare(b.name));
  return undone;
});

export const exportChecks = (): ExportCheck[] => openChecks(state).map((c) => ({
  day: c.day, program: nameOf(state, c.programId), status: c.status, what: c.what, cashCents: c.cashCents, dueCents: c.dueCents, points: c.points,
  missedPoints: c.missedPoints, maxCashCents: c.maxCashCents, value: c.value, betterCents: c.betterCents,
}));

export const exportLedger = (): ExportEntry[] => state.accounts.flatMap(({ programId }) => {
  let after = 0;
  return listLedger(programId).map((e) => ({ ...e, program: nameOf(state, programId), after: (after += e.points) }));
}).sort((a, b) => Number(b.id) - Number(a.id));
