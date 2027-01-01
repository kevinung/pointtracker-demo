// What programs charge for points, their public deals, and how many points they let someone buy.
// Typed in by hand from the sources named here.
// Prices are whole hundredths of a cent per point (376 = 3.76 cents), with US taxes where the source gives them.
import type { Listing, NotSold, Source } from "./buying";

/** The day everything here was last checked. */
export const PRICES_CHECKED_ON = "2027-01-01";

const awardWallet = (path: string): Source => ({ name: "AwardWallet", url: `https://awardwallet.com/${path}` });
const oneMile = (path: string): Source => ({ name: "One Mile at a Time", url: `https://onemileatatime.com/${path}` });
const lounge: Source = { name: "Live From A Lounge", url: "https://livefromalounge.com/points-buying-opportunities-dec-2026/" };
const upgraded = (path: string): Source => ({ name: "Upgraded Points", url: `https://upgradedpoints.com/${path}` });
const frequentMiler = (path: string): Source => ({ name: "Frequent Miler", url: `https://frequentmiler.com/${path}` });

const american = awardWallet("airlines/american-aadvantage/buy-american-airlines-miles/");
const united = awardWallet("airlines/united-mileageplus/buy-united-miles/?pubDate=2026-07-15");
const delta = awardWallet("airlines/delta-skymiles/buy-delta-miles/");
const atmos = oneMile("deals/buy-alaska-atmos-rewards-points");
const aeroplan = awardWallet("airlines/air-canada-aeroplan/buy-aeroplan-points/");
const flyingBlue = oneMile("buy-flyingblue-miles");
const buyingGuide = upgraded("travel/airlines/buying-airline-miles-and-hotel-points/");
const hyatt = awardWallet("hotels/world-of-hyatt/buy-hyatt-points/");
const marriott = oneMile("deals/buy-marriott-bonvoy-points");
const hilton = oneMile("buy-hilton-points/");
const ihg = oneMile("deals/buy-ihg-one-rewards-points/");

