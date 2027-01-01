import type { LedgerEntry, LedgerKind, NewAccount, NewCheck, Program } from "@/lib/types";
import { evaluate } from "@/lib/valuation";
import { PUBLISHED_ON, type State } from "./data";

// Every change the demo can make. Each one takes the saved data and returns new data, or an error to show.

export type Change = { ok: true; state: State } | { ok: false; error: string };
const done = (state: State): Change => ({ ok: true, state });
const fail = (error = "That didn't save. Try again."): Change => ({ ok: false, error });

const sum = (ledger: LedgerEntry[]) => ledger.reduce((total, entry) => total + entry.points, 0);

export function programsIn(state: State): Program[] {
  return state.programs.map((p) => {
    const account = state.accounts[p.id];
    return {
      ...p,
      value: state.values[p.id] ?? p.publishedValue!,
      publishedOn: p.publishedValue === null ? null : PUBLISHED_ON,
      balance: account ? sum(account.ledger) : null,
      expiresOn: account?.expiresOn ?? null,
    };
  });
}

/** The history only ever grows: a correction is a new entry. */
function record(state: State, programId: string, kind: LedgerKind, points: number, day: string, what: string | null = null): State {
  const account = state.accounts[programId]!;
  const entry = { id: String(state.nextId), kind, points, day, what };
  return { ...state, nextId: state.nextId + 1, accounts: { ...state.accounts, [programId]: { ...account, ledger: [...account.ledger, entry] } } };
}

export function setBalance(state: State, programId: string, points: number, today: string): Change {
  const account = state.accounts[programId];
  if (!account) return fail();
  const change = points - sum(account.ledger);
  return done(change === 0 ? state : record(state, programId, "adjusted", change, today));
}

/** Null goes back to the published value. */
export function setValue(state: State, programId: string, value: number | null): Change {
  const program = state.programs.find((p) => p.id === programId);
  if (!program || (value === null && program.publishedValue === null)) return fail();
  const values = { ...state.values };
  if (value === null || value === program.publishedValue) delete values[programId];
  else values[programId] = value;
  return done({ ...state, values });
}

export function setExpiration(state: State, programId: string, expiresOn: string | null): Change {
  const account = state.accounts[programId];
  return account ? done({ ...state, accounts: { ...state.accounts, [programId]: { ...account, expiresOn } } }) : fail();
}

/** Adds a balance for a listed program, or for a new one when programId is null. */
export function addAccount(state: State, input: NewAccount): Change {
  const name = input.name.trim();
  let next = state;
  let id = input.programId;
  if (id === null) {
    if (!name) return fail("Enter the program's name.");
    if (/\d(?:[\s-]?\d){4,}/.test(name)) return fail("That looks like a membership number. Enter just the program's name.");
    id = `own-${state.nextId}`;
    next = { ...state, nextId: state.nextId + 1, programs: [...state.programs, { id, name, shortName: name, kind: "other", publishedValue: null }] };
  }
  if (next.accounts[id]) return fail("You've already added this program.");
  next = { ...next, accounts: { ...next.accounts, [id]: { expiresOn: input.expiresOn, ledger: [] } } };
  return setValue(record(next, id, "starting", input.points, input.today), id, input.value);
}

/** The new check is first in the list. A booked one takes its points off the balance, if there is one. */
export function saveCheck(state: State, input: NewCheck): Change {
  const program = programsIn(state).find((p) => p.id === input.programId);
  if (!program) return fail();
  const takesPoints = input.status === "booked" && program.balance !== null;
  if (takesPoints && program.balance! < input.points) return fail("You don't have enough points for this yet.");
  const { programId, status, points, dueCents, cashCents, today: day } = input;
  const { value, shortName } = program;
  const { betterCents, netValue } = evaluate({ ...input, value });
  const what = input.what.trim() || `${shortName} booking`;
  const check = { id: String(state.nextId), programId, status, what, day, shortName, points, dueCents, cashCents, betterCents, netValue, value };
  const next = { ...state, nextId: state.nextId + 1, checks: [check, ...state.checks] };
  return done(takesPoints ? record(next, programId, "redeemed", -points, day, what) : next);
}

/** Removes the check and gives back any points it took, as a new entry. */
export function undoCheck(state: State, checkId: string, today: string): Change {
  const check = state.checks.find((c) => c.id === checkId);
  if (!check) return fail();
  const next = { ...state, checks: state.checks.filter((c) => c !== check) };
  const tookPoints = check.status === "booked" && state.accounts[check.programId];
  return done(tookPoints ? record(next, check.programId, "undone", check.points, today, check.what) : next);
}
