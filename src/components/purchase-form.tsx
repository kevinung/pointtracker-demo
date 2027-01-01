import { useEffect, useRef, useState, useTransition } from "react";
import { perPoint, type Price } from "@/lib/buying";
import { localDay } from "@/lib/dates";
import { cents, plainValue, points, readMoney, readPoints } from "@/lib/format";
import type { Program } from "@/lib/types";
import { savePurchase, undoPurchase } from "@/demo/actions";
import { BAD_PAST_DATE, Field, NOT_SAVED } from "./field";

export type Bought = { id: string; program: Program; got: number; paidCents: number; inBalance: boolean };

type Props = {
  /** One program, or several to choose from. */
  choices: Program[];
  start?: string;
  /** Fills in what the app suggested buying. */
  suggested?: Price | null;
  onSaved: (bought: Bought) => void;
  onCancel: () => void;
};

/** The one form for recording a purchase, used on three screens. */
export function PurchaseForm({ choices, start, suggested, onSaved, onCancel }: Props) {
  const [programId, setProgramId] = useState(start ?? choices[0]!.id);
  const [bought, setBought] = useState(suggested ? points(suggested.bought) : "");
  const [bonus, setBonus] = useState(suggested?.bonus ? points(suggested.bonus) : "");
  const [paid, setPaid] = useState(suggested ? plainValue(suggested.paidCents) : "");
  const [day, setDay] = useState(() => localDay(new Date()));
  const [inBalance, setInBalance] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, go] = useTransition();
  const form = useRef<HTMLElement>(null);

  useEffect(() => {
    form.current?.scrollIntoView({ block: "center" });
    form.current?.querySelector<HTMLElement>("input,select")?.focus({ preventScroll: true });
  }, []);

  const change = (set: (text: string) => void) => (text: string) => {
    set(text);
    setFailed("");
    setRequestId(null);
  };
  const number = readPoints(bought);
  const extra = bonus.trim() ? readPoints(bonus) : 0;
  const cost = readMoney(paid);

  function save() {
    const today = localDay(new Date());
    if (!number) return setFailed("Enter the points you bought, as a whole number.");
    if (extra === null) return setFailed("Enter the bonus as a whole number, or leave it empty.");
    if (!cost) return setFailed("Enter what you paid, like 400 or 400.00.");
    if (!day || day > today) return setFailed(BAD_PAST_DATE);
    // Kept for a retry, so a save that did arrive isn't saved twice.
    const id = requestId ?? crypto.randomUUID();
    setRequestId(id);
    go(async () => {
      const done = await savePurchase({ requestId: id, programId, bought: number, bonus: extra, paidCents: cost, day, inBalance, today })
        .catch(() => ({ ok: false as const, error: NOT_SAVED }));
      if (done.ok) onSaved({ id: done.data.id, program: choices.find((p) => p.id === programId)!, got: number + extra, paidCents: cost, inBalance });
      else setFailed(done.error);
    });
  }

  return (
    <section className="adj form2" ref={form} aria-label="Record a purchase">
      <h2>Record a purchase</h2>
      <p className="small muted">Add it after you&apos;ve paid on the program&apos;s site. Never enter a card number.</p>
      {choices.length > 1 && (
        <div className="fld">
          <label htmlFor="buy-program">Program</label>
          <select className="box" id="buy-program" value={programId} onChange={(event) => change(setProgramId)(event.target.value)}>
            {choices.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      )}
      <div className="two">
        <Field id="buy-points" label="Points bought" mode="numeric" placeholder="0" value={bought} onChange={change(setBought)} hint="Before any bonus." />
        <Field id="buy-bonus" label="Bonus points" mode="numeric" placeholder="0" value={bonus} onChange={change(setBonus)} hint="Leave empty if none." />
      </div>
      <div className="two">
        <Field id="buy-paid" label="Total paid" mode="decimal" placeholder="$0.00" value={paid} onChange={change(setPaid)} hint="With taxes and fees." />
        <Field id="buy-day" label="Date" type="date" value={day} onChange={change(setDay)} />
      </div>
      <label className="tick">
        <input type="checkbox" checked={inBalance} onChange={(event) => { setInBalance(event.target.checked); setRequestId(null); }} />
        <span>These points are already in my balance<br /><span className="small muted">Counts toward your limits, but doesn&apos;t change your balance.</span></span>
      </label>
      {number && extra !== null && cost ? <p>{points(number + extra)} points at <b>{cents(perPoint(cost, number + extra))}</b> each.</p> : null}
      {failed && <p className="bad" role="alert">{failed}</p>}
      <div className="acts" style={{ margin: 0 }}>
        <button type="button" className="btn" disabled={busy} onClick={save}>Save purchase</button>
        <button type="button" className="link" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}

/** What the last save or undo did, with a way to undo it. */
export function usePurchaseNote(onUndone?: (id: string) => void) {
  const [note, setNote] = useState<{ text: string; undo?: { id: string; shortName: string } } | null>(null);
  const [busy, go] = useTransition();
  const undo = (id: string, shortName: string) => go(async () => {
    const done = await undoPurchase(id, localDay(new Date())).catch(() => ({ ok: false as const, error: NOT_SAVED }));
    if (!done.ok) return setNote({ text: done.error });
    setNote({ text: done.data.points > 0 ? `Undone. ${points(done.data.points)} points came off your ${shortName} balance.` : "Undone." });
    onUndone?.(id);
  });
  const saved = ({ id, program, got, inBalance }: Bought) => setNote({
    text: inBalance ? `Saved. It counts toward your ${program.shortName} limits.` : `${points(got)} points added to your ${program.shortName} balance.`,
    undo: { id, shortName: program.shortName },
  });
  const view = (
    <p role="status" className={note ? "ok" : undefined}>
      {note && <b>{note.text}</b>}
      {note?.undo && <button type="button" className="link" disabled={busy} onClick={() => undo(note.undo!.id, note.undo!.shortName)}>Undo</button>}
    </p>
  );
  return { view, saved, undo, busy, say: (text: string) => setNote({ text }), clear: () => setNote(null) };
}
