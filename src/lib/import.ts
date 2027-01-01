// Turns a CSV file into rows to preview, and the preview into what gets saved. Runs in the browser,
// so columns PointTracker doesn't know are never saved. Every row is checked again when it's saved.
import { parseCsv } from "./csv";
import { isDay } from "./dates";
import { MAX_POINTS, points as grouping, readMoney, readPoints, readValue } from "./format";
import { type AnyProgram, CHECK_STATUSES, STATUS_NAMES, type CheckStatus, type NewBalance, type NewPastCheck } from "./types";

export const MAX_ROWS = 1000;
export const MAX_BYTES = 1_000_000;
export const LOOKS_LIKE_NUMBER = /\d(?:[\s-]?\d){4,}/;
export const NUMBER_NAME = "That looks like a membership number. Enter just the program's name.";
const NO_VALUE = "Add cents per point to this row to bring it in.";
const TWICE = "This program is in the file twice. Keep one row for it.";

const COLUMNS = {
  date: "Date", program: "Program", status: "Booked or skipped", what: "What", cash: "Cash price", due: "Cash due", points: "Points",
  missed: "Points you'd have earned", cap: "Most you'd pay", value: "Cents per point", expires: "Expires on",
} as const;
type Column = keyof typeof COLUMNS;
const NEEDS = { balances: ["program", "points"], checks: ["date", "program", "status", "cash", "points"] } as const;
const USES: Record<"balances" | "checks", Column[]> = {
  balances: ["program", "points", "value", "expires"],
  checks: ["date", "program", "status", "what", "cash", "due", "points", "missed", "cap", "value"],
};
/** Names match whatever their capitals, spaces and punctuation. */
const key = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() || name.trim();
/** Files from before cash bookings say "Booked", which meant with points, or "Skipped". */
const STATUSES = new Map<string, CheckStatus>([
  ...CHECK_STATUSES.map((status) => [key(STATUS_NAMES[status]), status] as const), ["booked", "booked"], ["skipped", "skipped"],
]);
const RESULT = key("Better than cash");

export type BadRow = { row: number; name: string; shown: string; error: string };
export type BalanceRow = { row: number; name: string; points: number; value: number | null; expiresOn: string | null };
export type CheckRow = {
  row: number; name: string; status: CheckStatus; what: string; day: string; cashCents: number; dueCents: number;
  points: number; missedPoints: number; maxCashCents: number | null; value: number | null;
};
type Read<Row> = { rows: Row[]; bad: BadRow[]; ignored: string[] };
export type ImportFile = ({ kind: "balances" } & Read<BalanceRow>) | ({ kind: "checks" } & Read<CheckRow>);

/** The text of a file, or what's wrong with it. Excel can save CSV as UTF-8, UTF-16 or Windows text. */
export function decode(bytes: Uint8Array): { text: string } | { error: string } {
  if (bytes.length > MAX_BYTES) return { error: "This file is bigger than 1 MB. Split it into smaller files." };
  const wide = bytes[0] === 0xff && bytes[1] === 0xfe;
  if (!wide && bytes.includes(0)) return { error: "This isn't a CSV file. In your spreadsheet app, save or export it as CSV first." };
  if (wide) return { text: new TextDecoder("utf-16le").decode(bytes) };
  try {
    return { text: new TextDecoder("utf-8", { fatal: true }).decode(bytes) };
  } catch {
    return { text: new TextDecoder("windows-1252").decode(bytes) };
  }
}

const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

