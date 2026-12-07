import { expect, test } from "@playwright/test";

const bookingId = "merchant-checkout-test";
const merchantLink = "https://dpayment-euat.payway.com.kh/checkout-test";
const automaticLink = "https://khqrpay.dev/pay/abcdefghijklmnopqrstuvwxyz012345";
const booking = {
  id: bookingId,
  renter_id: "renter",
  tenant_id: "demo-shop",
  bike_id: "demo-scooter",
  start_at: "2030-01-02T02:00:00Z",
  end_at: "2030-01-03T02:00:00Z",
  expires_at: "2030-01-01T02:00:00Z",
  payment_method: "merchant_link",
  rental_minor: 850,
  deposit_minor: 3000,
  currency: "USD",
  snapshot: {
    name: "Vespa LX 150", branch: "Riverside pickup", address: "Phnom Penh", terms: "Helmet included.",
  },
};

for (const automatic of [false, true]) {
test(`${automatic ? "KHQRPay" : "Merchant link"} displays the riel quote and updates to confirmed`, async ({ page }) => {
  await page.clock.install();
  const method = automatic ? "khqr" : "merchant_link";
  const link = automatic ? automaticLink : merchantLink;
  const checkout = {
    reference: "fixture", method, state: automatic ? "pending" : "manual", checkout_url: link,
    gateway: automatic ? "khqrpay" : "payway",
    qr_string: automatic ? "00020101021229330016fixture" : null,
    provider_expires_at: automatic ? new Date(Date.now() + 180_000).toISOString() : null,
    settlement_minor: 34510, settlement_currency: "KHR", exchange_rate: 4060,
    exchange_rate_date: "2026-11-27",
  };
  let checkoutReady = false;
  let shopVerified = false;
  await page.route("**/api/payments/shops/demo-shop/options", route =>
    route.fulfill({ json: { khqr: automatic, khqr_gateway: automatic ? "khqrpay" : null, merchant_link: true } }));
  await page.route("**/api/identity/me", route =>
    route.fulfill({ json: { id: "renter", verified: true, is_admin: false, memberships: [] } }));
  await page.route("**/api/booking/bookings", route => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON().payment_method).toBe(method);
    return route.fulfill({ status: 201, json: { ...booking, payment_method: method, status: "pending" } });
  });
  await page.route(`**/api/booking/bookings/${bookingId}/inspections`, route => route.fulfill({ json: [] }));
  await page.route(`**/api/booking/bookings/${bookingId}`, route =>
    route.fulfill({ json: { ...booking, payment_method: method, status: shopVerified ? "confirmed" : "pending" } }));
  await page.route(`**/api/payments/bookings/${bookingId}/checkout`, route => {
    expect(route.request().method()).toBe("POST");
    checkoutReady = true;
    return route.fulfill({
      json: checkout,
    });
  });
  await page.route(`**/api/payments/bookings/${bookingId}`, route =>
    route.fulfill({ json: {
      currency: "USD",
      rental_due_minor: shopVerified ? 0 : 850,
      rental_paid_minor: shopVerified ? 850 : 0,
      deposit_required_minor: 3000,
      deposit_held_minor: 0,
      receipts: [],
      attempt: checkoutReady ? {
        ...checkout, state: shopVerified ? "confirmed" : checkout.state,
        checkout_url: shopVerified ? null : link,
      } : null,
    } }));

  await page.goto("/listings/demo-scooter");
  await page.getByLabel("Payment method").selectOption(method);
  await page.getByRole("button", { name: "Reserve bike" }).click();
  await expect(page.getByText("Amount to pay")).toContainText("34,510");
  await expect(page.getByText("Amount to pay")).toContainText("KHR");
  await expect(page.getByText("Rate fixed at checkout")).toContainText("4,060");
  const checkoutLabel = automatic ? "Open KHQR checkout" : "Open ABA checkout";
  await expect(page.getByRole("link", { name: checkoutLabel })).toHaveAttribute("href", link);
  if (automatic) {
    await expect(page.getByRole("img", { name: "Scan this KHQR with your banking app" })).toBeVisible();
    await expect(page.getByText("Waiting for payment confirmation.")).toBeVisible();
    await expect(page.getByRole("timer")).toHaveText(/^[0-3]:\d{2}$/);
    await page.clock.fastForward(181_000);
    await expect(page.getByText(/This KHQR checkout has expired/)).toBeVisible();
    await expect(page.getByRole("img", { name: "Scan this KHQR with your banking app" })).toHaveCount(0);
  } else {
    await expect(page.getByText(/Waiting for the shop to verify your payment/)).toBeVisible();
  }

  shopVerified = true;
  await expect(page.getByText("Payment confirmed.", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: checkoutLabel })).toHaveCount(0);
});
}
