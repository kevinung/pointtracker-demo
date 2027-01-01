import { Link, replaceAddress } from "@/router";
import { useState, useTransition } from "react";
import { CARDS } from "@/lib/cards";
import { AMEX_FEE, become, type Card, type Conversion, type Rate, stuck } from "@/lib/conversion";
import { niceDay } from "@/lib/dates";
import { cents, money, points } from "@/lib/format";
import type { AnyProgram, Transfers } from "@/lib/types";
import { worthCents } from "@/lib/valuation";
import { setCard } from "@/demo/actions";
import { AboutRates, endsIn, Gain, list, moveAll, shortDay, Views } from "./convert-parts";
import { NOT_SAVED } from "./field";
import { useToday } from "./use-today";

const GROUPS = [["airline", "Airlines"], ["hotel", "Hotels"], ["other", "Other"]] as const;
const held = (p: AnyProgram) => p.balance !== null && p.balance > 0;
const worth = (p: AnyProgram) => (p.balance !== null && p.value !== null ? worthCents(p.balance, p.value) : 0);

/** Starts on the program asked for, or the one the user has the most in. */
function first(programs: AnyProgram[], asked: string | null): AnyProgram {
  const most = programs.filter(held).sort((a, b) => worth(b) - worth(a))[0];
  return programs.find((p) => p.id === asked) ?? most ?? programs.find((p) => p.id === "hyatt") ?? programs[0]!;
}