export function readImport(text: string): ImportFile | { error: string } {
  const records = parseCsv(text);
  const top = records.findIndex((cells) => cells.some(Boolean));
  if (top < 0) return { error: "This file is empty." };
  const header = records[top]!;
  const at: Partial<Record<Column, number>> = {};
  const ignored: string[] = [];
  const known = Object.entries(COLUMNS) as [Column, string][];
  const found = header.map((name) => known.find(([, label]) => key(label) === key(name))?.[0]);
  const kind = found.includes("cash") || found.includes("status") ? "checks" : "balances";
  header.forEach((name, i) => {
    const column = found[i];
    if (column && at[column] === undefined && USES[kind].includes(column)) at[column] = i;
    else if (name && key(name) !== RESULT) ignored.push(name.slice(0, 60));
  });

  const missing = NEEDS[kind].filter((column) => at[column] === undefined).map((column) => COLUMNS[column]);
  if (missing.length > 0) {
    const names = header.filter(Boolean).slice(0, 12).map((name) => name.slice(0, 60));
    return {
      error: `It needs ${list(missing.map((name) => `a ${name} column`))}. ${names.length === 1 ? "Its only column is" : "Its columns are"} ${list(names)}. Rename them, or start from an empty file below.`,
    };
  }
  const lines = records.map((cells, i) => ({ row: i + 1, cells })).slice(top + 1).filter(({ cells }) => cells.some(Boolean));
  if (lines.length === 0) return { error: "This file is empty." };
  if (lines.length > MAX_ROWS) return { error: "This file has more than 1,000 rows. Split it into smaller files." };

  const bad: BadRow[] = [];
  const read = <Row>(readRow: (row: number, cell: (column: Column) => string) => Row) => lines.flatMap(({ row, cells }) => {
    const cell = (column: Column) => (at[column] === undefined ? "" : cells[at[column]] ?? "");
    try {
      return [readRow(row, cell)];
    } catch (error) {
      if (!(error instanceof Unreadable)) throw error;
      bad.push({ row, name: cell("what") || cell("program") || "No name", shown: error.shown, error: error.message });
      return [];
    }
  });
  if (kind === "balances") return { kind, rows: read(balanceRow), bad, ignored };
  return { kind, rows: read(checkRow), bad, ignored };
}

class Unreadable extends Error {
  constructor(readonly shown: string, message: string) { super(message); }
}
type Cells = (column: Column) => string;

function balanceRow(row: number, cell: Cells): BalanceRow {
  return { row, name: programName(cell), points: points(cell("points"), 0), value: value(cell("value")), expiresOn: cell("expires") ? date(cell("expires")) : null };
}

function checkRow(row: number, cell: Cells): CheckRow {
  const day = date(cell("date"));
  const name = programName(cell);
  const status = STATUSES.get(key(cell("status")));
  if (!status) throw new Unreadable(cell("status"), "This must say Booked with points, Booked with cash or Not booked.");
  const cap = cell("cap") ? money(cell("cap"), 1) : null;
  return {
    row, name, status, day, what: cell("what").slice(0, 120), cashCents: money(cell("cash"), 1), dueCents: cell("due") ? money(cell("due"), 0) : 0,
    points: points(cell("points"), 1), missedPoints: cell("missed") ? points(cell("missed"), 0) : 0, maxCashCents: cap, value: value(cell("value")),
  };
}

function programName(cell: Cells): string {
  const name = cell("program");
  if (!name) throw new Unreadable("", "Enter the program's name.");
  return name;
}

// Commas only where thousands go, so "17,50" is refused instead of read as 1,750.
const GROUPED = /^(\d+|\d{1,3}(,\d{3})+)?(\.\d*)?$/;
const grouped = (text: string) => GROUPED.test(text.replace(/^\$\s*/, ""));

function points(text: string, least: number): number {
  const n = grouped(text) ? readPoints(text) : null;
  if (n === null || n < least || n > MAX_POINTS) throw new Unreadable(text, "Points must be a whole number, like 12,000.");
  return n;
}
function money(text: string, least: number): number {
  const n = grouped(text) ? readMoney(text) : null;
  if (n === null || n < least) throw new Unreadable(text, "Enter an amount like 450 or 450.00.");
  return n;
}
function value(text: string): number | null {
  if (!text) return null;
  const n = grouped(text) ? readValue(text) : null;
  if (n === null) throw new Unreadable(text, "Enter cents per point, like 1.50.");
  return n;
}
/** 2026-11-14, or 11/14/2026 with the month first. */
function date(text: string): string {
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(text);
  const day = us ? `${us[3]!.padStart(4, "20")}-${us[1]!.padStart(2, "0")}-${us[2]!.padStart(2, "0")}` : text;
  if (!isDay(day)) throw new Unreadable(text, "This date can't be read. Write it like 2026-11-14.");
  return day;
}

// The preview. Each row lands in a group, and has an `input` only when it could be imported.

/** What the user picked for a name PointTracker doesn't know, by row: a program id, NEW, or nothing. */
export type Answers = Record<number, string>;
export const NEW = "new";

/** A program the user already holds wins over another of the same name. */
function match(name: string, programs: AnyProgram[]): AnyProgram | null {
  const same = programs.filter((p) => key(p.name) === key(name) || key(p.shortName) === key(name));
  return same.find((p) => p.balance !== null) ?? same[0] ?? null;
}

