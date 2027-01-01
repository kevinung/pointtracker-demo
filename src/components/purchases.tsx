import { useState } from "react";
import { perPoint } from "@/lib/buying";
import { niceDay } from "@/lib/dates";
import { cents, money, points } from "@/lib/format";
import type { Buying } from "@/lib/types";
import { BuyViews, offered } from "./buy-parts";
import { PurchaseForm, usePurchaseNote } from "./purchase-form";
import { useToday } from "./use-today";

export function Purchases({ data, serverToday }: { data: Buying; serverToday: string }) {
  const today = useToday() ?? serverToday;
  const [open, setOpen] = useState(false);
  const note = usePurchaseNote();
  const year = today.slice(0, 4);
  const thisYear = data.purchases.filter((p) => p.day.startsWith(year));
  const spent = thisYear.reduce((sum, p) => sum + p.paidCents, 0);
  const got = thisYear.reduce((sum, p) => sum + p.bought + p.bonus, 0);
  const choices = offered(data, today).map((o) => o.program);
  return (
    <main className="in page">
      <BuyViews data={data} today={today} now="purchases" />
      <div className="head">
        <div>
          <h1 style={{ marginBottom: 14 }}>Your purchases</h1>
          <p className="total">{money(spent)}</p>
          <p className="muted">{thisYear.length > 0 ? `Spent on ${points(got)} points in ${year}.` : `You haven't recorded any purchases in ${year}.`}</p>
        </div>
        {!open && <button type="button" className="btn" onClick={() => { note.clear(); setOpen(true); }}>Record a purchase</button>}
      </div>
      {open && (
        <div style={{ maxWidth: 520, marginBottom: 28 }}>
          <PurchaseForm choices={choices} onCancel={() => setOpen(false)} onSaved={(bought) => { setOpen(false); note.saved(bought); }} />
        </div>
      )}
      <div style={{ marginBottom: 14 }}>{note.view}</div>
      {data.purchases.length > 0 && (
        <ul className="list">
          {data.purchases.map((p) => {
            const shortName = data.programs.find((x) => x.id === p.programId)?.shortName ?? p.programId;
            return (
              <li className="hrow" key={p.id}>
                <span className="h1 small muted">{niceDay(p.day)}</span>
                <span className="h2">
                  <b>{points(p.bought + p.bonus)} {shortName} points</b><br />
                  <span className="small muted">
                    {p.bonus > 0 ? `${points(p.bought)} bought, plus ${points(p.bonus)} bonus` : "No bonus"}{p.inBalance && ". Already in your balance"}
                  </span>
                </span>
                <span className="h3"><b>{money(p.paidCents)}</b><br /><span className="small muted">{cents(perPoint(p.paidCents, p.bought + p.bonus))} a point</span></span>
                <span className="h4 r">
                  <button type="button" className="link" disabled={note.busy} aria-label={`Undo the ${niceDay(p.day)} purchase`} onClick={() => note.undo(p.id, shortName)}>Undo</button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="small muted" style={{ marginTop: 16, maxWidth: "68ch" }}>
        Add purchases you made before using PointTracker too, so the amount you can still buy is right.
      </p>
    </main>
  );
}
