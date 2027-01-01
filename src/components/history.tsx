import { Link } from "@/router";
import { useState } from "react";
import { niceDay } from "@/lib/dates";
import { cents, dollars } from "@/lib/format";
import { comparison, prices } from "@/lib/outcome";
import { CHECK_STATUSES, STATUS_NAMES, type CheckStatus, type SavedCheck } from "@/lib/types";

const FILTERS = [["all", "All"], ...CHECK_STATUSES.map((status) => [status, STATUS_NAMES[status]] as const)] as const;
const TAGS: Record<CheckStatus, { name: string; look: string; none: string }> = {
  booked: { name: "Points", look: "st-b", none: "No checks booked with points." },
  cash: { name: "Cash", look: "st-c", none: "No checks booked with cash." },
  skipped: { name: "Not booked", look: "st-s", none: "No checks marked as not booked." },
};

export function History({ checks }: { checks: SavedCheck[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all");
  if (checks.length === 0) {
    return (
      <main className="in page">
        <h1>Past checks</h1>
        <p className="muted empty">Nothing here yet. When you say how you booked something, or that you didn&apos;t, it shows up here.</p>
        <Link className="link" href="/balances/import">Import or export</Link>
      </main>
    );
  }
  const booked = checks.filter((c) => c.status === "booked");
  const ahead = booked.reduce((sum, c) => sum + c.betterCents, 0);
  const shown = checks.filter((c) => filter === "all" || c.status === filter);
  return (
    <main className="in page">
      <div className="head">
        <div>
          <h1 style={{ marginBottom: 14 }}>Past checks</h1>
          {booked.length > 0 ? (
            <>
              <p className="total">{dollars(ahead)} {ahead >= 0 ? "ahead" : "behind"}</p>
              <p className="muted">Your {booked.length} {booked.length === 1 ? "booking" : "bookings"} with points, compared with paying cash.</p>
            </>
          ) : <p className="muted">You haven&apos;t booked anything with points yet.</p>}
        </div>
        <Link className="link" href="/balances/import">Import or export</Link>
      </div>
      <div className="ex" style={{ marginTop: 0 }}>
        {FILTERS.map(([key, name]) => (
          <button type="button" className="chip" key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{name}</button>
        ))}
      </div>
      {shown.length > 0 ? (
        <ul className="list">
          {shown.map((c) => <Row key={c.id} check={c} />)}
        </ul>
      ) : filter !== "all" && <p className="muted">{TAGS[filter].none}</p>}
    </main>
  );
}

function Row({ check: c }: { check: SavedCheck }) {
  const { main, other } = prices(c, c.shortName);
  const { good, text } = comparison(c.status, c.betterCents);
  return (
    <li className="hrow">
      <span className={`h1 st ${TAGS[c.status].look}`}>{TAGS[c.status].name}</span>
      <span className="h2"><b>{c.what}</b><br /><span className="small muted">{niceDay(c.day)}</span></span>
      <span className="h3">{main}<br /><span className="small muted">or {other}</span></span>
      <span className="h4 r">
        <span className={good ? "good" : "bad"}>{text}</span><br />
        <span className="small muted">{cents(c.netValue)} a point, valued at {cents(c.value)}</span>
      </span>
    </li>
  );
}
