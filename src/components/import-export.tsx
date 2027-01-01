import { Link, useRouter } from "@/router";
import { useEffect, useRef, useState, useTransition } from "react";
import { localDay, niceDay } from "@/lib/dates";
import { exportFile, type ExportName } from "@/demo/exports";
import { emptyCsv } from "@/lib/export";
import { points } from "@/lib/format";
import { counted, decode, type ImportFile, MAX_BYTES, readImport } from "@/lib/import";
import type { NewBalance, NewPastCheck, PastImport, AnyProgram, Undone } from "@/lib/types";
import { importBalances, importChecks, undoImport } from "@/demo/actions";
import { NOT_SAVED } from "./field";
import { ImportPreview } from "./import-preview";
import { useToday } from "./use-today";

const NOT_IMPORTED = "That didn't save, and nothing was imported. Try again.";

const EXPORTS = [
  ["balances", "Balances", "Each program, with its points, value and expiration date."],
  ["past-checks", "Past checks", "Every check you saved, and how it compared with cash."],
  ["points-history", "Points history", "Every change to your balances. For your records: it can't be imported."],
] as const;

type Note = { title: string; text: string; imported?: { id: string; kind: PastImport["kind"] } };
type Preview = { name: string; file: ImportFile; requestId: string };

export function ImportExport({ programs, logged, imports }: { programs: AnyProgram[]; logged: string[]; imports: PastImport[] }) {
  const router = useRouter();
  const today = useToday();
  const picker = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [problem, setProblem] = useState<{ title: string; text: string } | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [downloaded, setDownloaded] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  // The preview replaces the page, so start it from the top, for the eyes and for a screen reader.
  const place = preview?.requestId ?? note?.title ?? "";
  useEffect(() => {
    if (!place) return;
    window.scrollTo(0, 0);
    top.current?.focus({ preventScroll: true });
  }, [place]);

  async function open(file: File) {
    setNote(null); setProblem(null); setDownloaded(""); setError("");
    const stop = (text: string) => setProblem({ title: `${file.name} can't be imported.`, text });
    // Checked first, so a huge file is never read.
    if (file.size > MAX_BYTES) return stop("This file is bigger than 1 MB. Split it into smaller files.");
    const bytes = await file.arrayBuffer().catch(() => null);
    if (!bytes) return stop("It couldn't be opened. Try choosing it again.");
    const read = decode(new Uint8Array(bytes));
    const found = "error" in read ? read : readImport(read.text);
    if ("error" in found) return stop(found.error);
    setPreview({ name: file.name, file: found, requestId: crypto.randomUUID() });
  }

  function save(rows: { kind: "balances"; rows: NewBalance[] } | { kind: "checks"; rows: NewPastCheck[] }) {
    if (!preview) return;
    const about = { requestId: preview.requestId, fileName: preview.name, today: localDay(new Date()) };
    setError("");
    start(async () => {
      const done = await (rows.kind === "balances" ? importBalances({ ...about, rows: rows.rows }) : importChecks({ ...about, rows: rows.rows }))
        .catch(() => ({ ok: false as const, error: NOT_IMPORTED }));
      if (!done.ok) {
        setError(done.error);
        router.refresh(); // so choosing the file again compares it with the latest
        return;
      }
      setPreview(null);
      setNote({
        title: `${counted(rows.kind, rows.rows.length)} imported.`,
        text: rows.kind === "balances" ? "The changes are in the history of each program." : "Your balances didn't change.",
        imported: { id: done.data.id, kind: rows.kind },
      });
    });
  }

  function undo(id: string) {
    setProblem(null); setDownloaded("");
    start(async () => {
      const done = await undoImport(id, localDay(new Date())).catch(() => ({ ok: false as const, error: NOT_SAVED }));
      setNote(done.ok ? { title: `${done.data.fileName} undone.`, text: undoneText(done.data) } : { title: "Not undone.", text: done.error });
    });
  }

  const empty = (kind: "balances" | "checks") => download(kind === "balances" ? "pointtracker-balances-empty.csv" : "pointtracker-past-checks-empty.csv", emptyCsv(kind));
  function exportAs(file: ExportName) {
    const name = `pointtracker-${file}-${today}.csv`;
    download(name, exportFile(file));
    setDownloaded(name);
  }

  function download(name: string, text: string) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  if (preview) {
    return (
      <main className="in page">
        <div ref={top} tabIndex={-1} className="start" />
        <ImportPreview key={preview.requestId} name={preview.name} file={preview.file} programs={programs} logged={logged} busy={busy} error={error}
          onSave={save} onCancel={() => { setPreview(null); setError(""); }} />
      </main>
    );
  }
  return (
    <main className="in page">
      <div ref={top} tabIndex={-1} className="start" />
      <h1>Import and export</h1>
      <div role="status">
        {note && (
          <div className="banner">
            <p className="word">{note.title}</p>
            <p>{note.text}</p>
            {note.imported && (
              <div className="acts">
                {note.imported.kind === "balances" ? <Link className="btn main" href="/balances">See your balances</Link> : <Link className="btn main" href="/history">See your history</Link>}
                <button type="button" className="btn" disabled={busy} onClick={() => note.imported && undo(note.imported.id)}>Undo</button>
              </div>
            )}
          </div>
        )}
      </div>
      <div className="duo">
        <section className="block">
          <h2>Import a CSV file</h2>
          <p>Bring in balances or past checks from a spreadsheet. You&apos;ll see every row before anything is saved.</p>
          {problem && <div className="stop" role="alert"><b>{problem.title}</b><p>{problem.text}</p></div>}
          <div>
            <button type="button" className="btn" onClick={() => picker.current?.click()}>Choose a CSV file</button>
            <input ref={picker} type="file" accept=".csv,.tsv,.txt,text/csv" hidden aria-label="CSV file" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = ""; // so the same file can be chosen again
              if (file) void open(file);
            }} />
          </div>
          <p className="small muted">Up to 1,000 rows. Leave out membership numbers and passwords.</p>
          <details>
            <summary>What the file needs</summary>
            <div className="needs">
              <div>
                <h3>For balances</h3>
                <p>Columns named <b>Program</b> and <b>Points</b>.</p>
                <p className="small muted">Optional: Cents per point, Expires on.</p>
                <button type="button" className="link" onClick={() => empty("balances")}>Download an empty balances file</button>
              </div>
              <div>
                <h3>For past checks</h3>
                <p>Columns named <b>Date</b>, <b>Program</b>, <b>Booked or skipped</b>, <b>Cash price</b> and <b>Points</b>.</p>
                <p className="small muted">Under Booked or skipped, write Booked with points, Booked with cash or Not booked.</p>
                <p className="small muted">Optional: What, Cash due, Points you&apos;d have earned, Most you&apos;d pay, Cents per point.</p>
                <button type="button" className="link" onClick={() => empty("checks")}>Download an empty past checks file</button>
              </div>
              <p className="small muted">Write dates like 2026-11-14 or 11/14/2026, with the month first. An empty cell leaves what you already have alone.</p>
            </div>
          </details>
        </section>
        <section className="block">
          <h2>Export your data</h2>
          <p>Each file opens in Excel, Numbers or Google Sheets. It isn&apos;t locked, so keep it somewhere private.</p>
          <ul className="list">
            {EXPORTS.map(([file, name, text]) => (
              <li className="item" key={file}>
                <span><b>{name}</b><br /><span className="small muted">{text}</span></span>
                <button type="button" className="link" aria-label={`Download ${name.toLowerCase()}`} onClick={() => exportAs(file)}>Download</button>
              </li>
            ))}
          </ul>
          <p role="status"><b>{downloaded && `${downloaded} downloaded.`}</b></p>
        </section>
      </div>
      <section style={{ marginTop: 44 }}>
        <h2 style={{ marginBottom: 10 }}>Past imports</h2>
        {imports.length === 0 ? <p className="muted">Nothing imported yet.</p> : (
          <ul className="list">
            {imports.map((past) => (
              <li className="item" key={past.id}>
                <span className="wrap"><b>{past.fileName}</b><br /><span className="small muted">{niceDay(past.day)}. {counted(past.kind, past.rowCount)}.</span></span>
                {past.undoneOn ? <span className="small muted">Undone {niceDay(past.undoneOn)}</span>
                  : <button type="button" className="link" aria-label={`Undo ${past.fileName}`} disabled={busy} onClick={() => undo(past.id)}>Undo</button>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function undoneText({ kept }: Undone): string {
  if (kept.length === 0) return "Everything is back to how it was before this import.";
  return kept.map((p) => `${p.name} stays at ${points(p.balance)}, because you changed it after this import.`).join(" ");
}
