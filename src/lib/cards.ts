import type { Card } from "./conversion";

/** The banks whose rates depend on the card, and the choices. Each list runs from the best rate to the worst. */
export const CARDS: Record<string, [card: Card, name: string][]> = {
  chase: [
    ["", "Not sure"],
    ["top", "Sapphire Reserve (personal or business)"],
    ["mid", "Sapphire Preferred, Ink Business Preferred or Ink Plus"],
    ["basic", "Only Freedom, Ink Cash or Ink Unlimited"],
  ],
  citi: [
    ["", "Not sure"],
    ["top", "Strata Elite, Strata Premier or Prestige"],
    ["basic", "Strata, Double Cash or Custom Cash"],
  ],
};
