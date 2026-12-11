import { randomInt, randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const password = "MotoKh-demo-2026";
const format = (date: Date) => date.toISOString().slice(0, 10) + "T09:00";

async function login(page: Page, email: string) {
  await page.goto("/account");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: email })).toBeVisible();
}

async function examples(page: Page, odo: number) {
  await page.getByLabel("Fuel (%)").fill("80");
  await page.getByLabel("Odometer (km)").fill(String(odo));
  await page.getByLabel("Accessories").fill("Helmet");
  await page.getByLabel("Condition notes").fill("Synthetic browser inspection");
}

test("renter cash reservation, shop cash and inspections, and authenticated return receipt", async ({ page, browser }) => {
  await login(page, "renter@example.test");
  await page.goto("/listings/demo-scooter");
  const date = new Date(Date.now() + randomInt(65, 5000) * 86400000);
  const pickup = format(date);
  date.setUTCDate(date.getUTCDate() + 1);
  await page.getByLabel("Pickup", { exact: true }).fill(pickup);
  await page.getByLabel("Return", { exact: true }).fill(format(date));
  await page.getByRole("button", { name: "Reserve bike" }).click();
  await expect(page).toHaveURL(/\/rentals\/[a-f0-9]{32}$/);
  const rental = new URL(page.url()).pathname;
  await expect(page.getByText("Confirmed", { exact: true })).toBeVisible();
  await expect(page.getByText("Cash at pickup", { exact: true })).toBeVisible();
  expect((await page.request.post("/api/booking/bookings" + rental.replace("/rentals", "") + "/cancel", {
    headers: { Origin: "https://invalid.example.test" }, data: {},
  })).status()).toBe(403);

  const operator = await browser.newContext();
  const shop = await operator.newPage();
  await login(shop, "owner@example.test");
  await shop.goto("/shop");
  await shop.getByLabel("Current shop").selectOption({ label: "Mekong Moto" });
  await shop.locator(`a[href="${rental}?shop=1"]`).click();
  await shop.getByText("Record a payment or adjustment", { exact: true }).click();
  await shop.getByLabel("Amount (USD)").fill("4.00");
  await shop.getByLabel("Receipt reference").fill(`BROWSER-${randomUUID()}`);
  await shop.getByRole("button", { name: "Save payment record" }).click();
  await expect(shop.getByText("Payment record saved.")).toBeVisible();

  await examples(shop, 5000);
  await shop.getByRole("button", { name: "Record pickup" }).click();
  await expect(shop.getByText("Picked up", { exact: true })).toBeVisible();
  await examples(shop, 5006);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAwAAAAICAIAAABChommAAAAFElEQVR4nGPUrIpgIASYCKoY9ooAKooBC1Qf8vsAAAAASUVORK5CYII=", "base64");
  await shop.getByLabel("Evidence photos").setInputFiles({ name: "return.png", mimeType: "image/png", buffer: png });
  await shop.getByRole("button", { name: "Record return" }).click();
  await expect(shop.getByText("Returned", { exact: true })).toBeVisible();
  await expect(shop.locator("dl").filter({ hasText: "Rental due" })).toContainText("$4.50");
  await operator.close();

  await page.goto(rental);
  await page.getByRole("link", { name: "View return receipt" }).click();
  await expect(page.getByRole("heading", { name: "Return receipt" })).toBeVisible();
  await expect(page.getByAltText("Inspection photo 1")).toBeVisible();
  await expect.poll(async () => page.getByAltText("Inspection photo 1").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  const anonymous = await browser.newContext();
  const receipt = await anonymous.request.get(`/api/booking/bookings${rental.replace("/rentals", "")}/receipt`);
  expect(receipt.status()).toBe(401);
  await anonymous.close();
});

test("mobile navigation, Khmer preferences, themes and minimal mode", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Ride Cambodia on two wheels." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Find a ride" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Vespa LX 150", exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("marketplace-mobile.png"), fullPage: true });
  await page.getByLabel("Display preferences").click();
  await page.getByLabel("Theme", { exact: true }).selectOption("dark");
  await page.getByLabel("Display mode", { exact: true }).selectOption("minimal");
  await page.getByLabel("Language", { exact: true }).selectOption("km");
  await expect(page.locator("html")).toHaveAttribute("lang", "km");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveAttribute("data-mode", "minimal");
  await expect(page.getByRole("heading", { name: "ស្វែងរកម៉ូតូ និងកង់" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "minimal");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("link", { name: "ការជួលរបស់ខ្ញុំ" })).toBeVisible();
});
