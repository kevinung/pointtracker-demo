// Reading and writing CSV text. No rules about points here: those are in import.ts and export.ts.

/** Every record, blank ones included, so a record's place matches its row number in a spreadsheet. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const split = separator(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell.trim() === "") { cell = ""; quoted = true; }
    else if (c === split) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row);
      row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length > 0) { row.push(cell); rows.push(row); }
  return rows.map((cells) => cells.map((value) => plain(value.trim())));
}

/** Comma, semicolon or tab, whichever the first line uses most. */
function separator(text: string): string {
  const line = (/^\s*([^\r\n]*)/.exec(text)?.[1] ?? "").replace(/"[^"]*"/g, "");
  const count = (mark: string) => line.split(mark).length;
  return [",", ";", "\t"].reduce((best, mark) => (count(mark) > count(best) ? mark : best));
}

// A spreadsheet runs text that starts with one of these as a formula. An apostrophe in front keeps it as text.
const FORMULA = /^[=+\-@\t\r]/;
/** Takes off the apostrophe that toCsv adds, so an exported file reads back the same. */
const plain = (value: string) => (value.startsWith("'") && FORMULA.test(value.slice(1)) ? value.slice(1) : value);

/** A number already written out, like "-12.50". Never use it for text from a person. */
export type Written = { number: string };
export type Cell = string | number | null | Written;

/** Numbers are written as they are. Text is made safe to open in a spreadsheet. */
export function toCsv(rows: Cell[][]): string {
  const cell = (value: Cell) => {
    if (value === null) return "";
    if (typeof value === "number") return String(value);
    if (typeof value === "object") return value.number;
    const safe = FORMULA.test(value) ? `'${value}` : value;
    return /[",;\t\r\n]|^\s|\s$/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  // The mark at the start tells Excel that the text is UTF-8.
  return `\uFEFF${rows.map((row) => `${row.map(cell).join(",")}\r\n`).join("")}`;
}
