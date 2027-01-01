import { describe, expect, it } from "vitest";
import { parseCsv, toCsv } from "@/lib/csv";
import { balancesCsv, checksCsv, emptyCsv, historyCsv } from "@/lib/export";
import { type BalanceRow, checkKey, type CheckRow, decode, NEW, planBalances, planChecks, readImport } from "@/lib/import";
import type { Program } from "@/lib/types";

const program = (id: string, name: string, shortName: string, over: Partial<Program> = {}): Program =>
  ({ id, name, shortName, kind: "airline", value: 150, publishedValue: 150, publishedOn: "2026-12-31", balance: null, expiresOn: null, lastActivityOn: null, exempt: false, bookedOn: null, bookedWhat: null, rule: null, ...over });
const hyatt = program("hyatt", "World of Hyatt", "Hyatt", { balance: 9000, expiresOn: "2028-09-19" });
const united = program("united", "United MileagePlus", "United", { value: 130 });
const programs = [hyatt, united];

const balances = (text: string) => {
  const file = readImport(text);
  if ("error" in file || file.kind !== "balances") throw new Error("not balances");
  return file;
};
const checks = (text: string) => {
  const file = readImport(text);
  if ("error" in file || file.kind !== "checks") throw new Error("not checks");
  return file;
};
const problem = (text: string) => (readImport(text) as { error: string }).error;

describe("CSV text", () => {
  it("reads quotes, line breaks in cells, and every kind of line ending", () => {
    expect(parseCsv('\uFEFFa,"b ""c"", d"\r\n"two\nlines",\r\n\nlast,1')).toEqual([["a", 'b "c", d'], ["two\nlines", ""], [""], ["last", "1"]]);
  });
  it("finds semicolons and tabs", () => {
    expect(parseCsv("Program;Points\nA, Inc;5")).toEqual([["Program", "Points"], ["A, Inc", "5"]]);
    expect(parseCsv("Program\tPoints\nA\t5")).toEqual([["Program", "Points"], ["A", "5"]]);
  });
  it("never writes text that a spreadsheet would run, and reads it back the same", () => {
    const risky = ["=1+1", "+1", "-1", "@SUM(A1)", '=HYPERLINK("x","y")', "a, b", "it's", "'quoted'", " padded"];
    const text = toCsv([risky, [-5, null, { number: "-12.50" }]]);
    expect(text).toContain("'=1+1,'+1,'-1,'@SUM(A1)");
    expect(text).toContain("-5,,-12.50\r\n");
    expect(parseCsv(text)[0]).toEqual(risky.map((cell) => cell.trim()));
  });
});

describe("opening a file", () => {
  const bytes = (text: string) => new TextEncoder().encode(text);
  it("reads UTF-8, UTF-16 and Windows text", () => {
    expect(decode(bytes("Café"))).toEqual({ text: "Café" });
    expect(decode(new Uint8Array([0x43, 0x61, 0x66, 0xe9]))).toEqual({ text: "Café" });
    expect(decode(new Uint8Array([0xff, 0xfe, 0x48, 0, 0x69, 0]))).toEqual({ text: "Hi" });
  });
  it("refuses a spreadsheet, and a file that's too big", () => {
    expect(decode(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0]))).toMatchObject({ error: expect.stringContaining("isn't a CSV file") });
    expect(decode(new Uint8Array(1_000_001))).toMatchObject({ error: expect.stringContaining("bigger than 1 MB") });
  });
  it("says what's missing", () => {
    expect(problem("")).toBe("This file is empty.");
    expect(problem("Program,Points\n,\n")).toBe("This file is empty.");
    expect(problem("Date,Description,Amount\n1,2,3")).toBe("It needs a Program column and a Points column. Its columns are Date, Description and Amount. Rename them, or start from an empty file below.");
    expect(problem("Date,Program,Cash price,Points\n1,2,3,4")).toContain("It needs a Booked or skipped column.");
    expect(problem(`Program,Points\n${"Hyatt,1\n".repeat(1001)}`)).toContain("more than 1,000 rows");
    expect(readImport(`Program,Points\n${"Hyatt,1\n".repeat(1000)}`)).toHaveProperty("rows");
  });
});

