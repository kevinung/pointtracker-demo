# PointTracker demo

Is that flight worth 25,000 points, or should you pay cash? PointTracker answers in dollars, with cents per point underneath.

This is a demo. You can try every screen with made-up balances and bookings.

![The "worth it?" check, showing that a flight is $61 better on points than in cash](docs/worth-it.png)

## Try it

**[Open the demo](https://kevinung.github.io/pointtracker-demo/)** in your browser. There's nothing to install or sign in to.

## Run it yourself

You need [Node.js](https://nodejs.org) 22.12 or newer.

```
npm ci
npm run dev
```

Then open the address it prints. `npm run build` makes the whole demo as one file, `dist/index.html`, which also opens with a double-click.

## What you can do

- **Worth it?:** Pick an example, or enter a cash price and a points price of your own. If you're short on points, it checks whether buying the rest still beats cash. Save it as booked with points, booked with cash, or not booked.
- **Balances:** See what your points are worth and when they expire, update a balance, set your own value per point, or add a program.
- **Convert:** See what your bank points would become in an airline or hotel program, and whether a transfer bonus makes it worth it.
- **Buy:** See what programs charge for points, which deals beat what the points are worth to you, and how many you can still buy.
- **History:** Look back at what you booked, and how far ahead of cash you are.
- **Import and export:** Bring in balances or past checks from a CSV file, with a preview and an undo, or download your own.

"Start over" brings the sample data back.

## How the answer is worked out

```
better than cash by = cash price - cash still due - value of points you'd have earned - points used × what a point is worth to you
```

Anything within 5% of the cash price counts as about even. The math is in [src/lib/valuation.ts](src/lib/valuation.ts), with [conversions](src/lib/conversion.ts) and [buying points](src/lib/buying.ts) next to it.

## Good to know

- There is no server, account or tracking. What you enter stays in your browser's storage.
- The starting point values are [Frequent Miler's Reasonable Redemption Values](https://frequentmiler.com/rrv/), read on December 31, 2026. They will go out of date.
- **The dates of bonuses and deals are samples.** The offers are real ones from December 2026. The demo moves their end dates so there is always something to see. Don't buy or convert points based on them.
- Conversion rates and bonuses are from the [Travel Hacking Toolkit](https://github.com/borski/travel-hacking-toolkit), copyright (c) 2026 Michael Borohovski, under the [MIT License](src/lib/toolkit-license.ts). The rates were checked on December 8, 2026.
- Prices for buying points were checked on January 1, 2027. Each one names its source in [src/lib/price-list.ts](src/lib/price-list.ts).
- Expiration rules were checked on December 31, 2026, and link to their source.
- Program names belong to their owners. This demo isn't connected to, or endorsed by, any loyalty program, Frequent Miler or the other sites it names.
- The typeface is [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), under the SIL Open Font License.

## Checks

`npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` followed by `npm run test:e2e`. GitHub runs them all on every change.
