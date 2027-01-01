// The math for buying points, with no screen code in it.
// Prices are whole hundredths of a cent per point (150 = 1.50 cents). Money is whole cents. Points are whole.
import { addDays, daysBetween } from "./dates";
import { divide } from "./valuation";

export type Source = { name: string; url: string };
/** From this many points bought, this percent. */
export type Level = [from: number, percent: number];
export type OfferKind = "bonus" | "off";
export const PERIODS = ["year", "days", "purchase", "day", "deal"] as const;
export type Period = (typeof PERIODS)[number];

export type Deal = {
  kind: OfferKind;
  /** From the smallest amount up. */
  levels: Level[];
  startsOn?: string;
  endsOn: string;
  /** What the program's first limit becomes while this runs. */
  raisedLimit?: number;
  note?: string;
  source: Source;
};

export type LimitRule = {
  points: number;
  period: Period;
  /** For "days". */
  days?: number;
  bonusCounts: boolean;
  note?: string;
  source: Source;
};

/** An older deal whose levels aren't on file. `label` replaces the date when only the time of year is known. */
export type PastDeal = { endedOn: string; label?: string; offer: string; price: number };

export type Listing = {
  price: number;
  feeCents?: number;
  /** The fewest points in one purchase, and the steps after that. */
  min: number;
  step: number;
  /** A discount that's always there for buying more. */
  always?: Level[];
  limits: LimitRule[];
  rule?: string;
  source: Source;
  deals: Deal[];
  past: PastDeal[];
};
/** Points a program doesn't sell, as far as we know. */
export type NotSold = { notSold: string; source?: Source };

// What belongs to the user.
export type Purchase = {
  id: string; programId: string; day: string; bought: number; bonus: number; paidCents: number;
  /** The balance had these points already. */
  inBalance: boolean;
};
export type OwnOffer = { programId: string; kind: OfferKind; levels: Level[]; endsOn: string; raisedLimit: number | null };
export type OwnLimit = { programId: string; period: Period; points: number };
export type Own = { purchases: Purchase[]; offers: OwnOffer[]; limits: OwnLimit[] };

export type Limit = LimitRule & {
  cap: number;
  used: number;
  left: number;
  /** The user's own figure, or one raised by the deal. */
  from: "user" | "deal" | "list";
  /** When more opens up, and how many points then, for a rolling limit. Null when that isn't a date. */
  nextOn: string | null;
  frees: number;
};

export type Shop = {
  listing: Listing;
  /** The deal that's on, if there is one. */
  deal: (Omit<Deal, "source"> & { source: Source | null }) | null;
  kind: OfferKind;
  levels: Level[];
  limits: Limit[];
};

export type Price = { bought: number; bonus: number; got: number; paidCents: number; each: number };

const isOn = (deal: { startsOn?: string; endsOn: string }, today: string) => (deal.startsOn ?? "") <= today && deal.endsOn >= today;

/** What buying from this program looks like for the user today. */
export function shopFor(programId: string, listing: Listing, own: Own, today: string): Shop {
  const listed = listing.deals.find((d) => isOn(d, today));
  const mine = own.offers.find((o) => o.programId === programId && o.endsOn >= today);
  const deal: Shop["deal"] = mine
    ? { kind: mine.kind, levels: mine.levels, endsOn: mine.endsOn, raisedLimit: mine.raisedLimit ?? listed?.raisedLimit, source: null }
    : (listed ?? null);
  return {
    listing,
    deal,
    kind: deal?.kind ?? "off",
    levels: deal?.levels ?? listing.always ?? [],
    limits: listing.limits.map((rule, i) => limitNow(rule, i === 0 ? deal : null, deal, programId, own, today)),
  };
}

function limitNow(rule: LimitRule, raising: Shop["deal"], deal: Shop["deal"], programId: string, own: Own, today: string): Limit {
  const mine = own.limits.find((l) => l.programId === programId && l.period === rule.period)?.points;
  const raised = raising?.raisedLimit;
  const from = mine !== undefined ? "user" : raised !== undefined && raised !== rule.points ? "deal" : "list";
  const cap = mine ?? raised ?? rule.points;
  const days = rule.days ?? 1;
  // Without a start date, a deal is taken to have begun 30 days before its last day.
  const dealStart = deal && (deal.startsOn ?? addDays(deal.endsOn, -30));
  const counts = (p: Purchase) => {
    switch (rule.period) {
      case "year": return p.day.slice(0, 4) === today.slice(0, 4);
      case "days": return daysBetween(p.day, today) < days;
      case "day": return p.day === today;
      case "deal": return dealStart !== null && p.day >= dealStart;
      case "purchase": return false;
    }
  };
  const size = (p: Purchase) => p.bought + (rule.bonusCounts ? p.bonus : 0);
  const inside = own.purchases.filter((p) => p.programId === programId && p.day <= today && counts(p));
  const used = inside.reduce((sum, p) => sum + size(p), 0);
  const first = inside.reduce<string | null>((day, p) => (day === null || p.day < day ? p.day : day), null);
  return {
    ...rule, cap, used, left: Math.max(0, cap - used), from,
    nextOn: rule.period === "year" ? `${Number(today.slice(0, 4)) + 1}-01-01` : rule.period === "days" && first ? addDays(first, days) : null,
    frees: inside.filter((p) => p.day === first).reduce((sum, p) => sum + size(p), 0),
  };
}

