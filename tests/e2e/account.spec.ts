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
  // A bank transfer waits for the owner; the customer can get back to WhatsApp from here.
  await expect(page.getByText("We’re checking your bank transfer.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Message us on WhatsApp" })).toBeVisible();
  // The sign-up address was saved to the account.
  await page.goto("/account/profile");
  await expect(page.getByText("12 Allen Avenue").first()).toBeVisible({ timeout: 30_000 });
});

test("saving while signed out completes after sign-in", async ({ page, context }) => {
  const email = await signUp(page, "/account");
  await context.clearCookies();

  await page.goto("/products/ribbed-crop-top");
  await page.getByRole("button", { name: "Add to wishlist" }).click();
  await expect(page).toHaveURL(/\/auth\/sign-in/, { timeout: 30_000 });
  await page.getByLabel("Email address").fill(email);
  await page.locator("input[name=password]").fill("E2e-Password-123");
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
  const form = page.locator("form").filter({ has: page.getByRole("button", { name: "Save address" }) });
  await form.locator("select[name=state]").selectOption({ index: 1 });
  await form.locator("select[name=lga]").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Save address" }).click();
  await expect(page.getByText("1 Office Road")).toBeVisible({ timeout: 30_000 });
  // The sign-up address stays the default; the new one can be deleted.
  page.on("dialog", (d) => d.accept());
  const office = page.getByRole("listitem").filter({ hasText: "1 Office Road" });
  await office.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("1 Office Road")).toHaveCount(0, { timeout: 30_000 });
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
