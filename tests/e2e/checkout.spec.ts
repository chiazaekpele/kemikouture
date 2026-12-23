import { expect, test, type Page } from "@playwright/test";
import { signUp as signUpHelper } from "./helpers";

// Full purchase journey with the development test payment provider.
// Uses the seeded "Sample Dress B" (sizes S/M/L, one colour).

async function signUp(page: Page) {
  return signUpHelper(page, "/products/sample-dress-b");
}

async function addSizeToBagAndCheckout(page: Page) {
  // First size that isn't sold out.
  await page.getByRole("group", { name: /^Size/ }).locator("[role=radio]:not([aria-label*='sold out'])").first().click();
  await expect(page.getByText(/In stock|Only \d+ left/)).toBeVisible();
  await page.getByRole("button", { name: "Add to bag" }).click();
  const panel = page.getByRole("dialog", { name: "Added to bag" });
  await expect(panel).toBeVisible();
  await panel.getByRole("link", { name: "Checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/);
}

async function fillAddressAndPay(page: Page) {
  // Filled in from the sign-up profile.
  await expect(page.getByLabel("Phone")).toHaveValue("08012345678");
  await expect(page.getByLabel("City / town")).toHaveValue("Ikeja");
  await expect(page.getByRole("combobox", { name: /^State/ })).toHaveValue("Lagos");
  await page.getByLabel("Phone").fill("08012345678");
  await page.getByLabel("Street address").fill("12 Sample Street");
  await page.getByLabel("City / town").fill("Ikeja");
  await page.getByRole("combobox", { name: /^State/ }).selectOption("Lagos");
  // Lagos delivery is priced by local government area (₦4,000 to start).
  await expect(page.getByText("Choose your local government area to see delivery options.")).toBeVisible();
  await page.getByLabel("Local government area").selectOption("Ikeja");
  await page.getByRole("radio", { name: /^Ikeja/ }).check();
  await expect(page.getByRole("radio", { name: /^Ikeja/ })).toBeChecked();
  await page.getByRole("button", { name: "Pay securely" }).click();
  // Starting checkout reserves stock in a transaction; allow for a slow database link.
  await expect(page.getByRole("heading", { name: "Simulated payment" })).toBeVisible({ timeout: 30_000 });
}

test("guest signs up, buys a dress and sees the confirmation", async ({ page }) => {
  await signUp(page);
  await addSizeToBagAndCheckout(page);
  await fillAddressAndPay(page);

  await page.getByRole("button", { name: "Pay successfully" }).click();
  await expect(page.getByText("Payment confirmed")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(/Order MR\d{2}-[0-9A-Z]{6} is confirmed/)).toBeVisible();

  // Purchased items leave the bag.
  await page.goto("/cart");
  await expect(page.getByText("Your bag is empty.")).toBeVisible();
});

test("declined card cancels the order and keeps the bag", async ({ page }) => {
  await signUp(page);
  await addSizeToBagAndCheckout(page);
  await fillAddressAndPay(page);

  await page.getByRole("button", { name: "Card declined" }).click();
  await expect(page.getByText("Your payment didn’t go through.")).toBeVisible({ timeout: 30_000 });
  await page.getByRole("link", { name: "Return to bag" }).click();
  await expect(page.getByRole("heading", { name: "Your bag" })).toBeVisible();
  // Role queries skip routes Next.js keeps hidden for back-navigation.
  await expect(page.getByRole("link", { name: "Sample Dress B — not for sale" }).first()).toBeVisible();
});

test("signed-out shopper is asked to sign in at checkout", async ({ page }) => {
  await page.goto("/products/sample-skirt-a");
  await page.getByRole("radio", { name: "M", exact: true }).click();
  await page.getByRole("radio", { name: "Indigo" }).click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("dialog", { name: "Added to bag" }).getByRole("link", { name: "View bag" }).click();
  await expect(page.getByRole("link", { name: "Sign in to checkout" })).toBeVisible();
});
