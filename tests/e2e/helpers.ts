import { expect, type Page } from "@playwright/test";

export const PASSWORD = "E2e-Password-123";

export async function signUp(page: Page, redirectTo = "/account") {
  const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const email = `e2e+${id}@example.com`;
  await page.goto(`/auth/sign-up?redirectTo=${encodeURIComponent(redirectTo)}`);
  await page.getByLabel("Full name").fill("E2E Shopper");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Phone number").fill("08012345678");
  await page.locator("select[name=state]").selectOption("Lagos");
  await page.locator("select[name=lga]").selectOption("Ikeja");
  await page.getByLabel("Delivery address").fill("12 Allen Avenue");
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(new RegExp(redirectTo.replace(/[?]/g, "\\?")), { timeout: 30_000 });
  return email;
}

export async function signIn(page: Page, email: string, redirectTo = "/account") {
  await page.goto(`/auth/sign-in?redirectTo=${encodeURIComponent(redirectTo)}`);
  await page.getByLabel("Email address").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

export const ORDER_NUMBER = /KK\d{2}-[0-9A-Z]{6}/;

/** Adds the first in-stock size of the seeded Satin slip dress and places the order (bank transfer). */
export async function placeTransferOrder(page: Page) {
  await page.goto("/products/satin-slip-dress");
  await page.getByRole("group", { name: /^Size/ }).locator("[role=radio]:not([aria-label*='sold out'])").first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("status", { name: "Added to bag" }).getByRole("link", { name: "Checkout" }).click();
  await expect(page).toHaveURL(/\/checkout$/, { timeout: 30_000 });
  // Sign-up saves the address; a brand-new address form only shows without one.
  if (await page.getByLabel("Street address").isVisible()) await page.getByLabel("Street address").fill("12 Allen Avenue");
  await page.getByRole("radio", { name: /Lagos delivery/ }).check();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Pay by bank transfer" })).toBeVisible({ timeout: 30_000 });
  const text = await page.getByText(ORDER_NUMBER).first().innerText();
  return text.match(ORDER_NUMBER)![0];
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

/**
 * Fills in the transfer reference and, when uploads are on, a receipt
 * screenshot, then sends them. The test receipt is deleted from Cloudinary
 * straight away (only that one file: real receipts share the account).
 */
export async function sendTransferDetails(page: Page, reference: string) {
  await page.getByLabel("Transfer reference").fill(reference);
  const file = page.locator("input[type=file]");
  let receipt = "";
  if (await file.count()) {
    await file.setInputFiles("public/placeholders/plum-button-cardigan-640.webp");
    await expect(page.locator("input[name=receiptImageId]")).not.toHaveValue("", { timeout: 60_000 });
    receipt = await page.locator("input[name=receiptImageId]").inputValue();
  }
  await page.getByRole("button", { name: "I’ve paid. Send my details" }).click();
  await expect(page.getByRole("heading", { name: "Now send it to us on WhatsApp." })).toBeVisible({ timeout: 30_000 });
  if (receipt) await deleteCloudinaryImage(receipt);
}

/** Places a bank-transfer order for the Satin slip dress and sends a reference, leaving it for the owner to confirm. */
export async function buyDress(page: Page) {
  const orderNumber = await placeTransferOrder(page);
  await sendTransferDetails(page, `E2E${Date.now()}`);
  return orderNumber;
}

/** Signs up a fresh user, makes them the Owner and signs in at the admin's own entrance. */
export async function signInAsOwner(page: Page) {
  const email = await signUp(page, "/account");
  await grantOwner(email);
  await page.goto("/admin/sign-in");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 60_000 });
  return email;
}

/** Test-only: removes the photos a test uploaded (Cloudinary is shared with real stock, so never leave test files behind). */
export async function deleteCloudinaryFolder(prefix: string) {
  loadEnv({ path: ".env.local" });
  const { NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret || !prefix.startsWith("kemikouture/")) return;
  await fetch(`https://api.cloudinary.com/v1_1/${cloud}/resources/image/upload?prefix=${encodeURIComponent(prefix)}`, {
    method: "DELETE",
    headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}` },
  });
}

/** Test-only: deletes one uploaded image by its public id (never a folder of real uploads). */
export async function deleteCloudinaryImage(publicId: string) {
  loadEnv({ path: ".env.local" });
  const { NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: cloud, CLOUDINARY_API_KEY: key, CLOUDINARY_API_SECRET: secret } = process.env;
  if (!cloud || !key || !secret || !publicId.startsWith("kemikouture/")) return;
  await fetch(`https://api.cloudinary.com/v1_1/${cloud}/resources/image/upload?public_ids[]=${encodeURIComponent(publicId)}`, {
    method: "DELETE",
    headers: { Authorization: `Basic ${Buffer.from(`${key}:${secret}`).toString("base64")}` },
  });
}
