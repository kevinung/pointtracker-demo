import { Link } from "@/router";
import { useState, useTransition } from "react";
import { most, opensOn, quote, shopFor } from "@/lib/buying";
import { localDay, niceDay } from "@/lib/dates";
import { cents, dollars, money, points, readMoney, readPoints } from "@/lib/format";
import { listingOf, PRICE_LIST } from "@/lib/price-list";
import type { Buying, CheckStatus } from "@/lib/types";
import { evaluate, EVEN_PERCENT, type Result } from "@/lib/valuation";
import { saveCheck, undoCheck } from "@/demo/actions";
import { BLANK, EXAMPLES, type Form } from "@/demo/examples";
import { AdjustValue } from "./adjust-value";
import { BAD_MONEY, BAD_POINTS, Field, NOT_SAVED, Optional } from "./field";
import { type Bought, PurchaseForm, usePurchaseNote } from "./purchase-form";
import { useToday } from "./use-today";

type Saved = { id: string; status: CheckStatus; balance: number | null };

function read(form: Form) {
  const errors: Partial<Record<keyof Form, string>> = {};
  function field(key: keyof Form, reader: (text: string) => number | null, message: string, least = 0) {
    if (!form[key].trim()) return null;
    const value = reader(form[key]);
    if (value === null || value < least) {
      errors[key] = message;
      return null;
    }
    return value;
  }
  const cash = field("cash", readMoney, BAD_MONEY, 1);
  const cost = field("points", readPoints, BAD_POINTS, 1);
  const due = field("due", readMoney, BAD_MONEY) ?? 0;
  const missed = field("missed", readPoints, BAD_POINTS) ?? 0;
  const cap = field("cap", readMoney, BAD_MONEY, 1);
  const ready = Object.keys(errors).length === 0 && cash !== null && cost !== null;
  return { errors, check: ready ? { cashCents: cash, points: cost, dueCents: due, missedPoints: missed, maxCashCents: cap } : null };
}

const LOOK = { better: "v-good", worse: "v-bad", none: "v-bad", even: "v-even" };
const WORD = { better: "Worth it", worse: "Not worth it", none: "Not worth it", even: "About even" };

function headline(result: Result, capped: boolean): string {
  if (result.verdict === "none") return "Pay cash";
  if (Math.abs(result.betterCents) < 50) return "Same as paying cash";
  const than = capped ? `paying ${dollars(result.priceCents)}` : "paying cash";
  return `${dollars(result.betterCents)} ${result.betterCents > 0 ? "better" : "worse"} than ${than}`;
}

type Props = { data: Buying; destinations: string[]; start: string | null; serverToday: string };