describe("balances", () => {
  it("reads known columns in any order, and never keeps the others", () => {
    const file = balances('Member number,points,PROGRAM,Expires On,Cents per point\n123456789,"12,000",Hyatt,9/19/2029,1.6\n');
    expect(file).toEqual({ kind: "balances", ignored: ["Member number"], bad: [], rows: [{ row: 2, name: "Hyatt", points: 12000, value: 160, expiresOn: "2029-09-19" }] });
    expect(JSON.stringify(file)).not.toContain("123456789");
  });
  it("keeps the spreadsheet's row numbers, and leaves out what can't be read", () => {
    const file = balances("Program,Points,Cents per point,Expires on\n\nHyatt,12k,,\nUnited,\"17,50\",,\n,5,,\nUnited,1,0,\nUnited,1,,2026-02-30\nUnited,-5,,\nUnited,0,,");
    expect(file.rows.map((r) => r.row)).toEqual([9]);
    expect(file.bad.map((r) => [r.row, r.shown])).toEqual([[3, "12k"], [4, "17,50"], [5, ""], [6, "0"], [7, "2026-02-30"], [8, "-5"]]);
  });

  const row = (over: Partial<BalanceRow>): BalanceRow => ({ row: 2, name: "World of Hyatt", points: 9000, value: null, expiresOn: null, ...over });
  const plan = (rows: BalanceRow[], answers = {}) => planBalances(rows, programs, answers);
  it("tells changes from what's already up to date", () => {
    expect(plan([row({})])[0]).toMatchObject({ group: "same", input: null });
    expect(plan([row({ value: 150, expiresOn: "2028-09-19" })])[0]!.group).toBe("same");
    expect(plan([row({ points: 12000 })])[0]).toMatchObject({ group: "change", input: { programId: "hyatt", points: 12000, seen: { balance: 9000, value: 150, expiresOn: "2028-09-19" } } });
    expect(plan([row({ value: 160 })])[0]!.group).toBe("change");
    expect(plan([row({ name: "united", points: 0 })])[0]).toMatchObject({ group: "change", program: { id: "united" } });
  });
  it("refuses a program that's in the file twice, and a membership number", () => {
    expect(plan([row({}), row({ row: 3, name: "hyatt", points: 5 })]).map((p) => p.group)).toEqual(["bad", "bad"]);
    expect(plan([row({ name: "Club" }), row({ row: 3, name: "club" })]).map((p) => p.group)).toEqual(["bad", "bad"]);
    expect(plan([row({ name: "Club 1234 5678" })])[0]).toMatchObject({ group: "bad", error: expect.stringContaining("membership number") });
  });
  it("needs a value for a program that has none", () => {
    const jal = { ...program("jal", "Japan Airlines Mileage Bank", "JAL"), value: null, publishedValue: null };
    const of = (value: number | null, name = "JAL", answers = {}) => planBalances([row({ name, value })], [jal], answers)[0];
    expect(of(null)).toMatchObject({ group: "bad", input: null, error: "Add cents per point to this row to bring it in." });
    expect(of(130)).toMatchObject({ group: "change", input: { programId: "jal", value: 130, seen: { balance: null, value: null } } });
    expect(of(null, "Club", { 2: "jal" })).toMatchObject({ group: "ask", input: null, error: expect.stringContaining("Add cents per point") });
    const check = { row: 2, name: "JAL", status: "booked" as const, what: "", day: "2026-05-03", cashCents: 5, dueCents: 0, points: 5, missedPoints: 0, maxCashCents: null };
    expect(planChecks([{ ...check, value: null }], [jal], new Set(), {})[0]).toMatchObject({ group: "bad", input: null });
    expect(planChecks([{ ...check, value: 130 }], [jal], new Set(), {})[0]).toMatchObject({ group: "new", input: { value: 130 } });
  });
  it("leaves out a name it doesn't know until the user answers", () => {
    const club = row({ row: 4, name: "Club", points: 7, value: 60 });
    expect(plan([club])[0]).toMatchObject({ group: "ask", input: null, error: "" });
    expect(plan([club], { 4: NEW })[0]).toMatchObject({ group: "ask", input: { programId: null, name: "Club", value: 60, seen: null } });
    expect(plan([{ ...club, value: null }], { 4: NEW })[0]).toMatchObject({ input: null, error: expect.stringContaining("Add cents per point") });
    expect(plan([club], { 4: "hyatt" })[0]).toMatchObject({ input: { programId: "hyatt", seen: { balance: 9000 } } });
    expect(plan([row({ points: 1 }), club], { 4: "hyatt" })[1]).toMatchObject({ input: null, error: expect.stringContaining("twice") });
    expect(plan([club, { ...club, row: 5, name: "Other" }], { 4: "hyatt", 5: "hyatt" }).map((p) => p.input !== null)).toEqual([true, false]);
  });
});