export function ByProgram({ data, start, serverToday }: { data: Transfers; start: string | null; serverToday: string }) {
  const today = useToday() ?? serverToday;
  const isBank = new Set(data.routes.map((r) => r.from));
  const targets = new Set(data.routes.map((r) => r.to));
  const choices = data.programs.filter((p) => targets.has(p.id)).sort((a, b) => a.name.localeCompare(b.name, "en"));
  const [id, setId] = useState(() => first(choices, start).id);
  const program = choices.find((p) => p.id === id) ?? choices[0]!;
  const name = program.shortName;
  const have = program.balance ?? 0;

  const banks = data.programs.filter((p) => isBank.has(p.id));
  const reaches = new Set(data.routes.filter((r) => r.to === program.id).map((r) => r.from));
  const mine = banks.filter(held);
  const rows = mine
    .flatMap((bank) => {
      const move = moveAll(data, bank.id, program.id, today);
      return move ? [{ bank, move }] : [];
    })
    .sort((a, b) => b.move.got - a.move.got);
  const added = rows.reduce((sum, r) => sum + r.move.got, 0);
  const total = have + added;
  const widest = Math.max(have, ...rows.map((r) => r.move.got), 1);
  const cant = mine.filter((b) => !reaches.has(b.id)).map((b) => b.shortName);
  const blocked = mine.some((b) => reaches.has(b.id) && stuck(b.id, data.cards[b.id] ?? ""));
  const others = banks.filter((b) => reaches.has(b.id) && b.balance === null).map((b) => b.shortName);
  const asks = mine.filter((b) => reaches.has(b.id) && CARDS[b.id]);

  let sub = "";
  if (added > 0) sub = have > 0 ? `${points(have)} you have now, plus ${points(added)} from your bank points.` : `All of it from your bank points.${program.balance === null ? ` You haven't added a ${name} balance.` : ""}`;
  else if (mine.length === 0) sub = "You haven't added any bank points yet.";
  else if (rows.length === 0) sub = blocked || others.length === 0 ? `Your bank points don't convert to ${name}.` : `None of your bank points convert to ${name}.`;

  function choose(next: string) {
    setId(next);
    // Keeps the choice when the page is reloaded or shared with another tab.
    replaceAddress(`/convert?to=${next}`);
  }

  return (
    <main className="in page">
      <Views data={data} today={today} now="program" />
      <h1 style={{ marginBottom: 22 }}>What do you have in this program?</h1>
      <div className="cv">
        <div className="left">
          <div className="fld">
            <label htmlFor="to">Program</label>
            <select className="box" id="to" value={program.id} onChange={(event) => choose(event.target.value)}>
              {GROUPS.map(([kind, label]) => (
                <optgroup key={kind} label={label}>
                  {choices.filter((p) => p.kind === kind).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          {asks.map((b) => <CardChoice key={b.id} bank={b} card={data.cards[b.id] ?? ""} />)}
        </div>
        <div>
          <section className="verdict v-none" aria-label="The answer">
            <div aria-live="polite">
              <p className="word">{added > 0 ? "If you converted everything" : "What you have now"}</p>
              <p className="big">{points(total)} {name} points</p>
              <p className="sub">{[sub, total > 0 && program.value !== null && `Worth ${money(worthCents(total, program.value))} to you as ${name} points.`].filter(Boolean).join(" ")}</p>
            </div>
          </section>
          <section style={{ marginTop: 28 }}>
            <h2>{rows.length > 0 ? "Where they'd come from" : "In this program"}</h2>
            {rows.length > 0 && <p className="muted">Converting usually can&apos;t be undone. Wait until you have a booking in mind.</p>}
            <ul>
              {have > 0 && (
                <li className="src">
                  <b>{program.name}</b><b>{points(have)}</b>
                  <Bar width={have / widest} own />
                  <span className="note">Already there.</span>
                </li>
              )}
              {rows.map(({ bank, move }) => <Source key={`${bank.id} ${program.id}`} bank={bank} program={program} move={move} width={move.got / widest} today={today} data={data} />)}
            </ul>
            {(blocked || cant.length > 0) && (
              <p className="muted" style={{ marginTop: 16 }}>
                {[blocked && "Chase points from those cards can't convert on their own.", cant.length > 0 && `Can't convert to ${name}: ${list(cant)}.`].filter(Boolean).join(" ")}
              </p>
            )}
            {others.length > 0 && (
              <p className="muted" style={{ marginTop: 8 }}>
                {list(others)} {mine.length > 0 && "also "}{others.length > 1 ? "convert" : "converts"} to {name}. <Link href="/balances/add">Add a balance</Link> to count {others.length > 1 ? "them" : "it"}.
              </p>
            )}
            <AboutRates data={data} />
          </section>
        </div>
      </div>
    </main>
  );
}

function CardChoice({ bank, card }: { bank: AnyProgram; card: Card }) {
  const [busy, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const id = `card-${bank.id}`;
  function choose(next: string) {
    setFailed(false);
    start(async () => {
      const done = await setCard(bank.id, next as Card).catch(() => ({ ok: false }));
      if (!done.ok) setFailed(true);
    });
  }
  return (
    <div className="fld">
      <label htmlFor={id}>Your {bank.shortName} card</label>
      <select className="box" id={id} value={card} disabled={busy} aria-describedby={`${id}-hint`} onChange={(event) => choose(event.target.value)}>
        {CARDS[bank.id]!.map(([kind, name]) => <option key={kind} value={kind}>{name}</option>)}
      </select>
      <span className="hint" id={`${id}-hint`}>Have more than one? Choose the one highest on this list. Never enter a card number.</span>
      {failed && <span className="err" role="alert">{NOT_SAVED}</span>}
    </div>
  );
}

const Bar = ({ width, own = false }: { width: number; own?: boolean }) => (
  <span className="track"><span className={`bar ${own ? "pick" : ""}`} style={{ width: `${Math.round(width * 100)}%` }} /></span>
);

/** "× 750 ÷ 1,000", or "× 2 ÷ 3" when that isn't a whole number. */
const sum = (rate: Rate) => ((1000 * rate.out) % rate.in === 0 ? `× ${points((1000 * rate.out) / rate.in)} ÷ 1,000` : `× ${rate.out} ÷ ${rate.in}`);

function Source({ bank, program, move, width, today, data }: { bank: AnyProgram; program: AnyProgram; move: Conversion; width: number; today: string; data: Transfers }) {
  const from = bank.shortName;
  const to = program.shortName;
  const { bonus, next, before } = move;
  const stays = `${points(move.kept)} ${from} points stay behind, because points usually move in whole thousands.`;
  if (move.sent === 0) {
    return (
      <li className="src">
        <b>{bank.name}</b><b>0</b><Bar width={0} /><span className="note">{stays}</span>
      </li>
    );
  }
  return (
    <li className="src">
      <b>{bank.name}</b><b>{points(move.got)}</b>
      <Bar width={width} />
      <span className="note">{points(move.sent)} {from} points. Every 1,000 become {points(become(1000, move.rate, bonus?.percent))}.</span>
      {bonus && <span className="note"><span className="pill">{bonus.percent}% bonus</span> Ends {shortDay(bonus.endsOn)}, {endsIn(bonus, today)}.</span>}
      {next && <span className="note bad">From {niceDay(next.on)}, every 1,000 become {points(become(1000, next))}.</span>}
      {move.better && <span className="note bad">This is the lower rate. Some {from} cards get {points(become(1000, move.better, bonus?.percent))}. Choose your card to be sure.</span>}
      {move.feeCents > 0 && <span className="note">Amex charges a {money(move.feeCents)} fee, counted below.</span>}
      {move.gainCents === null ? <span className="note">We don&apos;t have a value for {to} points, so we can&apos;t compare.</span>
        : <Gain className="note" cents={move.gainCents} from={from} to={to} />}
      <details>
        <summary>How this is worked out</summary>
        <p>{points(move.sent)} {from} points {sum(move.rate)}{bonus && `, plus ${bonus.percent}%`} = {points(move.got)} {to} points.</p>
        {move.kept > 0 && <p>{stays}</p>}
        {before && <p>This rate changed on {niceDay(before.on)}. Before that, every 1,000 became {points(become(1000, before))}.</p>}
        {move.feeCents > 0 && <p>Amex&apos;s fee is 0.06¢ a point, up to $99. Source: <a href={AMEX_FEE.source}>The Points Guy</a>, {niceDay(AMEX_FEE.readOn)}.</p>}
        {move.gainCents !== null && <p>{from} points are worth {cents(bank.value!)} each to you, and {to} points {cents(program.value!)}.</p>}
        <p>Rate checked {niceDay(data.ratesCheckedOn)}.{bonus && <> Bonus checked {niceDay(data.bonusesCheckedOn)}. <a href={bonus.sourceUrl}>See the source</a></>}</p>
      </details>
    </li>
  );
}
