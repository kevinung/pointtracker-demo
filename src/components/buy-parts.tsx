import { Link } from "@/router";
import { bestPast, type Listing, offerLabel, type Shop, shopFor, type Source } from "@/lib/buying";
import { daysBetween, niceDay } from "@/lib/dates";
import { cents } from "@/lib/format";
import { listingOf, PRICES_CHECKED_ON } from "@/lib/price-list";
import type { Buying, Program } from "@/lib/types";

export type Offered = { program: Program; listing: Listing; shop: Shop };

/** Every program whose points can be bought, as the user sees it today. */
export const offered = (data: Buying, today: string): Offered[] =>
  data.programs.flatMap((program) => {
    const listing = listingOf(program.id);
    return listing ? [{ program, listing, shop: shopFor(program.id, listing, data, today) }] : [];
  });

export function BuyViews({ data, today, now }: { data: Buying; today: string; now: "deals" | "programs" | "purchases" }) {
  const deals = offered(data, today).filter((o) => o.shop.deal).length;
  const views = [["deals", "/buy", `Deals${deals > 0 ? ` (${deals})` : ""}`], ["programs", "/buy/programs", "All programs"], ["purchases", "/buy/purchases", "Purchases"]] as const;
  return (
    <nav className="ex" aria-label="Buy" style={{ marginTop: 0 }}>
      {views.map(([key, href, name]) => <Link key={key} className="chip" href={href} aria-current={now === key ? "page" : undefined}>{name}</Link>)}
    </nav>
  );
}

export function Ends({ deal, today }: { deal: NonNullable<Shop["deal"]>; today: string }) {
  const days = daysBetween(today, deal.endsOn);
  return <>Ends {niceDay(deal.endsOn)}, {days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`}.</>;
}

export const OfferPill = ({ shop }: { shop: Shop }) => <span className="pill">{offerLabel(shop)}</span>;

/** "Nov 2026" */
const monthOf = (day: string) => niceDay(day).replace(/ \d+,/, "");

export function comparedWithPast(listing: Listing, price: number, today: string): string {
  const best = bestPast(listing, today);
  if (!best) return "We don't have a past price to compare.";
  const when = best.label ?? monthOf(best.endedOn);
  if (price < best.price) return `The lowest price we know of. Before this it was ${cents(best.price)}, in ${when}.`;
  if (price === best.price) return `Matches the best recent price, from ${when}.`;
  return `The best recent price was ${cents(best.price)}, in ${when}.`;
}

export const SourceLink = ({ source }: { source: Source }) => <a href={source.url}>{source.name}</a>;

export function AboutPrices() {
  return (
    <details style={{ marginTop: 16 }}>
      <summary>About these prices</summary>
      <p className="small muted" style={{ maxWidth: "68ch" }}>
        PointTracker comes with regular prices, limits and deals from travel sites and the programs&apos; own pages, last checked {niceDay(PRICES_CHECKED_ON)}.
        Programs change them without notice and often show each person a different offer. Check the price on the program&apos;s site before you pay. Some prices leave out taxes.
      </p>
    </details>
  );
}
