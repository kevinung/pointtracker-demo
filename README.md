# PointTracker demo

Is that flight worth 25,000 points, or should you pay cash? PointTracker answers in dollars, with cents per point underneath.

This is a demo of its first version. You can try every screen with made-up balances and bookings.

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

- **Worth it?:** Pick an example, or enter a cash price and a points price of your own. Mark it as booked or skipped.
- **Balances:** See what your points are worth, update a balance, set your own value per point, or add a program.
- **History:** Look back at what you booked or skipped, and how far ahead of cash you are.

"Start over" brings the sample data back.

## How the answer is worked out

```
better than cash by = cash price - cash still due - value of points you'd have earned - points used × what a point is worth to you
```

Anything within 5% of the cash price counts as about even. The math is in [src/lib/valuation.ts](src/lib/valuation.ts).

## Good to know

- There is no server, account or tracking. What you enter stays in your browser's storage.
- The starting point values are [Frequent Miler's Reasonable Redemption Values](https://frequentmiler.com/rrv/), read on December 31, 2026. They will go out of date.
- Program names belong to their owners. This demo isn't connected to, or endorsed by, any loyalty program or Frequent Miler.
- The typeface is [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk), under the SIL Open Font License.

## Checks

`npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` followed by `npm run test:e2e`. GitHub runs them all on every change.
