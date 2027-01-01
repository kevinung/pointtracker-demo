import { Link } from "@/router";
import { ProgramSettings } from "@/components/program-settings";
import { niceDay } from "@/lib/dates";
import { cents, money, points, signedPoints } from "@/lib/format";
import { listingOf } from "@/lib/price-list";
import { entryLabel } from "@/lib/ledger";
import { worthCents } from "@/lib/valuation";
import { NotFound } from "@/pages/not-found";
import { getProgram, listDestinations, listLedger } from "@/demo/store";

export function ProgramPage({ id }: { id: string }) {
  const program = getProgram(id);
  if (!program || program.balance === null) return <NotFound />;
  const ledger = listLedger(id);
  const rows = ledger
    .map((entry, i) => ({ entry, after: ledger.slice(0, i + 1).reduce((sum, e) => sum + e.points, 0) }))
    .reverse();
  return (
    <main className="in page">
      <Link className="link" href="/balances">Back to balances</Link>
      <h1 style={{ margin: "6px 0 12px" }}>{program.name}</h1>
      <p className="total">{points(program.balance)} points</p>
      <p className="muted">Worth {money(worthCents(program.balance, program.value))} to you at {cents(program.value)} a point.</p>
      {listDestinations().includes(id) && <p><Link className="link" href={`/convert?to=${program.id}`}>See what you&apos;d have with your bank points</Link></p>}
      {listingOf(id) && <p><Link className="link" href={`/buy/${id}`}>See what {program.shortName} points cost to buy</Link></p>}
      <div className="detail">
        <section>
          <h2 style={{ marginBottom: 10 }}>Points history</h2>
          <ul className="list">
            {rows.map(({ entry, after }) => (
              <li className="led" key={entry.id}>
                <b>{entryLabel(entry)}</b>
                <span className="n">{signedPoints(entry.points)}</span>
                <span className="small muted">{niceDay(entry.day)}{entry.kind === "bought" && entry.bonus ? `. ${points(entry.points - entry.bonus)} plus ${points(entry.bonus)} bonus` : ""}</span>
                <span className="small muted r">{points(after)} after</span>
              </li>
            ))}
          </ul>
        </section>
        <ProgramSettings program={{ ...program, balance: program.balance }} />
      </div>
    </main>
  );
}
