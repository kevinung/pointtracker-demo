import { expect, test, type Page } from "@playwright/test";

const tab = (page: Page, name: string) => page.getByRole("navigation").getByRole("link", { name }).click();
const answer = (page: Page) => page.getByRole("region", { name: "The answer" });

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("the examples show each kind of answer", async ({ page }) => {
  for (const [name, text] of [
    ["Good flight", "$61 better than paying cash"],
    ["Poor hotel deal", "$33 worse than paying cash"],
    ["Not enough points", "You don't have enough points for this yet."],
    ["Close call", "About even"],
    ["High fees", "Pay cash"],
  ] as const) {
    await page.getByRole("button", { name }).click();
    await expect(answer(page)).toContainText(text);
  }
});

test("book, undo, book again, reload, then start over", async ({ page }) => {
  await page.getByRole("button", { name: "I booked it" }).click();
  await expect(answer(page)).toContainText("Saved as booked, and your balances are updated.");
  await expect(page.getByText("You have 16,000 points left.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("You have 41,000 points.")).toBeVisible();
  await page.getByRole("button", { name: "I booked it" }).click();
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

test("updates a balance and adds a program", async ({ page }) => {
  await tab(page, "Balances");
  await expect(page.getByText("Expires in 43 days")).toBeVisible();
  await page.getByRole("link", { name: /IHG One Rewards/ }).click();
  await page.getByLabel("Points you have now").fill("42,000");
  await page.getByRole("button", { name: "Save balance" }).click();
  await expect(page.getByText("Balance saved.")).toBeVisible();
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
  page.on("request", (request) => { if (!/^(http:\/\/localhost|data:)/.test(request.url())) outside.push(request.url()); });
  for (const [path, heading] of [["/", "Is it worth it?"], ["/balances", "Your points"], ["/balances/american", "American AAdvantage"], ["/balances/add", "Add a program"], ["/history", "Past checks"], ["/nope", "Page not found"]] as const) {
    await page.goto(`/#${path}`);
    await page.reload();
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  expect(outside).toEqual([]);
});
