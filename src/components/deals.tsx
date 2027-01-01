import { Link, useRouter } from "@/router";
import { useState } from "react";
import { lowest, most } from "@/lib/buying";
import { daysBetween } from "@/lib/dates";
import { cents, points } from "@/lib/format";
import type { Buying } from "@/lib/types";
import { AboutPrices, BuyViews, comparedWithPast, Ends, offered, type Offered, OfferPill } from "./buy-parts";
import { OfferForm } from "./offer-form";
import { useToday } from "./use-today";

export function Deals({ data, serverToday }: { data: Buying; serverToday: string }) {
  const today = useToday() ?? serverToday;
  const [adding, setAdding] = useState(false);
  const router = useRouter();
  const all = offered(data, today);
  if (adding) {
    return (
      <main className="in page">
        <BuyViews data={data} today={today} now="deals" />
        <div style={{ maxWidth: 520 }}>
          <OfferForm choices={all} today={today} onCancel={() => setAdding(false)} onSaved={(id) => router.push(`/buy/${id}?saved=offer`)} />
        </div>
      </main>
    );
  }
  const on = all.filter((o) => o.shop.deal).sort((a, b) => {
    const [x, y] = [a, b].map((o) => o.shop.deal!.endsOn) as [string, string];
    return x === y ? lowest(a.shop).price * b.program.value - lowest(b.shop).price * a.program.value : x < y ? -1 : 1;
  });
  const good = on.filter((o) => lowest(o.shop).price <= o.program.value);
  const rest = on.filter((o) => !good.includes(o));
  return (
    <main className="in page">
      <BuyViews data={data} today={today} now="deals" />
      <div className="head">
        <div>
          <h1>Purchase opportunities</h1>
          <p className="muted empty">You buy on the program&apos;s own site. PointTracker tells you if the price is good and how much you can still buy.</p>
        </div>
        <button type="button" className="btn alt" onClick={() => setAdding(true)}>Add a deal</button>
      </div>
      <div style={{ maxWidth: 760 }}>
        {good.length > 0 && (
          <section className="group">
            <h2>Cheaper than they&apos;re worth to you</h2>
            {good.map((o) => <Row key={o.program.id} offer={o} today={today} />)}
          </section>
        )}
        {rest.length > 0 && (
          <section className="group">
            <h2>Only for a booking you have in mind</h2>
            <p className="muted" style={{ marginTop: 4 }}>
              These cost more than the points are usually worth. They can still beat a high cash price. <Link href="/">Check a booking</Link>
            </p>
            {rest.map((o) => <Row key={o.program.id} offer={o} today={today} />)}
          </section>
        )}
        {on.length === 0 && (
          <>
            <h2>No deals right now</h2>
            <p className="muted" style={{ marginTop: 6 }}>You can still buy at the regular price. See <Link href="/buy/programs">All programs</Link>.</p>
          </>
        )}
        <AboutPrices />
      </div>
    </main>
  );
}

function Row({ offer: { program, listing, shop }, today }: { offer: Offered; today: string }) {
  const deal = shop.deal!;
  const low = lowest(shop);
  const over = low.price - program.value;
  const room = most(shop);
  return (
    <article className="bonus deal">
      <div className="tp"><h3>{program.name}</h3><OfferPill shop={shop} /></div>
      <p><b className="from">{cents(low.price)} a point</b>{low.from > listing.min && `, when you buy ${points(low.from)} or more`}</p>
      <p className={over <= 0 ? "good" : "bad"}>
        {over === 0 ? "The same as they're worth to you." : `${cents(Math.abs(over))} ${over < 0 ? "less" : "more"} than they're worth to you.`}
      </p>
      <p className={daysBetween(today, deal.endsOn) <= 7 ? "soon" : ""}><Ends deal={deal} today={today} /></p>
      <p className="small muted">
        {comparedWithPast(listing, low.price, today)}{" "}
        {room ? `You can still buy ${points(room.bought)}${room.bonus > 0 ? `, for ${points(room.got)} with the bonus` : ""}.` : "You've reached the limit for now."}
        {deal.source === null && " You added this offer."}
      </p>
      <div><Link className="link" href={`/buy/${program.id}`}>See {program.shortName} prices</Link></div>
    </article>
  );
}
