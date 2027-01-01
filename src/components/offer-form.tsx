import { useEffect, useRef, useState, useTransition } from "react";
import type { OfferKind, Shop } from "@/lib/buying";
import { localDay } from "@/lib/dates";
import { points, readPoints } from "@/lib/format";
import { MAX_LEVELS, readLevels } from "@/lib/offer";
import { saveOffer } from "@/demo/actions";
import type { Offered } from "./buy-parts";
import { Field, NOT_SAVED, Optional } from "./field";

type Props = {
  choices: Offered[];
  /** For one program, starts from the offer that's showing. */
  from?: Shop;
  today: string;
  onSaved: (programId: string) => void;
  onCancel: () => void;
};

/** The offer someone sees when they're signed in to a program. */
export function OfferForm({ choices, from, today, onSaved, onCancel }: Props) {
  const [programId, setProgramId] = useState(choices[0]!.program.id);
  const [kind, setKind] = useState<OfferKind>(from?.deal ? from.kind : from?.levels.length ? "off" : "bonus");
  const [rows, setRows] = useState<[string, string][]>(from?.levels.length ? from.levels.map(([least, percent]) => [points(least), String(percent)]) : [["", ""]]);
  const [endsOn, setEndsOn] = useState(from?.deal?.endsOn ?? "");
  const [raised, setRaised] = useState(from?.deal?.raisedLimit ? points(from.deal.raisedLimit) : "");
  const [failed, setFailed] = useState("");
  const [busy, go] = useTransition();
  const form = useRef<HTMLElement>(null);

  useEffect(() => {
    if (from) form.current?.scrollIntoView({ block: "start" });
    form.current?.querySelector<HTMLElement>("input,select")?.focus({ preventScroll: true });
  }, [from]);

  const setRow = (i: number, part: 0 | 1) => (text: string) => {
    setRows(rows.map((row, j) => (i !== j ? row : part === 0 ? [text, row[1]] : [row[0], text])));
    setFailed("");
  };

  function save() {
    const read = readLevels(kind, rows);
    if ("error" in read) return setFailed(read.error);
    if (!endsOn || endsOn < today) return setFailed("Enter a last day that hasn't passed.");
    const limit = raised.trim() ? readPoints(raised) : null;
    if (raised.trim() && !limit) return setFailed("Enter the limit as a whole number, or leave it empty.");
    setFailed("");
    go(async () => {
      const done = await saveOffer({ programId, kind, levels: read.levels, endsOn, raisedLimit: limit }, localDay(new Date()))
        .catch(() => ({ ok: false as const, error: NOT_SAVED }));
      if (done.ok) onSaved(programId);
      else setFailed(done.error);
    });
  }

  const title = from ? `Your ${choices[0]!.program.shortName} offer` : "Add a deal";
  return (
    <section className="adj form2" ref={form} aria-label={title}>
      <h2>{title}</h2>
      <p className="small muted">Type what you see when you&apos;re signed in to the program. Only you see it.</p>
      {!from && (
        <div className="fld">
          <label htmlFor="offer-program">Program</label>
          <select className="box" id="offer-program" value={programId} onChange={(event) => setProgramId(event.target.value)}>
            {choices.map(({ program }) => <option key={program.id} value={program.id}>{program.name}</option>)}
          </select>
        </div>
      )}
      <div className="fld">
        <label htmlFor="offer-kind">Kind of deal</label>
        <select className="box" id="offer-kind" value={kind} onChange={(event) => { setKind(event.target.value as OfferKind); setFailed(""); }}>
          <option value="bonus">Bonus points</option>
          <option value="off">Discount</option>
        </select>
      </div>
      {rows.map(([least, percent], i) => (
        <div className="two low" key={i}>
          <Field id={`offer-from-${i}`} label={i ? "Then from" : "When you buy at least"} mode="numeric" placeholder="5,000" value={least} onChange={setRow(i, 0)} />
          <Field id={`offer-percent-${i}`} label={kind === "bonus" ? "Bonus, in percent" : "Discount, in percent"} mode="numeric" placeholder="50" value={percent} onChange={setRow(i, 1)} />
        </div>
      ))}
      {rows.length < MAX_LEVELS && <div><button type="button" className="link" onClick={() => setRows([...rows, ["", ""]])}>Add another level</button></div>}
      <div className="two low">
        <Field id="offer-end" label="Last day" type="date" value={endsOn} onChange={(text) => { setEndsOn(text); setFailed(""); }} />
        <Field id="offer-limit" label={<>Raised limit <Optional /></>} mode="numeric" placeholder="Same as usual" value={raised} onChange={(text) => { setRaised(text); setFailed(""); }} />
      </div>
      {failed && <p className="bad" role="alert">{failed}</p>}
      <div className="acts" style={{ margin: 0 }}>
        <button type="button" className="btn" disabled={busy} onClick={save}>{from ? "Save offer" : "Save deal"}</button>
        <button type="button" className="link" disabled={busy} onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}
