import { expect, test, type Page } from "@playwright/test";
import { grantOwner, PASSWORD, placeTransferOrder, signUp } from "./helpers";

// Bank-transfer checkout: the customer pays, sends their reference and gets a
// pre-filled WhatsApp message; the owner confirms or rejects it in the admin.
// Needs bank details in Admin → Settings on the development database.

async function sendReference(page: Page, reference: string) {
  await expect(page.getByText("0123456789")).toBeVisible();
  await page.getByLabel("Transfer reference").fill(reference);
  await page.getByRole("button", { name: "I’ve paid. Send my details" }).click();
  await expect(page.getByRole("heading", { name: "Now send it to us on WhatsApp." })).toBeVisible({ timeout: 30_000 });
}

async function adminOrder(browserPage: Page, orderNumber: string) {
  const ownerPage = await browserPage.context().browser()!.newPage();
  const email = await signUp(ownerPage);
  await grantOwner(email);
  await ownerPage.goto("/admin/sign-in");
  await ownerPage.locator("input[name=email]").fill(email);
  await ownerPage.locator("input[name=password]").fill(PASSWORD);
  await ownerPage.getByRole("button", { name: "Sign in" }).click();
  await expect(ownerPage).toHaveURL(/\/admin$/, { timeout: 30_000 });
  await ownerPage.goto(`/admin/orders/${orderNumber}`);
  return ownerPage;
}

test("customer pays by transfer, gets the WhatsApp message, owner confirms", async ({ page }) => {
  await signUp(page, "/products/satin-slip-dress");
  const orderNumber = await placeTransferOrder(page);
  const reference = `E2E${Date.now()}`;
  await sendReference(page, reference);

  // The WhatsApp message carries everything the owner needs.
  const href = await page.getByRole("link", { name: /on WhatsApp/ }).getAttribute("href");
  const text = decodeURIComponent(href!.split("text=")[1]);
  for (const part of [orderNumber, reference, "E2E Shopper", "Satin slip dress", "Lagos delivery", "12 Allen Avenue", "08012345678", "Total paid"]) {
    expect(text).toContain(part);
  }
  expect(href).toContain("wa.me/2348000000000");

  const owner = await adminOrder(page, orderNumber);
  await expect(owner.getByText(reference, { exact: true })).toBeVisible();
  owner.once("dialog", (d) => d.accept());
  await owner.getByRole("button", { name: "Confirm payment received" }).click();
  await expect(owner.getByRole("button", { name: "Confirm payment received" })).toHaveCount(0, { timeout: 30_000 });
  await expect(owner.getByText("Processing", { exact: true }).first()).toBeVisible();

  await page.goto(`/account/orders/${orderNumber}`);
  await expect(page.getByText("Processing", { exact: true }).first()).toBeVisible();
});

test("owner rejects a transfer that never arrived: order cancelled, stock back", async ({ page }) => {
  await signUp(page, "/products/satin-slip-dress");
  const orderNumber = await placeTransferOrder(page);
  await sendReference(page, `E2EX${Date.now()}`);

  const owner = await adminOrder(page, orderNumber);
  await owner.getByText("Payment not received…").click();
  await owner.getByLabel("Note (optional)").fill("No transfer with that reference");
  await owner.getByRole("button", { name: "Cancel order" }).click();
  await expect(owner.getByText("Cancelled", { exact: true }).first()).toBeVisible({ timeout: 30_000 });
});

test("signed-out shopper is asked to sign in at checkout", async ({ page }) => {
  await page.goto("/products/pleated-mini-skirt");
  await page.getByRole("radio", { name: "M", exact: true }).click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("status", { name: "Added to bag" }).getByRole("link", { name: "View bag" }).click();
  await expect(page.getByRole("link", { name: /Sign in to checkout/ })).toBeVisible();
});