describe("past checks", () => {
  const head = "Date,Program,Booked or skipped,What,Cash price,Cash due,Points,Points you’d have earned,Most you'd pay,Cents per point,Better than cash\n";
  it("reads every column, and fills in the optional ones", () => {
    const file = checks(`${head}11/14/2026,United,BOOKED,Flight to Denver,"$1,289.00",5.6,"17,500",900,400,1.25,ignored\n1/2/26,United,skipped,,50,,100,,,,`);
    expect(file.ignored).toEqual([]);
    expect(file.rows).toEqual([
      { row: 2, name: "United", status: "booked", what: "Flight to Denver", day: "2026-11-14", cashCents: 128900, dueCents: 560, points: 17500, missedPoints: 900, maxCashCents: 40000, value: 125 },
      { row: 3, name: "United", status: "skipped", what: "", day: "2026-01-02", cashCents: 5000, dueCents: 0, points: 100, missedPoints: 0, maxCashCents: null, value: null },
    ]);
  });
  it("reads the three ways a check can end, and the two words older files use", () => {
    const words = ["Booked with points", "booked with CASH", "Not booked", "Booked", "Skipped", "Cash"];
    const file = checks(head + words.map((word) => `2026-01-02,United,${word},,50,,100,,,,`).join("\n"));
    expect(file.rows.map((r) => r.status)).toEqual(["booked", "cash", "skipped", "booked", "skipped"]);
    expect(file.bad).toMatchObject([{ row: 7, shown: "Cash", error: "This must say Booked with points, Booked with cash or Not booked." }]);
  });
  it("says why a row can't be read", () => {
    const file = checks(`${head}14/32/2026,United,Booked,Trip,5,,5,,,,\n2026-01-01,United,maybe,Trip,5,,5,,,,\n2026-01-01,United,Booked,,0,,5,,,,\n2026-01-01,United,Booked,,5,,0,,,,\n2026-01-01,United,Booked,,"1.289,00",,5,,,,`);
    expect(file.rows).toEqual([]);
    expect(file.bad.map((r) => r.name)).toEqual(["Trip", "Trip", "United", "United", "United"]);
    expect(file.bad.map((r) => r.error.split(" ").slice(0, 3).join(" "))).toEqual(["This date can't", "This must say", "Enter an amount", "Points must be", "Enter an amount"]);
  });

  const row = (over: Partial<CheckRow> = {}): CheckRow => ({
    row: 2, name: "United", status: "booked", what: "Trip", day: "2026-05-03", cashCents: 21400, dueCents: 560, points: 12500, missedPoints: 0, maxCashCents: null, value: null, ...over,
  });
  it("flags rows that are logged already, in the history or earlier in the file", () => {
    const logged = new Set([checkKey({ ...row(), programId: "united" })]);
    expect(planChecks([row()], programs, logged, {})[0]).toMatchObject({ group: "logged", note: "Already in your history.", input: { repeat: true } });
    expect(planChecks([row({ status: "skipped" })], programs, logged, {})[0]).toMatchObject({ group: "new", input: { repeat: false, value: 130 } });
    const twice = planChecks([row(), row({ row: 3, what: "Other words" }), row({ row: 4, points: 1 })], programs, new Set(), {});
    expect(twice.map((p) => [p.group, p.note])).toEqual([["new", ""], ["logged", "Same as row 2. Tick it if you booked two."], ["new", ""]]);
  });
  it("asks about a name it doesn't know, and keeps asking so the answer can change", () => {
    expect(planChecks([row({ name: "Club" })], programs, new Set(), {})[0]).toMatchObject({ group: "ask", input: null });
    expect(planChecks([row({ name: "Club" })], programs, new Set(), { 2: "hyatt" })[0]).toMatchObject({ group: "ask", input: { programId: "hyatt" } });
  });
});

describe("exports", () => {
  it("come back in as nothing new", () => {
    const file = balances(balancesCsv([{ ...hyatt, value: 165 }, united, program("x", "=Odd, name", "Odd", { balance: 0 })]));
    expect(file.rows.map((r) => [r.name, r.points, r.value, r.expiresOn])).toEqual([["World of Hyatt", 9000, 165, "2028-09-19"], ["=Odd, name", 0, 150, null]]);
    const check = { day: "2026-05-03", program: "United MileagePlus", status: "booked" as const, what: "-Trip", cashCents: 21400, dueCents: 560, points: 12500, missedPoints: 10, maxCashCents: null, value: 130, betterCents: -4590 };
    const text = checksCsv([check]);
    expect(text).toContain(",-45.90\r\n");
    const again = checks(text);
    expect(again.ignored).toEqual([]);
    expect(planChecks(again.rows, programs, new Set([checkKey({ ...check, programId: "united" })]), {})[0]).toMatchObject({ group: "logged", input: { what: "-Trip", missedPoints: 10 } });
    const statuses = ["booked", "cash", "skipped"] as const;
    expect(checks(checksCsv(statuses.map((status) => ({ ...check, status })))).rows.map((r) => r.status)).toEqual(statuses);
  });
  it("names each kind of change in the points history, which can't be imported", () => {
    const entry = { id: "1", day: "2026-05-03", program: "Hyatt", points: -5, after: 10, what: null, file: null, paidCents: null, bonus: null };
    const text = historyCsv([{ ...entry, kind: "adjusted" }, { ...entry, kind: "redeemed", what: "Trip" }, { ...entry, kind: "starting", file: "a.csv" }, { ...entry, kind: "undone", file: "a.csv" }]);
    expect(parseCsv(text).slice(1).map((r) => r[2])).toEqual(["Balance updated", "Booked: Trip", "Imported from a.csv", "Import undone: a.csv"]);
    expect(problem(text)).toContain("It needs a Points column");
  });
  it("start from an empty file with the right columns", () => {
    expect(problem(emptyCsv("balances"))).toBe("This file is empty.");
    expect(problem(emptyCsv("checks"))).toBe("This file is empty.");
  });
});
