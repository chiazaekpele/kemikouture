import { expect, type Page } from "@playwright/test";

export async function signUp(page: Page, redirectTo = "/account") {
  const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const email = `e2e+${id}@example.com`;
  await page.goto(`/auth/sign-up?redirectTo=${encodeURIComponent(redirectTo)}`);
  await page.getByLabel("Full name").fill("E2E Shopper");
  await page.getByLabel("Username").fill(`e2e_${id}`);
  await page.getByLabel("Phone number").fill("08012345678");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("combobox", { name: /^State/ }).selectOption("Lagos");
  await page.getByLabel("City / town").fill("Ikeja");
  await page.getByLabel("Password").fill("E2e-Password-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(new RegExp(redirectTo.replace(/[?]/g, "\\?")), { timeout: 30_000 });
  return email;
}

/** Signs in with a username (or, for older accounts, an email). */
export async function signIn(page: Page, identifier: string, redirectTo = "/account") {
  await page.goto(`/auth/sign-in?redirectTo=${encodeURIComponent(redirectTo)}`);
  await page.getByLabel("Username").fill(identifier);
  await page.getByLabel("Password").fill("E2e-Password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Buys the first in-stock size of the seeded Satin slip dress with the test provider. */
export async function buyDress(page: Page) {
  await page.goto("/products/satin-slip-dress");
  await page.getByRole("group", { name: /^Size/ }).locator("[role=radio]:not([aria-label*='sold out'])").first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("dialog", { name: "Added to bag" }).getByRole("link", { name: "Checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/, { timeout: 30_000 });
  await page.getByLabel("Phone").fill("08012345678");
  await page.getByLabel("Street address").fill("12 Sample Street");
  await page.getByLabel("City / town").fill("Ikeja");
  await page.getByRole("combobox", { name: /^State/ }).selectOption("Lagos");
  await page.getByLabel("Local government area").selectOption("Ikeja");
  await page.getByRole("radio", { name: /^Ikeja/ }).check();
  await page.getByRole("button", { name: "Pay securely" }).click();
  await expect(page.getByRole("heading", { name: "Simulated payment" })).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Pay successfully" }).click();
  await expect(page.getByText("Payment confirmed")).toBeVisible({ timeout: 30_000 });
  const text = await page.getByText(/Order MR\d{2}-[0-9A-Z]{6} is confirmed/).innerText();
  return text.match(/MR\d{2}-[0-9A-Z]{6}/)![0];
}

import { config as loadEnv } from "dotenv";
import pg from "pg";

/** Test-only: makes a signed-up user the Owner (same as `npm run admin:grant`). */
export async function grantOwner(email: string) {
  loadEnv({ path: ".env.local" });
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query(`SELECT id FROM neon_auth."user" WHERE lower(email) = lower($1)`, [email]);
    if (!rows[0]) throw new Error(`No auth user ${email}`);
    await client.query(
      `INSERT INTO "StaffMember" (id, "authUserId", role, "isActive", "createdAt", "updatedAt")
       VALUES ($1, $2, 'OWNER', true, now(), now())
       ON CONFLICT ("authUserId") DO UPDATE SET role = 'OWNER', "isActive" = true`,
      [`s${Date.now()}`, rows[0].id],
    );
  } finally {
    await client.end();
  }
}

/** Test-only: drops edited site copy so the dev site goes back to the founder's defaults. */
export async function resetSiteCopy() {
  loadEnv({ path: ".env.local" });
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    await client.query(`DELETE FROM "SiteSetting" WHERE key = 'copy'`);
  } finally {
    await client.end();
  }
}
