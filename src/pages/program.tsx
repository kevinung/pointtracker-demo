import { ProgramSettings } from "@/components/program-settings";
import { niceDay } from "@/lib/dates";
import { cents, money, points, signedPoints } from "@/lib/format";
import type { LedgerEntry, Program } from "@/lib/types";
import { worthCents } from "@/lib/valuation";
import { Link } from "@/router";

function label(entry: LedgerEntry): string {
  if (entry.kind === "starting") return "Starting balance";
  if (entry.kind === "adjusted") return "Balance updated";
  return `${entry.kind === "undone" ? "Undone" : "Booked"}: ${entry.what}`;
}

export function ProgramPage({ program, ledger }: { program: Program; ledger: LedgerEntry[] }) {
  const balance = program.balance ?? 0;
  const rows = ledger
    .map((entry, i) => ({ entry, after: ledger.slice(0, i + 1).reduce((sum, e) => sum + e.points, 0) }))
    .reverse();
  return (
    <main className="in page">
      <Link className="link" href="/balances">Back to balances</Link>
      <h1 style={{ margin: "6px 0 12px" }}>{program.name}</h1>
      <p className="total">{points(balance)} points</p>
      <p className="muted">Worth {money(worthCents(balance, program.value))} to you at {cents(program.value)} a point.</p>
      <div className="detail">
        <section>
          <h2 style={{ marginBottom: 10 }}>Points history</h2>
          <ul className="list">
            {rows.map(({ entry, after }) => (
              <li className="led" key={entry.id}>
                <b>{label(entry)}</b>
                <span className="n">{signedPoints(entry.points)}</span>
                <span className="small muted">{niceDay(entry.day)}</span>
                <span className="small muted r">{points(after)} after</span>
              </li>
            ))}
          </ul>
        </section>
        <ProgramSettings program={{ ...program, balance }} />
      </div>
    </main>
  );
}
