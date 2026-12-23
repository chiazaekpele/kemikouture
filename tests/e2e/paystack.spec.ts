import { expect, test } from "@playwright/test";
import { signUp } from "./helpers";

// Real Paystack checkout with test keys and Paystack's test card. Opt in with
// PAYSTACK_E2E=1 against a server running PAYMENT_PROVIDER=paystack.
test.skip(!process.env.PAYSTACK_E2E, "Set PAYSTACK_E2E=1 to run against Paystack test mode");

test("buys a dress through Paystack test mode", async ({ page }) => {
  test.setTimeout(240_000);
  await signUp(page, "/products/satin-slip-dress");
  await page.getByRole("group", { name: /^Size/ }).locator("[role=radio]:not([aria-label*='sold out'])").first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("dialog", { name: "Added to bag" }).getByRole("link", { name: "Checkout" }).click();
  await page.getByLabel("Phone").fill("08012345678");
  await page.getByLabel("Street address").fill("12 Sample Street");
  await page.getByLabel("City / town").fill("Ikeja");
  await page.getByRole("combobox", { name: /^State/ }).selectOption("Lagos");
  await page.getByLabel("Local government area").selectOption("Ikeja");
  await page.getByRole("radio", { name: /^Ikeja/ }).check();
  await page.getByRole("button", { name: "Pay securely" }).click();
  await page.waitForURL(/paystack\.(com|co)/, { timeout: 60_000 });
  await page.getByText("Pay with Card").click();
  // Paystack test mode lists outcomes to simulate; choose a successful card.
  await page.getByText("Success", { exact: true }).click();
  await page.getByRole("button", { name: /^Pay NGN/ }).click();

  // Back on Kemikouture, the confirmation verifies the payment with Paystack itself,
  // so it confirms even before (or without) the webhook arriving.
  await page.waitForURL(/\/checkout\/confirmation\//, { timeout: 90_000 });
  await expect(page.getByText("Payment confirmed")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Order MR\d{2}-[0-9A-Z]{6} is confirmed/)).toBeVisible();
});