export const perPoint = (paidCents: number, points: number) => divide(paidCents * 100, points);

/** The price of a point at one level, before any fee. */
export const levelPrice = (shop: Pick<Shop, "listing" | "kind">, percent: number) =>
  shop.kind === "off" ? divide(shop.listing.price * (100 - percent), 100) : divide(shop.listing.price * 100, 100 + percent);

/** The stretches of amounts that share a percent, as [from, up to but not including, percent]. */
function stretches({ listing, levels }: Shop): [number, number, number][] {
  const all: Level[] = [[0, 0], ...levels];
  return all.map(([from, percent], i) => [Math.max(from, listing.min), all[i + 1]?.[0] ?? Infinity, percent]);
}

function priceAt({ listing, kind }: Shop, bought: number, percent: number): Price {
  const bonus = kind === "bonus" ? Math.floor((bought * percent) / 100) : 0;
  const paidCents = divide(bought * listing.price * (kind === "off" ? 100 - percent : 100), 10_000) + (listing.feeCents ?? 0);
  return { bought, bonus, got: bought + bonus, paidCents, each: perPoint(paidCents, bought + bonus) };
}

const upTo = (n: number, step: number) => Math.ceil(n / step) * step;
const downTo = (n: number, step: number) => Math.floor(n / step) * step;

/** The cheapest single purchase that gives at least this many points and stays inside every limit. */
export function quote(shop: Shop, need: number): Price | null {
  let best: Price | null = null;
  for (const [from, to, percent] of stretches(shop)) {
    const enough = shop.kind === "bonus" ? Math.ceil((need * 100) / (100 + percent)) : need;
    const bought = upTo(Math.max(from, enough), shop.listing.step);
    if (bought >= to) continue;
    const price = priceAt(shop, bought, percent);
    const fits = shop.limits.every((l) => (l.bonusCounts ? price.got : bought) <= l.left);
    if (fits && (best === null || price.paidCents < best.paidCents)) best = price;
  }
  return best;
}

/** The purchase that gives the most points inside every limit. Null when nothing can be bought. */
export function most(shop: Shop): Price | null {
  let best: Price | null = null;
  for (const [from, to, percent] of stretches(shop)) {
    const bonus = shop.kind === "bonus" ? percent : 0;
    const top = shop.limits.map((l) => (l.bonusCounts ? Math.ceil((100 * (l.left + 1)) / (100 + bonus)) - 1 : l.left));
    const bought = downTo(Math.min(to - 1, ...top), shop.listing.step);
    if (bought < from) continue;
    const price = priceAt(shop, bought, percent);
    if (best === null || price.got > best.got) best = price;
  }
  return best;
}

/** The lowest price of a point now, and the fewest points to buy for it. */
export function lowest(shop: Shop): { price: number; from: number } {
  return shop.levels.reduce((low, [from, percent]) => {
    const price = levelPrice(shop, percent);
    return price < low.price ? { price, from } : low;
  }, { price: shop.listing.price, from: shop.listing.min });
}

/** When the limit that's in the way opens up, if that's a date. */
export const opensOn = (shop: Shop) => shop.limits.reduce<Limit | null>((low, l) => (low === null || l.left < low.left ? l : low), null)?.nextOn ?? null;

export function offerLabel({ kind, levels }: Pick<Deal, "kind" | "levels">): string {
  const top = Math.max(...levels.map(([, percent]) => percent));
  return `${levels.length > 1 ? "Up to " : ""}${top}% ${kind === "bonus" ? "bonus" : "off"}`;
}

/** Deals that are over, newest first. */
export function pastDeals(listing: Listing, today: string): PastDeal[] {
  const ended = listing.deals.filter((d) => d.endsOn < today).map((d): PastDeal => ({
    endedOn: d.endsOn, offer: offerLabel(d), price: lowest({ listing, deal: d, kind: d.kind, levels: d.levels, limits: [] }).price,
  }));
  return [...ended, ...listing.past.filter((p) => p.endedOn < today)].sort((a, b) => (a.endedOn < b.endedOn ? 1 : -1));
}

/** The lowest past price, and the latest time it was offered. */
export const bestPast = (listing: Listing, today: string) =>
  pastDeals(listing, today).reduce<PastDeal | null>((best, p) => (best === null || p.price < best.price ? p : best), null);
