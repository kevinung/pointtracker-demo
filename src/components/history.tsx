import { useState } from "react";
import { niceDay } from "@/lib/dates";
import { cents, dollars, money, points } from "@/lib/format";
import type { SavedCheck } from "@/lib/types";

const FILTERS = [["all", "All"], ["booked", "Booked"], ["skipped", "Skipped"]] as const;

export function History({ checks }: { checks: SavedCheck[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  if (checks.length === 0) {
    return (
      <main className="in page">
        <h1>Past checks</h1>
        <p className="muted empty">Nothing here yet. When you mark a check as booked or skipped, it shows up here.</p>
      </main>
    );
  }
  const booked = checks.filter((c) => c.status === "booked");
  const ahead = booked.reduce((sum, c) => sum + c.betterCents, 0);
  const shown = checks.filter((c) => filter === "all" || c.status === filter);
  return (
    <main className="in page">
      <h1 style={{ marginBottom: 14 }}>Past checks</h1>
      {booked.length > 0 ? (
        <>
          <p className="total">{dollars(ahead)} {ahead >= 0 ? "ahead" : "behind"}</p>
          <p className="muted">Your {booked.length} booked {booked.length === 1 ? "redemption" : "redemptions"}, compared with paying cash.</p>
        </>
      ) : <p className="muted">You haven&apos;t booked anything yet.</p>}
      <div className="ex" style={{ marginTop: 22 }}>
        {FILTERS.map(([key, name]) => (
          <button type="button" className="chip" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{name}</button>
        ))}
      </div>
      {shown.length > 0 ? (
        <ul className="list">
          {shown.map((c) => (
            <li className="hrow" key={c.id}>
              <span className={`h1 st ${c.status === "booked" ? "st-b" : "st-s"}`}>{c.status === "booked" ? "Booked" : "Skipped"}</span>
              <span className="h2"><b>{c.what}</b><br /><span className="small muted">{niceDay(c.day)}</span></span>
              <span className="h3">{points(c.points)} {c.shortName}{c.dueCents > 0 && ` + ${money(c.dueCents)}`}<br /><span className="small muted">or {money(c.cashCents)} cash</span></span>
              <span className="h4 r">
                <span className={c.betterCents >= 0 ? "good" : "bad"}>{dollars(c.betterCents)} {c.betterCents >= 0 ? "better" : "worse"} than cash</span><br />
                <span className="small muted">{cents(c.netValue)} a point, valued at {cents(c.value)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No {filter} checks.</p>}
    </main>
  );
}