export const PRICE_LIST: Record<string, Listing | NotSold> = {
  american: {
    price: 376, min: 2000, step: 1000, always: [[3000, 10], [10000, 15], [30000, 20], [90000, 30], [151000, 40]],
    limits: [{
      points: 300000, period: "year", bonusCounts: false, note: "Miles you gift count too.",
      source: { name: "American's own page", url: "https://www.aa.com/i18n/aadvantage-program/answers-support/buy-gift-transfer-faq.html" },
    }],
    rule: "Your account must be more than 30 days old and have at least 1 mile.",
    source: american, deals: [],
    past: [{ endedOn: "2026-12-02", offer: "50% off", price: 188 }],
  },
  united: {
    price: 376, min: 2000, step: 1000,
    limits: [
      { points: 50000, period: "days", days: 90, bonusCounts: true, source: lounge },
      { points: 200000, period: "year", bonusCounts: true, source: united },
    ],
    source: united,
    deals: [{
      kind: "off", levels: [[10000, 45]], endsOn: "2026-12-31", source: lounge,
      note: "Offers differ by account. Some people see a 90% bonus instead, which is 1.98¢ a point.",
    }],
    past: [{ endedOn: "2026-10-31", offer: "Up to 100% bonus", price: 188 }],
  },
  delta: {
    price: 350, min: 2000, step: 2000,
    limits: [{ points: 60000, period: "year", bonusCounts: false, source: delta }],
    rule: "Your account must be at least 10 days old and have at least 1 mile.",
    source: delta, deals: [],
    past: [{ endedOn: "2025-12-31", label: "late 2025", offer: "Up to 50% bonus", price: 251 }],
  },
  southwest: {
    price: 322, min: 3000, step: 1000,
    limits: [{ points: 100000, period: "day", bonusCounts: false, source: lounge }],
    source: lounge,
    deals: [{ kind: "off", levels: [[3000, 50]], endsOn: "2026-12-31", source: lounge, note: "The amount you need for 50% off differs by account." }],
    past: [{ endedOn: "2026-10-29", offer: "50% off", price: 161 }],
  },
  atmos: {
    price: 376, min: 1000, step: 1000,
    limits: [{ points: 150000, period: "year", bonusCounts: false, note: "Members with elite status have no limit.", source: atmos }],
    rule: "Your account must be at least 10 days old.",
    source: atmos,
    deals: [{
      kind: "bonus", levels: [[3000, 70], [10000, 80], [20000, 90]], startsOn: "2026-11-13", endsOn: "2026-12-19", source: atmos,
      note: "Offers differ by account. Some people saw 100% or 110%.",
    }],
    past: [
      { endedOn: "2026-11-07", offer: "Up to 110% bonus", price: 179 },
      { endedOn: "2026-10-19", offer: "Up to 100% bonus", price: 188 },
    ],
  },
  jetblue: {
    price: 322, min: 1000, step: 1000,
    limits: [{ points: 120000, period: "year", bonusCounts: false, source: buyingGuide }],
    source: lounge,
    deals: [{ kind: "bonus", levels: [[5000, 100], [10000, 115], [20000, 125]], endsOn: "2026-12-31", raisedLimit: 300000, source: lounge }],
    past: [{ endedOn: "2026-11-05", offer: "Up to 120% bonus", price: 147 }],
  },
  aeroplan: {
    price: 261, min: 2000, step: 1000,
    limits: [
      { points: 250000, period: "purchase", bonusCounts: false, source: aeroplan },
      { points: 1000000, period: "year", bonusCounts: false, source: aeroplan },
    ],
    source: aeroplan,
    deals: [{
      kind: "off", levels: [[15000, 15], [25000, 20], [85000, 25], [110000, 30]], endsOn: "2027-01-08", source: aeroplan, note: "Offers differ by account.",
    }],
    past: [{ endedOn: "2026-10-29", offer: "Up to 90% bonus", price: 138 }],
  },
  "flying-blue": {
    price: 305, min: 2000, step: 1000,
    limits: [{ points: 100000, period: "year", bonusCounts: false, note: "Members with elite status have no limit.", source: flyingBlue }],
    rule: "Small amounts cost a little more. 2,000 miles are $63.40.",
    source: flyingBlue,
    deals: [{ kind: "bonus", levels: [[4000, 50], [25000, 60], [50000, 80]], endsOn: "2026-12-21", source: flyingBlue }],
    past: [
      { endedOn: "2026-09-16", offer: "Up to 80% bonus", price: 169 },
      { endedOn: "2026-07-28", offer: "Up to 80% bonus", price: 169 },
      { endedOn: "2025-11-05", offer: "Up to 45% off", price: 168 },
    ],
  },
  "virgin-atlantic": {
    price: 250, feeCents: 2200, min: 5000, step: 1000,
    limits: [{ points: 100000, period: "year", bonusCounts: false, source: buyingGuide }],
    rule: "You need at least one earlier activity on your account.",
    source: lounge,
    deals: [{ kind: "bonus", levels: [[5000, 20], [40000, 50], [80000, 70], [125000, 80]], endsOn: "2026-12-31", raisedLimit: 400000, source: lounge }],
    past: [{ endedOn: "2024-03-31", label: "Mar 2024", offer: "Bonus", price: 148 }],
  },
  hyatt: {
    price: 260, min: 3000, step: 1000,
    limits: [{ points: 110000, period: "year", bonusCounts: false, source: hyatt }],
    rule: "You must have been a member for 60 days.",
    source: hyatt, deals: [],
    past: [
      { endedOn: "2026-12-21", offer: "20% off", price: 208 },
      { endedOn: "2026-10-05", offer: "20% off", price: 208 },
      { endedOn: "2026-07-27", offer: "20% bonus", price: 217 },
    ],
  },
  marriott: {
    price: 125, min: 1000, step: 1000,
    limits: [{ points: 150000, period: "year", bonusCounts: false, source: marriott }],
    rule: "New members wait 30 days with some activity, or a year without.",
    source: marriott, deals: [],
    past: [
      { endedOn: "2026-12-07", offer: "45% bonus", price: 86 },
      { endedOn: "2026-11-23", offer: "55% bonus", price: 81 },
      { endedOn: "2026-06-23", offer: "30% bonus", price: 96 },
    ],
  },
  hilton: {
    price: 100, min: 1000, step: 1000,
    limits: [{ points: 160000, period: "year", bonusCounts: false, source: hilton }],
    source: hilton,
    deals: [{
      kind: "bonus", levels: [[3000, 120]], endsOn: "2026-12-31", raisedLimit: 300000, source: hilton,
      note: "Offers differ by account. Another source says the limit is 360,000.",
    }],
    past: [{ endedOn: "2026-11-21", offer: "120% bonus", price: 45 }, { endedOn: "2026-09-25", offer: "100% bonus", price: 50 }],
  },
  ihg: {
    price: 100, min: 1000, step: 1000,
    limits: [{ points: 150000, period: "year", bonusCounts: false, source: ihg }],
    source: ihg, deals: [],
    past: [
      { endedOn: "2026-12-14", offer: "100% bonus", price: 50 },
      { endedOn: "2026-11-15", offer: "100% bonus", price: 50 },
      { endedOn: "2026-10-01", offer: "100% bonus", price: 50 },
    ],
  },
  wyndham: {
    price: 130, min: 1000, step: 1000,
    limits: [{ points: 200000, period: "deal", bonusCounts: false, source: lounge }],
    source: lounge,
    deals: [{ kind: "bonus", levels: [[3000, 100]], endsOn: "2026-12-31", source: lounge, note: "Some accounts see 80% or 90% instead." }],
    past: [],
  },
  citi: {
    price: 250, min: 1000, step: 1000,
    limits: [{
      points: 100000, period: "year", bonusCounts: false, note: "This figure is from 2018, so check it with Citi.",
      source: frequentMiler("buy-miles-via-thankyou-rewards/"),
    }],
    rule: "You buy by phone, and need some Citi points already. Points you buy expire at the end of the next year.",
    source: upgraded("credit-cards/citi-thankyou-points-faqs/"), deals: [], past: [],
  },
  chase: { notSold: "We found no way to buy these." },
  amex: { notSold: "Amex stopped selling points on Dec 30, 2023.", source: frequentMiler("buy-miles-via-amex-membership-rewards/") },
  "capital-one": { notSold: "We found no way to buy these." },
  bilt: { notSold: "We found no way to buy these." },
};

/** The program's prices, or null when it doesn't sell points or isn't on the list. */
export function listingOf(programId: string): Listing | null {
  const entry = Object.hasOwn(PRICE_LIST, programId) ? PRICE_LIST[programId]! : null;
  return entry && "price" in entry ? entry : null;
}