export function WorthIt({ data, destinations, start: first, serverToday }: Props) {
  const { programs } = data;
  const today = useToday() ?? serverToday;
  // Opens on the first example, unless a link asks for a program.
  const [example, setExample] = useState<string | null>(first ? null : EXAMPLES[0].label);
  const [form, setForm] = useState<Form>(first ? BLANK : EXAMPLES[0].form);
  const [programId, setProgramId] = useState(() => (programs.find((p) => p.id === (first ?? EXAMPLES[0].programId)) ?? programs.find((p) => p.balance !== null) ?? programs[0]!).id);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, start] = useTransition();
  const [recording, setRecording] = useState(false);
  // Points bought for this booking. They count at the price paid for them.
  const [bought, setBought] = useState<Bought | null>(null);
  const note = usePurchaseNote((id) => setBought((now) => (now?.id === id ? null : now)));

  const program = programs.find((p) => p.id === programId) ?? programs[0]!;
  const { errors, check } = read(form);
  const using = check && evaluate({
    ...check, value: program.value, bought: bought && { points: Math.min(check.points, bought.got), cents: bought.paidCents },
  });
  // After saving, the answer stays as it was when it was saved.
  const balance = saved ? saved.balance : program.balance;
  const short = check && balance !== null && balance < check.points ? check.points - balance : 0;

  const listing = listingOf(program.id);
  const shop = listing && shopFor(program.id, listing, data, today);
  // Without a balance, the user may still have the points, so buying them all is shown but isn't the answer.
  const missing = check && balance === null ? check.points : short;
  const offer = shop && missing > 0 && !(bought && !short) ? quote(shop, missing) : null;
  const plan = check && offer ? { points: missing, cents: offer.paidCents } : null;
  const buying = check && plan && evaluate({ ...check, value: program.value, bought: plan });
  const answerIsBuying = short > 0 && buying !== null;
  const result = answerIsBuying ? buying : using;
  const notSold = PRICE_LIST[program.id];

  /** Any change makes this a new check. */
  function fresh() {
    setSaved(null);
    setRequestId(null);
    setFailed("");
  }
  const set = (key: keyof Form) => (value: string) => {
    setForm({ ...form, [key]: value });
    setExample(null);
    fresh();
  };
  function choose(id: string) {
    setProgramId(id);
    setExample(null);
    setBought(null);
    setRecording(false);
    note.clear();
    fresh();
  }

  function save(status: CheckStatus) {
    if (!check || saved) return;
    // Kept for a retry, so a save that did arrive isn't saved twice.
    const id = requestId ?? crypto.randomUUID();
    setRequestId(id);
    setFailed("");
    start(async () => {
      const done = await saveCheck({
        ...check, requestId: id, programId: program.id, status, what: form.what, value: program.value,
        purchaseId: status === "booked" && bought ? bought.id : null, plan: status !== "booked" && answerIsBuying ? plan : null, today: localDay(new Date()),
      })
        .catch(() => ({ ok: false as const, error: NOT_SAVED }));
      if (done.ok) {
        note.clear();
        setRecording(false);
        setSaved({ id: done.data.id, status, balance: program.balance });
      }
      else setFailed(done.error);
    });
  }

  function undo() {
    if (!saved) return;
    start(async () => {
      const done = await undoCheck(saved.id, localDay(new Date())).catch(() => ({ ok: false as const, error: NOT_SAVED }));
      if (done.ok) fresh();
      else setFailed(done.error);
    });
  }

  const room = shop && most(shop);
  const opens = shop && opensOn(shop);
  // The math for the answer: points at their usual value, and points bought at their price.
  const paid = answerIsBuying ? plan : bought && check && { points: Math.min(check.points, bought.got), cents: bought.paidCents };
  const buys = answerIsBuying ? offer!.got : (bought?.got ?? 0);
  const { shortName } = program;
  const widest = using ? Math.max(using.cashCostCents, using.pointsCostCents, buying?.pointsCostCents ?? 0, 1) : 1;
  const width = (n: number) => `${Math.max(1, Math.round((Math.max(0, n) * 100) / widest))}%`;
  const savedText = saved?.status === "skipped" ? "Saved as not booked. Your balances haven't changed."
    : saved?.status === "cash" ? "Saved as booked with cash. Your balances haven't changed."
    : saved?.balance === null ? "Saved as booked with points." : "Saved as booked with points, and your balances are updated.";

  return (
    <main className="in page">
      <h1>Is it worth it?</h1>
      <div className="ex">
        <span className="small muted" style={{ flex: "none" }}>Try an example:</span>
        {EXAMPLES.map((x) => (
          <button type="button" className="chip" key={x.label} aria-pressed={example === x.label}
            onClick={() => { choose(x.programId); setForm(x.form); setExample(x.label); }}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="check">
        <section className={`verdict ${result ? LOOK[result.verdict] : "v-none"}`} aria-label="The answer">
          <div aria-live="polite">
            {result && check ? (
              <>
                <p className="word">{WORD[result.verdict]}</p>
                <p className="big">{headline(result, result.priceCents < check.cashCents)}</p>
                <p className="sub">
                  {result.verdict === "none"
                    ? `The ${money(check.dueCents)} still due with points is as much as the cash price or more, so your points would get you nothing.`
                    : answerIsBuying && offer ? `You're ${points(short)} points short. Buying them costs ${money(offer.paidCents)}, or ${cents(offer.each)} a point.`
                    : bought ? `This counts ${points(Math.min(check.points, bought.got))} points at the ${money(bought.paidCents)} you paid for them.`
                    : `You'd get ${cents(result.netValue)} for each ${shortName} point. They're worth ${cents(program.value)} to you (${program.value === program.publishedValue ? "Frequent Miler's value" : "your own value"}).`}
                </p>
                {short > 0 && !offer && (
                  <p className="sub" style={{ fontWeight: 700 }}>
                    You don&apos;t have enough points for this yet{notSold ? ", and you can't buy all you're missing" : ""}.
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="big">Enter the two prices</p>
                <p className="sub">Add the cash price and the points price, and the answer shows up here.</p>
              </>
            )}
            {saved && <p className="sub saved">{savedText}</p>}
            {failed && <p className="sub saved">{failed}</p>}
          </div>
          {result && !saved && (
            <div className="acts stack">
              {answerIsBuying && !recording && (
                <button type="button" className={`btn ${result.verdict === "better" || result.verdict === "even" ? "main" : "alt"}`} disabled={busy}
                  onClick={() => { note.clear(); setRecording(true); }}>
                  I bought the points
                </button>
              )}
              {short === 0 && <button type="button" className="btn main" disabled={busy} onClick={() => save("booked")}>I booked it with points</button>}
              <button type="button" className="btn alt" disabled={busy} onClick={() => save("cash")}>I booked it with cash</button>
              <button type="button" className="btn alt" disabled={busy} onClick={() => save("skipped")}>I didn&apos;t book it</button>
            </div>
          )}
          {saved && (
            <div className="acts">
              <button type="button" className="btn main" disabled={busy} onClick={() => { setForm(BLANK); setExample(null); setBought(null); fresh(); }}>Check another</button>
              <button type="button" className="btn alt" disabled={busy} onClick={undo}>Undo</button>
            </div>
          )}
        </section>

        <section className="form" aria-label="What you're booking">
          <Field id="what" label={<>What is it? <Optional /></>} value={form.what} onChange={set("what")} maxLength={120} />
          <div className="fld">
            <label htmlFor="program">Points program</label>
            <select className="box" id="program" value={program.id} onChange={(event) => choose(event.target.value)}>
              {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <span className="hint">
              {program.balance === null ? "You haven't added a balance for this program."
                : `You have ${points(program.balance)} points${saved?.status === "booked" ? " left" : ""}.`}
            </span>
            {!saved && <AdjustValue key={program.id} program={program} onSaved={fresh} />}
          </div>
          <Field id="cash" label="Cash price" mode="decimal" placeholder="$0.00" value={form.cash} onChange={set("cash")} hint="The full price, with taxes and fees." error={errors.cash} />
          <div className="two">
            <Field id="points" label="Points price" mode="numeric" placeholder="0" value={form.points} onChange={set("points")} error={errors.points} />
            <Field id="due" label="Plus cash due" mode="decimal" placeholder="$0.00" value={form.due} onChange={set("due")} error={errors.due} />
          </div>
          <details>
            <summary>More details</summary>
            <div className="more">
              <Field id="missed" label="Points you'd earn by paying cash" mode="numeric" placeholder="0" value={form.missed} onChange={set("missed")}
                hint="You miss out on these when you use points, so we count them." error={errors.missed} />
              <Field id="cap" label="The most you'd pay in cash" mode="decimal" placeholder="Same as the cash price" value={form.cap} onChange={set("cap")}
                hint="For a $1,200 room you'd only ever pay $400 for, enter $400." error={errors.cap} />
            </div>
          </details>
        </section>

        <section className="ways">
          {note.view}
          {recording && program && (
            <PurchaseForm key={program.id} choices={[program]} suggested={offer} onCancel={() => setRecording(false)}
              onSaved={(done) => { setRecording(false); fresh(); setBought(done.inBalance ? null : done); note.saved(done); }} />
          )}
          {using && result && check && (
            <>
              <h2>What each way really costs you</h2>
              <p className="small muted" style={{ margin: "4px 0 10px" }}>Counts the cash you pay and what your points are worth to you.</p>
              <div className="way cash">
                <b>Pay cash</b><span className="amt">{money(result.cashCostCents)}</span>
                <span className="track"><span className="bar" style={{ width: width(result.cashCostCents) }} /></span>
                <span className="note">
                  {result.missedCents > 0 ? `${money(result.priceCents)} minus ${money(result.missedCents)} of points you'd earn`
                    : result.priceCents < check.cashCents ? "The most you'd pay" : "The full price"}
                </span>
              </div>
              <div className="way">
                <b>Use your {shortName} points</b><span className="amt">{money(using.pointsCostCents)}</span>
                <span className="track"><span className={`bar ${answerIsBuying ? "" : "pick"}`} style={{ width: width(using.pointsCostCents) }} /></span>
                <span className="note">
                  {bought ? `${check.points > bought.got ? `${points(check.points - bought.got)} points you had, and ` : ""}${points(Math.min(check.points, bought.got))} you bought for ${money(bought.paidCents)}`
                    : `${points(check.points)} points`}{check.dueCents > 0 && ` + ${money(check.dueCents)}`}</span>
                {short > 0 && <span className="note warn">You have {points(balance!)}, so you&apos;re {points(short)} short.</span>}
              </div>
              {offer && buying && (
                <div className="way">
                  <b>{balance ? "Buy the missing points" : "Buy all the points"}</b><span className="amt">{money(buying.pointsCostCents)}</span>
                  <span className="track"><span className={`bar ${answerIsBuying ? "pick" : ""}`} style={{ width: width(buying.pointsCostCents) }} /></span>
                  <span className="note">
                    {money(offer.paidCents)} for {points(offer.got)} points{offer.bonus > 0 && ` (${points(offer.bought)} plus ${points(offer.bonus)} bonus)`}
                    {check.points > missing && `, and ${points(check.points - missing)} you have`}{check.dueCents > 0 && ` + ${money(check.dueCents)}`}.{" "}
                    {shop!.deal ? `Deal ends ${niceDay(shop!.deal.endsOn)}.` : "Regular price."}
                    {offer.got > missing && ` You'd have ${points(offer.got - missing)} left over.`}
                  </span>
                </div>
              )}
              {short > 0 && !offer && notSold && (
                <div className="way">
                  <b>{balance ? "Buy the missing points" : "Buy all the points"}</b><span className="amt">Not possible</span>
                  <span className="note warn">
                    {"notSold" in notSold ? notSold.notSold : `You need ${points(short)}. You can buy ${room ? `${points(room.got)} at most` : "none"} for now.`}
                  </span>
                  {opens && <span className="note">More opens up {niceDay(opens)}.</span>}
                </div>
              )}
              {(short > 0 || offer) && (
                <div className="acts" style={{ margin: "6px 0 10px", gap: "0 22px" }}>
                  {shop && <Link className="link" href={`/buy/${program.id}`}>See {shortName} prices and limits</Link>}
                  {short > 0 && destinations.includes(program.id) && <Link className="link" href={`/convert?to=${program.id}`}>See if your bank points cover it</Link>}
                </div>
              )}
              <div className="math">
                <details>
                  <summary>See the math</summary>
                  <dl>
                    <Line name={result.priceCents < check.cashCents ? "The most you'd pay" : "Cash price"} amount={result.priceCents} />
                    {check.dueCents > 0 && <Line name="Cash due with points" amount={-check.dueCents} />}
                    {result.missedCents > 0 && <Line name={`${points(check.missedPoints)} points you'd miss out on`} amount={-result.missedCents} />}
                    {check.points > (paid?.points ?? 0) && (
                      <Line name={`${points(check.points - (paid?.points ?? 0))} ${shortName} points at ${cents(program.value)}`} amount={-(result.pointsWorthCents - (paid?.cents ?? 0))} />
                    )}
                    {paid && <Line name={answerIsBuying ? `Buying ${points(buys)} ${shortName} points` : `${points(buys)} points you bought`} amount={-paid.cents} />}
                    <Line name={result.betterCents >= 0 ? "Better than cash by" : "Worse than cash by"} amount={Math.abs(result.betterCents)} />
                  </dl>
                  {paid && buys > paid.points && <p className="small muted">Points left over aren&apos;t counted in your favor.</p>}
                  {result.verdict !== "none" && result.missedCents > 0 && (
                    <p className="small muted">Before counting the points you&apos;d miss out on, that&apos;s {cents(result.simpleValue)} a point.</p>
                  )}
                  {result.verdict !== "none" && !paid && <p className="small muted">At this cash price, you&apos;d break even at {points(result.breakEvenPoints)} points.</p>}
                  {program.value === program.publishedValue && (
                    <p className="small muted">{cents(program.value)} is Frequent Miler&apos;s value for {shortName} points, checked {niceDay(program.publishedOn!)}.</p>
                  )}
                  <p className="small muted">Within {EVEN_PERCENT}% of the cash price counts as about even.</p>
                </details>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function Line({ name, amount }: { name: string; amount: number }) {
  return <div><dt>{name}</dt><dd>{money(amount)}</dd></div>;
}