export type BalancePlan = { source: BalanceRow; group: "ask" | "change" | "same" | "bad"; program: AnyProgram | null; error: string; input: NewBalance | null };

export function planBalances(rows: BalanceRow[], programs: AnyProgram[], answers: Answers): BalancePlan[] {
  const matched = rows.map((row) => match(row.name, programs));
  const target = (row: BalanceRow, program: AnyProgram | null) => program?.id ?? `name:${key(row.name)}`;
  const times = new Map<string, number>();
  rows.forEach((row, i) => times.set(target(row, matched[i]!), (times.get(target(row, matched[i]!)) ?? 0) + 1));
  const taken = new Set(matched.flatMap((p) => (p ? [p.id] : [])));

  return rows.map((row, i) => {
    const known = matched[i]!;
    const plan = (group: BalancePlan["group"], over: Partial<BalancePlan> = {}): BalancePlan => ({ source: row, group, program: known, error: "", input: null, ...over });
    if (!known && LOOKS_LIKE_NUMBER.test(row.name)) return plan("bad", { error: NUMBER_NAME });
    if (times.get(target(row, known))! > 1) return plan("bad", { error: TWICE });
    if (known) {
      if (known.value === null && row.value === null) return plan("bad", { error: NO_VALUE });
      const same = known.balance === row.points && (row.value ?? known.value) === known.value && (row.expiresOn ?? known.expiresOn) === known.expiresOn;
      return same ? plan("same") : plan("change", { input: newBalance(row, known) });
    }
    const answer = answers[row.row] ?? "";
    if (!answer) return plan("ask");
    if (answer === NEW) {
      return row.value === null ? plan("ask", { error: "Add cents per point to this row to bring it in as a new program." }) : plan("ask", { input: newBalance(row, null) });
    }
    const program = programs.find((p) => p.id === answer);
    if (!program) return plan("ask");
    if (taken.has(program.id)) return plan("ask", { error: TWICE });
    if (program.value === null && row.value === null) return plan("ask", { error: NO_VALUE });
    taken.add(program.id);
    return plan("ask", { program, input: newBalance(row, program) });
  });
}

const newBalance = (row: BalanceRow, program: AnyProgram | null): NewBalance => ({
  programId: program?.id ?? null, name: row.name.slice(0, 60), points: row.points, value: row.value, expiresOn: row.expiresOn,
  seen: program && { balance: program.balance, value: program.value, expiresOn: program.expiresOn },
});

export type CheckPlan = { source: CheckRow; group: "ask" | "new" | "logged" | "bad"; program: AnyProgram | null; note: string; input: NewPastCheck | null };

/** Two checks with the same key are taken to be the same one. */
export const checkKey = (c: { day: string; programId: string; cashCents: number; points: number; status: string }) =>
  [c.day, c.programId, c.cashCents, c.points, c.status].join("|");

export function planChecks(rows: CheckRow[], programs: AnyProgram[], logged: ReadonlySet<string>, answers: Answers): CheckPlan[] {
  const first = new Map<string, number>();
  return rows.map((row) => {
    const known = match(row.name, programs);
    const program = known ?? programs.find((p) => p.id === answers[row.row]) ?? null;
    if (!program) return { source: row, group: "ask", program, note: "Not listed? Add this program to your balances first, then import the file again.", input: null };
    const value = row.value ?? program.value;
    if (value === null) return { source: row, group: known ? "bad" : "ask", program, note: NO_VALUE, input: null };
    const same = checkKey({ ...row, programId: program.id });
    const earlier = first.get(same);
    if (earlier === undefined) first.set(same, row.row);
    const note = logged.has(same) ? "Already in your history." : earlier === undefined ? "" : `Same as row ${earlier}. Tick it if you booked two.`;
    const input: NewPastCheck = {
      programId: program.id, status: row.status, what: row.what, day: row.day, cashCents: row.cashCents, maxCashCents: row.maxCashCents, dueCents: row.dueCents,
      points: row.points, missedPoints: row.missedPoints, value, repeat: note !== "",
    };
    return { source: row, group: !known ? "ask" : note ? "logged" : "new", program, note, input };
  });
}

/** "1 balance" or "3 past checks" */
export const counted = (kind: "balances" | "checks", n: number) =>
  `${grouping(n)} ${kind === "balances" ? (n === 1 ? "balance" : "balances") : n === 1 ? "past check" : "past checks"}`;
