import { Link, replaceAddress, useRouter } from "@/router";
import { useEffect, useState, useTransition } from "react";
import { type Level, type Limit, levelPrice, lowest, most, opensOn, pastDeals, quote, type Shop } from "@/lib/buying";
import { niceDay } from "@/lib/dates";
import { cents, money, points, readPoints } from "@/lib/format";
import { PRICES_CHECKED_ON } from "@/lib/price-list";
import type { Buying, Outcome, Program } from "@/lib/types";
import { EVEN_PERCENT, worthCents } from "@/lib/valuation";
import { removeOffer, setLimit } from "@/demo/actions";
import { comparedWithPast, Ends, offered, OfferPill, SourceLink } from "./buy-parts";
import { Field, NOT_SAVED } from "./field";
import { OfferForm } from "./offer-form";
import { PurchaseForm, usePurchaseNote } from "./purchase-form";
import { useToday } from "./use-today";

export function BuyProgram({ data, id, savedOffer, serverToday }: { data: Buying; id: string; savedOffer: boolean; serverToday: string }) {
  const today = useToday() ?? serverToday;
  const router = useRouter();
  const [want, setWant] = useState("");
  const [open, setOpen] = useState<"purchase" | "offer" | null>(null);
  const [said, setSaid] = useState(savedOffer ? "Saved. Prices now use your offer." : "");
  const [busy, go] = useTransition();
  const note = usePurchaseNote();

  // So the message doesn't come back when the page is loaded again.
  useEffect(() => {
    if (savedOffer) replaceAddress(`/buy/${id}`);
  }, [savedOffer, id]);

  const here = offered(data, today).find((o) => o.program.id === id)!;
  const { program, listing, shop } = here;
  const { deal } = shop;
  const past = pastDeals(listing, today);
  const number = want.trim() ? readPoints(want) : null;
  const rows: Level[] = [...((shop.levels[0]?.[0] ?? Infinity) > listing.min ? [[listing.min, 0] as Level] : []), ...shop.levels];

  function show(next: typeof open) {
    setSaid("");
    note.clear();
    setOpen(next);
  }
  function dropOffer() {
    show(null);
    go(async () => {
      const done = await removeOffer(id).catch(() => ({ ok: false as const, error: NOT_SAVED }));
      setSaid(done.ok ? "Removed. Prices are back to the usual offer." : done.error);
    });
  }

  return (
    <main className="in page">
      <Link className="link" href="/buy">Back to deals</Link>
      <h1 style={{ margin: "6px 0 8px" }}>Buy {program.shortName} points</h1>
      <p className="muted">
        {deal ? <><OfferPill shop={shop} /> <Ends deal={deal} today={today} /></>
          : listing.always ? "No deal right now. It costs less per point when you buy more." : "No deal right now. This is the regular price."}{" "}
        {program.balance === null ? "You haven't added a balance for this program." : `You have ${points(program.balance)} points.`}
      </p>
      <div className="cv" style={{ marginTop: 22 }}>
        <div className="left">
          <Field id="want" label="Points you want to add" mode="numeric" placeholder="50,000" value={want} onChange={setWant}
            hint="Count any bonus. We'll find the cheapest way to get there." />
          <section>
            <h2 style={{ marginBottom: 6 }}>Price by amount</h2>
            <table>
              <thead><tr><th>Buy at least</th><th>{shop.kind === "bonus" ? "Bonus" : "Discount"}</th><th className="r">Per point</th></tr></thead>
              <tbody>
                {rows.map(([from, percent]) => (
                  <tr key={from}><td>{points(from)}</td><td>{percent ? `${percent}%` : "None"}</td><td className="r"><b>{cents(levelPrice(shop, percent))}</b></td></tr>
                ))}
              </tbody>
            </table>
            {listing.feeCents && <p className="small muted" style={{ marginTop: 8 }}>Plus {money(listing.feeCents)} for each purchase.</p>}
            <p className="small muted" style={{ marginTop: 8 }}>{comparedWithPast(listing, lowest(shop).price, today)}{deal?.note && ` ${deal.note}`}</p>
            {deal?.source === null && <div><button type="button" className="link" disabled={busy} onClick={dropOffer}>Remove the offer you added</button></div>}
            {open !== "offer" && <div><button type="button" className="link" onClick={() => show("offer")}>My offer is different</button></div>}
            <p role="status" style={{ fontWeight: 700 }}>{said}</p>
          </section>
          {open === "offer" && (
            <OfferForm choices={[here]} from={shop} today={today} onCancel={() => setOpen(null)}
              onSaved={() => { setOpen(null); setSaid("Saved. Prices now use your offer."); router.refresh(); }} />
          )}
        </div>
        <div>
          <Answer shop={shop} program={program} want={want} number={number} onUse={setWant} onBought={() => show("purchase")} />
          {note.view}
          {open === "purchase" && (
            <PurchaseForm choices={[program]} suggested={number ? quote(shop, number) : null} onCancel={() => setOpen(null)}
              onSaved={(bought) => { setOpen(null); setWant(""); note.saved(bought); }} />
          )}
          <section style={{ marginTop: 28 }}>
            <h2>How much you can still buy</h2>
            {shop.limits.map((limit) => <LimitRow key={limit.period} limit={limit} shop={shop} programId={id} today={today} />)}
          </section>
          {past.length > 0 && (
            <section style={{ marginTop: 28 }}>
              <h2 style={{ marginBottom: 6 }}>Past deals</h2>
              <table>
                <thead><tr><th>Ended</th><th>Offer</th><th className="r">Lowest price</th></tr></thead>
                <tbody>
                  {past.map((p) => (
                    <tr key={p.endedOn}><td>{p.label ? p.label[0]!.toUpperCase() + p.label.slice(1) : niceDay(p.endedOn)}</td><td>{p.offer}</td><td className="r"><b>{cents(p.price)}</b></td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
          <section style={{ marginTop: 28 }}>
            <h2 style={{ marginBottom: 6 }}>Before you buy</h2>
            <ul className="dots">
              <li>Purchases usually can&apos;t be refunded.</li>
              {listing.rule && <li>{listing.rule}</li>}
              <li>Check the final price on the program&apos;s site.</li>
            </ul>
            <p className="small muted" style={{ marginTop: 10 }}>
              Prices from <SourceLink source={deal?.source ?? listing.source} />{deal?.source === null && ", and the offer you added"}. Checked {niceDay(PRICES_CHECKED_ON)}.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

type AnswerProps = { shop: Shop; program: Program; want: string; number: number | null; onUse: (want: string) => void; onBought: () => void };

function Answer({ shop, program, want, number, onUse, onBought }: AnswerProps) {
  const buttons = (
    <div className="acts">
      <Link className="btn main" href={`/?program=${program.id}`}>Check a booking</Link>
      <button type="button" className="btn alt" onClick={onBought}>I bought points</button>
    </div>
  );
  const box = (look: string, children: React.ReactNode, actions: React.ReactNode = null) => (
    <section className={`verdict ${look}`} aria-label="The price"><div aria-live="polite">{children}</div>{actions}</section>
  );
  if (want.trim() && !number) return box("v-none", <><p className="big">Enter a whole number</p><p className="sub">Like 25,000.</p></>);
  if (!number) {
    const low = lowest(shop).price;
    const good = low < program.value;
    return box("v-none", (
      <>
        <p className="word">{good ? "A good price" : "Have a booking in mind?"}</p>
        <p className="big">From {cents(low)} a point</p>
        <p className="sub">
          They&apos;re worth {cents(program.value)} to you.{" "}
          {good ? "Buying can still be a gamble: programs can raise their prices, and points can expire." : "Buying without a booking in mind would lose value."}
        </p>
      </>
    ), buttons);
  }
  const price = quote(shop, number);
  if (!price) {
    const room = most(shop);
    const opens = opensOn(shop);
    return box("v-none", (
      <>
        <p className="word">Over your limit</p>
        <p className="big">{room ? `You can add ${points(room.got)} at most` : "You can't buy more yet"}</p>
        <p className="sub">{room && `That's ${money(room.paidCents)}, or ${cents(room.each)} a point.`} {opens && `More opens up ${niceDay(opens)}.`}</p>
      </>
    ), room && <div className="acts"><button type="button" className="btn main" onClick={() => onUse(points(room.got))}>Use {points(room.got)}</button></div>);
  }
  const worth = worthCents(price.got, program.value);
  const saves = worth - price.paidCents;
  const even = Math.abs(saves) * 100 <= worth * EVEN_PERCENT;
  return box(even ? "v-even" : saves > 0 ? "v-good" : "v-bad", (
    <>
      <p className="word">{even ? "About even" : saves > 0 ? "A good price" : "Only for a booking you have in mind"}</p>
      <p className="big">{money(price.paidCents)} for {points(price.got)} points</p>
      <p className="sub">
        {price.bonus > 0 && `Buy ${points(price.bought)} and get ${points(price.bonus)} as a bonus. `}
        That&apos;s {cents(price.each)} a point{shop.listing.feeCents && ", with the fee"}. They&apos;re worth {cents(program.value)} to you.
      </p>
      <p className="sub" style={{ fontWeight: 700 }}>You&apos;d pay {money(Math.abs(saves))} {saves >= 0 ? "less" : "more"} than they&apos;re worth to you.</p>
      <p className="sub">
        {saves > 0 ? "It's still a gamble without a booking: programs can raise their prices, and points can expire." : "It can still pay off if a booking costs a lot in cash."}
      </p>
    </>
  ), buttons);
}

function periodName(limit: Limit, shop: Shop, today: string): string {
  switch (limit.period) {
    case "year": return `In ${today.slice(0, 4)}`;
    case "days": return `In any ${limit.days} days`;
    case "purchase": return "In one purchase";
    case "day": return "In one day";
    case "deal": return shop.deal ? "In this deal" : "In one deal";
  }
}

function LimitRow({ limit, shop, programId, today }: { limit: Limit; shop: Shop; programId: string; today: string }) {
  const [text, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, go] = useTransition();
  const name = periodName(limit, shop, today);
  const save = (next: number | null) => go(async () => {
    const done: Outcome = await setLimit(programId, limit.period, next).catch(() => ({ ok: false as const, error: NOT_SAVED }));
    if (done.ok) setText(null);
    else setFailed(done.error);
  });
  function saveTyped() {
    const number = readPoints(text ?? "");
    if (!number) return setFailed("Enter a whole number, like 150,000.");
    save(number);
  }
  const notes = [
    limit.period === "purchase" ? `Up to ${points(limit.cap)} at a time.` : `${points(limit.used)} of ${points(limit.cap)} bought.`,
    limit.period === "year" && `Starts over ${niceDay(limit.nextOn!)}.`,
    limit.period === "days" && limit.nextOn && `${points(limit.frees)} more opens up ${niceDay(limit.nextOn)}.`,
    limit.bonusCounts ? "Bonus points count." : "Bonus points don't count.",
    limit.from === "deal" && `The deal raises this from ${points(limit.points)}.`,
    limit.note,
  ].filter(Boolean).join(" ");
  const source = limit.from === "deal" ? shop.deal!.source : limit.source;
  const id = `limit-${limit.period}`;
  return (
    <div className="lim" role="group" aria-label={name}>
      <b>{name}</b><b className="r">{points(limit.left)} left</b>
      <span className="track"><span className="bar pick" style={{ width: `${Math.min(100, Math.round((limit.used * 100) / limit.cap))}%` }} /></span>
      <span className="note">{notes}</span>
      <span className="note">
        {limit.from === "user" ? "You entered this limit." : source ? <>From <SourceLink source={source} />, checked {niceDay(PRICES_CHECKED_ON)}.</> : "From the offer you added."}
      </span>
      {text === null ? (
        <span className="note">
          <button type="button" className="link" aria-label={`Change the limit ${name[0]!.toLowerCase()}${name.slice(1)}`} onClick={() => { setFailed(""); setText(points(limit.cap)); }}>
            Change this limit
          </button>
        </span>
      ) : (
        <div className="note adj">
          <Field id={id} label="The limit you see on the program's site" mode="numeric" value={text} onChange={(next) => { setText(next); setFailed(""); }} error={failed || undefined} />
          <div className="acts" style={{ margin: 0 }}>
            <button type="button" className="btn" disabled={busy} onClick={saveTyped}>Save limit</button>
            {limit.from === "user" && <button type="button" className="link" disabled={busy} onClick={() => save(null)}>Use the listed limit</button>}
            <button type="button" className="link" disabled={busy} onClick={() => setText(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
