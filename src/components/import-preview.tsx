import { type ReactNode, useMemo, useState } from "react";
import { niceDay } from "@/lib/dates";
import { cents, points, signedPoints } from "@/lib/format";
import { type Answers, type BadRow, type BalancePlan, type CheckPlan, counted, type ImportFile, NEW, planBalances, planChecks } from "@/lib/import";
import { comparison, prices } from "@/lib/outcome";
import { type AnyProgram, type NewBalance, type NewPastCheck, STATUS_NAMES } from "@/lib/types";
import { evaluate } from "@/lib/valuation";

type Props = {
  name: string; file: ImportFile; programs: AnyProgram[]; logged: string[]; busy: boolean; error: string;
  onSave: (rows: { kind: "balances"; rows: NewBalance[] } | { kind: "checks"; rows: NewPastCheck[] }) => void; onCancel: () => void;
};
/** One line of the preview. With `on`, it has a box to tick. */
type Line = { row: number; name: string; under: string; main: string; sub: string; note?: ReactNode; on?: boolean };

const rowName = (row: number) => `Row\u00a0${row}`;

export function ImportPreview({ name, file, programs, logged, busy, error, onSave, onCancel }: Props) {
  const [answers, setAnswers] = useState<Answers>({});
  const [ticks, setTicks] = useState<Record<number, boolean>>({});
  const keys = useMemo(() => new Set(logged), [logged]);

  const ask = (row: number, options: boolean) => (
    <span className="fld">
      <label className="small" htmlFor={`ask-${row}`}>Which program is this?</label>
      <select className="box" id={`ask-${row}`} value={answers[row] ?? ""} onChange={(event) => setAnswers({ ...answers, [row]: event.target.value })}>
        <option value="">Leave it out</option>
        {options && <option value={NEW}>Add it as a new program</option>}
        {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </span>
  );
  const lines = (rows: Line[]) => (
    <ul className="list">
      {rows.map((line) => (
        <li className="prow" key={line.row}>
          <span className="p0">{line.on !== undefined && <input type="checkbox" id={`row-${line.row}`} checked={line.on} disabled={busy} onChange={() => setTicks({ ...ticks, [line.row]: !line.on })} />}</span>
          {line.on === undefined ? <span className="p1"><b>{line.name}</b><span className="small muted">{line.under}</span></span>
            : <label className="p1" htmlFor={`row-${line.row}`}><b>{line.name}</b><span className="small muted">{line.under}</span></label>}
          <span className="p2">{line.main}<br /><span className="small muted">{line.sub}</span></span>
          <span className="p3">{line.note}</span>
        </li>
      ))}
    </ul>
  );
  const group = (title: string, text: string, rows: Line[]) => rows.length > 0 && (
    <section style={{ marginTop: 30 }}>
      <h2>{title}</h2>
      <p className="small muted" style={{ margin: "3px 0 10px" }}>{text}</p>
      {lines(rows)}
    </section>
  );
  const cantRead = (rows: BadRow[]) => group("Can't be read", "Left out. Fix these in your file and import it again. Rows already imported will be recognized.",
    rows.sort((a, b) => a.row - b.row).map((r) => ({ row: r.row, name: r.name, under: rowName(r.row), main: r.shown, sub: "", note: <span className="small bad">{r.error}</span> })));
  const needsAnswer = (rows: Line[]) => group("Needs your answer",
    rows.length === 1 ? "This name isn't in PointTracker. It's left out unless you pick a program." : "These names aren't in PointTracker. They're left out unless you pick a program.", rows);

  const total = file.rows.length + file.bad.length;
  const ticked = (row: number, usual = true) => ticks[row] ?? usual;
  let body: ReactNode;
  let count: number;
  let save: () => void;

  if (file.kind === "balances") {
    const plans = planBalances(file.rows, programs, answers);
    const chosen = plans.filter((p) => p.input && (p.group === "ask" || ticked(p.source.row))).map((p) => p.input!);
    count = chosen.length;
    save = () => onSave({ kind: "balances", rows: chosen });
    const of = (kind: BalancePlan["group"]) => plans.filter((p) => p.group === kind);
    body = (
      <>
        {needsAnswer(of("ask").map((p) => ({
          ...balanceLine(p), name: p.source.name,
          note: <>{ask(p.source.row, true)}{p.error ? <span className="small bad">{p.error}</span> : p.program && p.input && <span className="small muted">{balanceNote(p.input, p.program)}</span>}</>,
        })))}
        {group("Changes", "Untick any you don't want.", of("change").map((p) => ({ ...balanceLine(p), on: ticked(p.source.row) })))}
        {group("Already up to date", "Nothing to import for these.", of("same").map((p) => ({ ...balanceLine(p), sub: "", note: "" })))}
        {cantRead([...file.bad, ...of("bad").map((p) => ({ row: p.source.row, name: p.source.name, shown: `${points(p.source.points)} points`, error: p.error }))])}
      </>
    );
  } else {
    const plans = planChecks(file.rows, programs, keys, answers);
    const chosen = plans.filter((p) => p.input && ticked(p.source.row, !p.input.repeat)).map((p) => p.input!);
    count = chosen.length;
    save = () => onSave({ kind: "checks", rows: chosen });
    const of = (kind: CheckPlan["group"]) => plans.filter((p) => p.group === kind);
    const line = (p: CheckPlan): Line => ({ ...checkLine(p), on: p.input ? ticked(p.source.row, !p.input.repeat) : undefined });
    body = (
      <>
        {needsAnswer(of("ask").map((p) => ({ ...line(p), note: <>{ask(p.source.row, false)}<span className="small">{p.note || checkLine(p).note}</span></> })))}
        {group("New", "Untick any you don't want.", of("new").map(line))}
        {group("Already logged", "Left out unless you tick them.", of("logged").map((p) => ({ ...line(p), note: <span className="small">{p.note}</span> })))}
        {cantRead([...file.bad, ...of("bad").map((p) => ({ row: p.source.row, name: p.source.what || p.source.name, shown: `${points(p.source.points)} points`, error: p.note }))])}
      </>
    );
  }

  return (
    <>
      <button type="button" className="link" onClick={onCancel}>Back to import and export</button>
      <h1 style={{ margin: "6px 0 10px" }}>Check before you import</h1>
      <p className="wrap">{name} has {counted(file.kind, total)}. {file.kind === "checks" && `Importing ${total === 1 ? "it" : "them"} won't change your balances. `}<b>Nothing is saved yet.</b></p>
      {file.ignored.length > 0 && <p className="muted wrap" style={{ marginTop: 6 }}>{ignoredText(file.ignored)}</p>}
      {body}
      <div className="finish">
        {error && <p className="bad" role="alert">{error}</p>}
        <button type="button" className="btn" disabled={busy || count === 0} onClick={save}>{count === 0 ? "Nothing to import" : `Import ${counted(file.kind, count)}`}</button>
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
        <span className="small muted">You can undo the whole import later.</span>
      </div>
    </>
  );
}

function ignoredText(names: string[]): string {
  const quoted = names.slice(0, 5).map((name) => `\u201c${name}\u201d`);
  if (names.length === 1) return `The column ${quoted[0]} is ignored. It never leaves your device.`;
  const more = names.length - quoted.length;
  const last = more > 0 ? `${more} more` : quoted.pop();
  return `The columns ${quoted.join(", ")} and ${last} are ignored. They never leave your device.`;
}

function balanceLine({ source, program, input }: BalancePlan): Line {
  const old = program?.balance ?? null;
  const value = source.value ?? program?.value;
  const moved = old !== null && old !== source.points;
  return {
    row: source.row, name: program?.name ?? source.name, under: rowName(source.row),
    main: moved ? `${points(old)} \u2192 ${points(source.points)}` : `${points(source.points)} points`,
    sub: moved ? `${signedPoints(source.points - old)} points` : old === null && value ? `at ${cents(value)} a point` : "",
    note: program && input && <span className="small muted">{balanceNote(input, program)}</span>,
  };
}

function balanceNote(input: NewBalance, program: AnyProgram): string {
  if (program.balance === null) return "Adds this program to your balances.";
  const notes = [];
  if (input.value !== null && input.value !== program.value) notes.push(`Value changes to ${cents(input.value)}.`);
  if (input.expiresOn !== null && input.expiresOn !== program.expiresOn) notes.push(`Expiration changes to ${niceDay(input.expiresOn)}.`);
  return notes.join(" ");
}

function checkLine({ source, program, input }: CheckPlan): Line {
  const { main, other } = prices(source, program?.shortName ?? source.name);
  const result = input && comparison(source.status, evaluate(input).betterCents);
  return {
    row: source.row, name: source.what || source.name, under: `${STATUS_NAMES[source.status]} ${niceDay(source.day)}. ${rowName(source.row)}.`,
    main, sub: `or ${other}`,
    note: result && <span className={result.good ? "good" : "bad"}>{result.text}</span>,
  };
}
