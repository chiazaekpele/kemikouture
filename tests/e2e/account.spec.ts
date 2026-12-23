import { expect, test } from "@playwright/test";
import { config } from "dotenv";
config({ path: ".env.local" });
import { buyDress, signIn, signUp } from "./helpers";

test("a purchase appears in order history with a tracking timeline", async ({ page }) => {
  await signUp(page, "/shop");
  const orderNumber = await buyDress(page);

  await page.goto("/account/orders");
  await page.getByRole("link", { name: new RegExp(orderNumber) }).click();
  await expect(page.getByRole("heading", { name: orderNumber })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Processing (done)")).toBeAttached();
  await expect(page.getByText("In transit (not yet)")).toBeAttached();
  // The checkout address was saved to the account.
  await page.goto("/account/profile");
  await expect(page.getByText("12 Sample Street").first()).toBeVisible({ timeout: 30_000 });
});

test("saving while signed out completes after sign-in", async ({ page, context }) => {
  const email = await signUp(page, "/account");
  await context.clearCookies();

  await page.goto("/products/ribbed-crop-top");
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in/, { timeout: 30_000 });
  await page.getByLabel("Username").fill(email);
  await page.getByLabel("Password").fill("E2e-Password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("button", { name: "In your wishlist" })).toBeVisible({ timeout: 30_000 });

  await page.goto("/wishlist");
  await expect(page.getByRole("link", { name: /Ribbed crop top/ }).first()).toBeVisible({ timeout: 30_000 });
});

test("addresses can be added, made default and deleted", async ({ page }) => {
  await signUp(page, "/account/profile");
  await page.getByRole("button", { name: "Add an address" }).click();
  await page.getByLabel("Label (optional)").fill("Office");
  await page.getByLabel("Recipient name").fill("E2E Shopper");
  await page.getByLabel("Phone").last().fill("08011112222");
  await page.getByLabel("Street address").fill("1 Office Road");
  await page.getByLabel("City / town").fill("Abuja");
  await page.getByRole("combobox", { name: /^State/ }).selectOption("FCT - Abuja");
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByText("1 Office Road")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("Default")).toBeVisible();

  page.on("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("No saved addresses yet.")).toBeVisible({ timeout: 30_000 });
});

test("account deletion removes access", async ({ page }) => {
  const email = await signUp(page, "/account/profile");
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/account=deleted/, { timeout: 30_000 });

  // Signed out after deletion.
  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth\/sign-in/, { timeout: 30_000 });

  // The login itself is removed via the Neon API, which needs NEON_API_KEY.
  test.skip(!process.env.NEON_API_KEY, "NEON_API_KEY not set: login removal not testable");
  await signIn(page, email);
  await expect(page.getByRole("alert").filter({ hasText: /don’t match/ })).toBeVisible({ timeout: 30_000 });
});
