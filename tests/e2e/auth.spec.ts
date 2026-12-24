import { expect, test } from "@playwright/test";
import { PASSWORD, signUp } from "./helpers";

test("auth pages stand apart from the shop chrome", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
});

test("customer signs up, can't reuse the email, and signs back in", async ({ page, context }) => {
  const email = await signUp(page, "/account");

  // A second account with the same email is refused.
  await context.clearCookies();
  await page.goto("/auth/sign-up");
  await page.getByLabel("Full name").fill("Someone Else");
  await page.getByLabel("Email address").fill(email.toUpperCase());
  await page.getByLabel("Phone number").fill("08012345678");
  await page.locator("select[name=state]").selectOption("Oyo");
  await page.locator("select[name=lga]").selectOption({ index: 1 });
  await page.getByLabel("Delivery address").fill("2 Ring Road");
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("An account with this email already exists. Sign in instead.")).toBeVisible({ timeout: 30_000 });

  await page.goto("/auth/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.locator("input[name=password]").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That email and password don’t match. Please try again.")).toBeVisible({ timeout: 30_000 });

  // What they typed survives the error, so only the password needs re-entering.
  await expect(page.getByLabel("Email address")).toHaveValue(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL((u) => u.pathname === "/account", { timeout: 30_000 });
});
