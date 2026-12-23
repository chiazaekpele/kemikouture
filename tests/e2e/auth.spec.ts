import { expect, test } from "@playwright/test";

const password = "E2e-Password-123";

async function fillSignUp(page: import("@playwright/test").Page, username: string, email: string) {
  await page.goto("/auth/sign-up");
  await page.getByLabel("Full name").fill("E2E Username Shopper");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Phone number").fill("0813 956 3816");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("combobox", { name: /^State/ }).selectOption("Oyo");
  await page.getByLabel("City / town").fill("Ibadan");
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
}

test("auth pages stand apart from the shop chrome", async ({ page }) => {
  await page.goto("/auth/sign-in");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("contentinfo")).toHaveCount(0);
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /google/i })).toHaveCount(0);
});

test("customer signs up with a profile and signs back in with their username", async ({ page, context }) => {
  const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const username = `Ada.${id}`;
  await fillSignUp(page, username, `e2e+u${id}@example.com`);
  await expect(page).toHaveURL(/\/account/, { timeout: 30_000 });

  // A second person can't take the same username, whatever the letter case.
  await context.clearCookies();
  await fillSignUp(page, username.toUpperCase(), `e2e+u${id}b@example.com`);
  await expect(page.getByText("That username is taken. Try another.")).toBeVisible({ timeout: 30_000 });

  await page.goto("/auth/sign-in");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That username and password don’t match. Please try again.")).toBeVisible({ timeout: 30_000 });

  // What they typed survives the error, so only the password needs re-entering.
  await expect(page.getByLabel("Username")).toHaveValue(username);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/account/, { timeout: 30_000 });
});
