import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

const tab = (page: Page, name: string) => page.getByRole("navigation", { name: "Main" }).getByRole("link", { name }).click();
const answer = (page: Page) => page.getByRole("region", { name: "The answer" });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the examples show each kind of answer", async ({ page }) => {
  for (const [name, text] of [
    ["Good flight", "$61 better than paying cash"],
    ["Poor hotel deal", "$33 worse than paying cash"],
    ["Not enough points", "You're 15,000 points short. Buying them costs $390.00"],
    ["Buy the rest", "$158 better than paying cash"],
    ["Close call", "About even"],
    ["High fees", "Pay cash"],
  ] as const) {
    await page.getByRole("button", { name }).click();
    await expect(answer(page)).toContainText(text);
  }
});

test("book, undo, book again, reload, then start over", async ({ page }) => {
  await page.getByRole("button", { name: "I booked it with points" }).click();
  await expect(answer(page)).toContainText("Saved as booked with points, and your balances are updated.");
  await expect(page.getByText("You have 16,000 points left.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("You have 41,000 points.")).toBeVisible();
  await page.getByRole("button", { name: "I booked it with points" }).click();
  await tab(page, "History");
  await expect(page.getByText("$253 ahead")).toBeVisible();
  await tab(page, "Balances");
  await page.getByRole("link", { name: /American AAdvantage/ }).click();
  await expect(page.getByText("Undone: Flight to Seattle")).toHaveCount(1);
  await page.reload();
  await expect(page.getByText("Booked: Flight to Seattle")).toHaveCount(2);

  await page.getByRole("button", { name: "Start over" }).click();
  await expect(page.getByText("You have 41,000 points.")).toBeVisible();
  await tab(page, "History");
  await expect(page.getByText("$191 ahead")).toBeVisible();
  await page.getByRole("button", { name: "Booked with cash" }).click();
  await expect(page.getByRole("listitem")).toContainText("Flight to Phoenix");
});

test("your own check, with your own value and a typo", async ({ page }) => {
  await page.getByLabel("Cash price", { exact: true }).fill("abc");
  await expect(page.getByText("Enter an amount like 450 or 450.00.")).toBeVisible();
  await page.getByLabel("Cash price", { exact: true }).fill("500");
  await expect(page.getByRole("button", { name: "Good flight" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Adjust cents per point" }).click();
  const box = page.getByLabel("What American points are worth to you");
  await expect(box).toBeFocused();
  await box.fill("2.50");
  await box.press("Enter");
  await expect(answer(page)).toContainText("your own value");
  await expect(answer(page)).toContainText("Not worth it");
});

test("buys the missing points, then books with them", async ({ page }) => {
  await page.getByRole("button", { name: "Buy the rest" }).click();
  await page.getByRole("button", { name: "I bought the points" }).click();
  await page.getByRole("button", { name: "Save purchase" }).click();
  await expect(page.getByText("88,000 points added to your Hilton balance.")).toBeVisible();
  await page.getByRole("button", { name: "I booked it with points" }).click();
  await expect(page.getByText("You have 0 points left.")).toBeVisible();
  await tab(page, "Buy");
  await page.getByRole("link", { name: "Purchases" }).click();
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("button", { name: /^Undo the/ }).first().click();
  await expect(page.getByRole("listitem")).toHaveCount(1);
});

test("shows deals with sample dates, and takes one of your own", async ({ page }) => {
  await tab(page, "Buy");
  await expect(page.getByText("These offers are from December 2026, with their end dates moved.")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(7);
  await expect(page.getByRole("article").filter({ hasText: "Hilton" })).toContainText("in 3 days");
  await page.getByRole("button", { name: "Add a deal" }).click();
  await page.getByLabel("Program", { exact: true }).selectOption({ label: "World of Hyatt" });
  await page.getByLabel("When you buy at least").fill("3,000");
  await page.getByLabel("Bonus, in percent").fill("25");
  await page.getByLabel("Last day").fill("2099-01-01");
  await page.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByRole("heading", { name: "Buy Hyatt points" })).toBeVisible();
  await expect(page.getByText("Saved. Prices now use your offer.")).toBeVisible();
  await expect(page).toHaveURL(/#\/buy\/hyatt$/);
  await page.getByRole("link", { name: "Check a booking" }).click();
  await expect(page.getByLabel("Points program")).toHaveValue("hyatt");
  await expect(answer(page)).toContainText("Enter the two prices");
});

test("converts bank points, by card and with a bonus", async ({ page }) => {
  await tab(page, "Balances");
  await expect(page.getByText(/40% more from Chase to Virgin Atlantic ends/)).toBeVisible();
  await page.getByRole("link", { name: "See bonuses" }).click();
  await expect(page.getByRole("article")).toHaveCount(3);
  await page.getByRole("article").first().getByRole("link", { name: "See all your Virgin Atlantic points" }).click();
  await expect(answer(page)).toContainText("Virgin Atlantic points");
  await expect(page.getByText("40% bonus")).toBeVisible();
  await page.getByLabel("Program", { exact: true }).selectOption({ label: "World of Hyatt" });
  await expect(answer(page)).toContainText("70,500 Hyatt points");
  await page.getByLabel("Your Chase card").selectOption({ label: "Sapphire Reserve (personal or business)" });
  await expect(answer(page)).toContainText("91,000 Hyatt points");
  await page.reload();
  await expect(answer(page)).toContainText("91,000 Hyatt points");
  await page.getByText("About these rates").click();
  await page.getByText("License", { exact: true }).click();
  await expect(page.getByText("Copyright (c) 2026 Michael Borohovski")).toBeVisible();
});

test("exports past checks, then imports balances and undoes them", async ({ page }) => {
  await tab(page, "Balances");
  await page.getByRole("link", { name: "Import or export" }).click();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download past checks" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^pointtracker-past-checks-\d{4}-\d\d-\d\d\.csv$/);
  expect(await readFile(await download.path(), "utf8")).toContain("United MileagePlus,Booked with cash,Flight to Phoenix,139.00,5.60,14000");

  await page.getByLabel("CSV file", { exact: true }).setInputFiles({ name: "points.csv", mimeType: "text/csv", buffer: Buffer.from("Program,Points\nHyatt,12000\nDelta,7000\n") });
  await expect(page.getByText("9,000 → 12,000")).toBeVisible();
  await page.getByRole("button", { name: "Import 2 balances" }).click();
  await expect(page.getByText("2 balances imported.")).toBeVisible();
  await page.getByRole("button", { name: "Undo points.csv" }).click();
  await expect(page.getByText("Everything is back to how it was before this import.")).toBeVisible();
  await tab(page, "Balances");
  await expect(page.getByRole("link", { name: /World of Hyatt/ })).toContainText("9,000 points");
});

test("updates a balance and adds a program", async ({ page }) => {
  await tab(page, "Balances");
  const ihg = page.getByRole("link", { name: /IHG One Rewards/ });
  await expect(ihg).toContainText(/Expires in about 4\d days/);
  await ihg.click();
  await page.getByLabel("Points you have now").fill("42,000");
  await page.getByRole("button", { name: "Save balance" }).click();
  await expect(page.getByText("Balance saved.")).toBeVisible();
  await page.getByLabel("I have IHG elite status").check();
  await expect(page.getByText("Doesn't expire", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Back to balances" }).click();
  await page.getByRole("link", { name: "Add a program" }).click();
  await page.getByLabel("Program", { exact: true }).selectOption({ label: "Something else" });
  await page.getByLabel("Program name").fill("Corner Cafe");
  await page.getByLabel("Points you have now").fill("500");
  await page.getByLabel("What a point is worth to you").fill("1");
  await page.getByRole("button", { name: "Add program" }).click();
  await expect(page.getByRole("link", { name: /Corner Cafe/ })).toContainText("$5.00");
});

test("fits the screen and asks nothing of other sites", async ({ page }) => {
  const outside: string[] = [];
  const errors: string[] = [];
  page.on("request", (request) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(request.url())) outside.push(request.url()); });
  page.on("pageerror", (error) => errors.push(error.message));
  for (const [path, heading] of [
    ["/", "Is it worth it?"], ["/balances", "Your points"], ["/balances/american", "American AAdvantage"], ["/balances/add", "Add a program"],
    ["/balances/import", "Import and export"], ["/convert", "What do you have in this program?"], ["/convert/bonuses", "Transfer bonuses"],
    ["/buy", "Purchase opportunities"], ["/buy/programs", "What can you buy?"], ["/buy/purchases", "Your purchases"], ["/buy/united", "Buy United points"],
    ["/history", "Past checks"], ["/nope", "Page not found"], ["/balances/delta", "Page not found"],
  ] as const) {
    await page.goto(`/#${path}`);
    await page.reload();
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});
