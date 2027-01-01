import { Link } from "@/router";
import { lowest, most } from "@/lib/buying";
import { cents, points } from "@/lib/format";
import { PRICE_LIST } from "@/lib/price-list";
import type { Buying } from "@/lib/types";
import { AboutPrices, BuyViews, offered } from "./buy-parts";
import { useToday } from "./use-today";

const GROUPS = [["airline", "Airlines"], ["hotel", "Hotels"], ["card", "Bank points"]] as const;

export function BuyPrograms({ data, serverToday }: { data: Buying; serverToday: string }) {
  const today = useToday() ?? serverToday;
  const shops = new Map(offered(data, today).map((o) => [o.program.id, o.shop]));
  return (
    <main className="in page">
      <BuyViews data={data} today={today} now="programs" />
      <h1 style={{ marginBottom: 22 }}>What can you buy?</h1>
      {GROUPS.map(([kind, title]) => (
        <section className="group" key={kind}>
          <h2 style={{ marginBottom: 10 }}>{title}</h2>
          <div className="list buyl">
            {data.programs.filter((p) => p.kind === kind && Object.hasOwn(PRICE_LIST, p.id)).map((p) => {
              const shop = shops.get(p.id);
              const entry = PRICE_LIST[p.id]!;
              if (!shop) {
                return (
                  <div className="row" key={p.id}>
                    <b>{p.name}</b>
                    <span className="cx muted">{"notSold" in entry && <>{entry.notSold}{entry.source && <> <a href={entry.source.url}>See the source</a></>}</>}</span>
                  </div>
                );
              }
              const room = most(shop);
              return (
                <Link className="row" key={p.id} href={`/buy/${p.id}`}>
                  <span className="c1"><b>{p.name}</b><span className="small muted">{shop.deal ? "Deal on now" : "Regular price"}</span></span>
                  <span className="c2"><span className="small muted">Lowest price now</span><br />{cents(lowest(shop).price)} a point</span>
                  <span className="c3"><span className="small muted">You can still buy</span><br />{room ? points(room.bought) : "None for now"}</span>
                  <span className="c4 r"><b>{cents(p.value)}</b><span className="small muted">worth to you</span></span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
      <AboutPrices />
    </main>
  );
}
