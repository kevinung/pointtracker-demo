import { Link } from "@/router";
import { BonusNotice } from "@/components/bonus-notice";
import { Expires } from "@/components/expires";
import { expirationOf } from "@/lib/expiration";
import { cents, money, points } from "@/lib/format";
import { KIND_NAMES } from "@/lib/types";
import { worthCents } from "@/lib/valuation";
import { getTransfers, listPrograms } from "@/demo/store";

export function BalancesPage({ today }: { today: string }) {
  const held = listPrograms()
    .flatMap((p) => (p.balance === null ? [] : [{ ...p, balance: p.balance, worth: worthCents(p.balance, p.value) }]))
    .sort((a, b) => b.worth - a.worth);
  const total = held.reduce((sum, p) => sum + p.worth, 0);
  return (
    <main className="in page">
      <BonusNotice data={getTransfers(today)} />
      <div className="head">
        <div>
          <h1 style={{ marginBottom: 14 }}>Your points</h1>
          {held.length > 0 ? (
            <>
              <p className="total">{money(total)}</p>
              <p className="muted">
                What they&apos;re worth to you across {held.length} {held.length === 1 ? "program" : "programs"}. An estimate, not cash.
              </p>
            </>
          ) : (
            <p className="muted empty">Add your first program to see what your points are worth.</p>
          )}
        </div>
        <div className="acts" style={{ margin: 0, gap: "10px 20px" }}>
          <Link className="link" href="/balances/import">Import or export</Link>
          <Link className="btn" href="/balances/add">Add a program</Link>
        </div>
      </div>
      {held.length > 0 && (
        <div className="list">
          {held.map((p) => (
            <Link className="row" key={p.id} href={`/balances/${p.id}`}>
              <span className="c1"><b>{p.name}</b><span className="small muted">{KIND_NAMES[p.kind]}</span></span>
              <span className="c2">{points(p.balance)} points</span>
              <Expires expiration={expirationOf(p)} />
              <span className="c4 r"><b>{money(p.worth)}</b><span className="small muted">at {cents(p.value)}</span></span>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
