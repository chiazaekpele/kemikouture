import { expect, test } from "@playwright/test";
import { buyDress, deleteCloudinaryFolder, grantOwner, PASSWORD, resetSiteCopy, signInAsOwner, signUp } from "./helpers";

// Multi-step owner journeys: allow for a slow link to the database.
test.describe.configure({ timeout: 300_000 });

test("non-owners can't see the admin", async ({ page }) => {
  await signUp(page, "/account");
  await page.goto("/admin");
  // A signed-in customer gets a plain "not found", so the admin's existence isn't revealed.
  await expect(page.getByRole("heading", { name: "This page has moved on." })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "Dashboard" })).toHaveCount(0);
});

test("owner fulfils an order and issues a partial refund", async ({ browser }) => {
  // Customer buys.
  const customerCtx = await browser.newContext();
  const customer = await customerCtx.newPage();
  await signUp(customer, "/shop");
  const orderNumber = await buyDress(customer);

  // Owner fulfils.
  const ownerCtx = await browser.newContext();
  const owner = await ownerCtx.newPage();
  await signInAsOwner(owner);
  await owner.goto(`/admin/orders/${orderNumber}`);
  await expect(owner.getByRole("heading", { name: orderNumber })).toBeVisible({ timeout: 60_000 });

  // The bank transfer arrived.
  owner.on("dialog", (d) => d.accept());
  await owner.getByRole("button", { name: "Confirm payment received" }).click();

  await owner.getByRole("button", { name: "Mark as confirmed" }).click();
  await expect(owner.getByRole("button", { name: "Mark as in transit" })).toBeVisible({ timeout: 60_000 });
  await owner.getByLabel("Courier").first().fill("Test Courier");
  await owner.getByLabel("Tracking number").first().fill("TRK123");
  await owner.getByRole("button", { name: "Mark as in transit" }).click();
  await expect(owner.getByRole("button", { name: "Mark as delivered" })).toBeVisible({ timeout: 60_000 });
  await owner.getByRole("button", { name: "Mark as delivered" }).click();
  await expect(owner.getByText("Delivered").first()).toBeVisible({ timeout: 60_000 });

  // Partial refund, sent back by the owner herself and recorded here.
  await owner.getByLabel("Amount (₦)").fill("1000");
  await owner.locator('input[name="reason"]').fill("Goodwill credit");
  await owner.getByRole("button", { name: "Record refund" }).click();
  await expect(owner.getByText("Refund recorded.")).toBeVisible({ timeout: 60_000 });
  await owner.reload();
  await expect(owner.getByText(/₦1,000 · succeeded/)).toBeVisible({ timeout: 60_000 });

  // Customer sees the journey and courier.
  await customer.goto(`/account/orders/${orderNumber}`);
  await expect(customer.getByText("Delivered (done)")).toBeAttached({ timeout: 60_000 });
  await expect(customer.getByText("TRK123")).toBeVisible();

  await customerCtx.close();
  await ownerCtx.close();
});

test("owner creates a product, uploads a photo and puts it on sale", async ({ page }) => {
  await signInAsOwner(page);
  const name = `E2E Wrap ${Date.now()}`;
  await page.goto("/admin/products/new");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Price (₦)", { exact: true }).fill("15000");
  // Sizes are chips on the new-product form.
  await page.locator("label").filter({ hasText: /^S$/ }).first().click();
  await page.locator("label").filter({ hasText: /^M$/ }).first().click();
  await page.getByRole("button", { name: "Continue: photos & stock" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible({ timeout: 60_000 });
  const productId = page.url().split("/admin/products/")[1];

  try {
    await page.getByRole("spinbutton", { name: "Quantity in stock, S" }).fill("3");
    await page.getByRole("button", { name: "Save quantities" }).click();
    await expect(page.getByText("3 available").first()).toBeVisible({ timeout: 60_000 });

    // No photo yet, so it can't go on sale.
    await expect(page.getByRole("button", { name: "Put it on sale" })).toBeDisabled();
    await page.locator("input[type=file]").first().setInputFiles("public/placeholders/plum-button-cardigan-640.webp");
    await expect(page.getByRole("button", { name: "Put it on sale" })).toBeEnabled({ timeout: 90_000 });
    await page.getByRole("button", { name: "Put it on sale" }).click();
    await expect(page.getByRole("button", { name: "Take it off sale" })).toBeVisible({ timeout: 60_000 });

    // The shop shows the Cloudinary photo.
    const slug = name.toLowerCase().replace(/\s+/g, "-");
    await page.goto(`/products/${slug}`);
    await expect(page.getByRole("heading", { name })).toBeVisible({ timeout: 60_000 });
    await expect(page.locator(`img[src*="res.cloudinary.com"][src*="kemikouture/products/${productId}"]`).first()).toBeVisible({ timeout: 30_000 });

    // Tidy up: archive the test product.
    await page.goto(`/admin/products/${productId}`);
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Archive", exact: true }).click();
  } finally {
    await deleteCloudinaryFolder(`kemikouture/products/${productId}`);
  }
});

test("owner edits the pink tagline in Site content", async ({ page }) => {
  await signInAsOwner(page);
  const stamp = Date.now();
  try {
    await page.goto("/admin/content");
    await page.getByLabel("Pink line beside the cover (under Contents)").fill(`E2E tagline ${stamp}`);
    await page.getByRole("button", { name: "Save site content" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved.", { timeout: 60_000 });

    await page.goto("/");
    await expect(page.getByText(`E2E tagline ${stamp}`)).toBeVisible({ timeout: 60_000 });
  } finally {
    await resetSiteCopy();
  }
});

test("owner writes Our story", async ({ page }) => {
  await signInAsOwner(page);
  const stamp = Date.now();
  try {
    await page.goto("/admin/content");
    await page.getByLabel("Title", { exact: true }).fill(`E2E story ${stamp}`);
    await page.getByLabel("Your story").fill(`First paragraph ${stamp}.\n\nSecond paragraph.`);
    await page.getByRole("button", { name: "Save site content" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved.", { timeout: 60_000 });

    await page.goto("/our-story");
    await expect(page.getByRole("heading", { level: 1, name: `E2E story ${stamp}` })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText(`First paragraph ${stamp}.`)).toBeVisible();
    await expect(page.getByText("Second paragraph.")).toBeVisible();
  } finally {
    await resetSiteCopy();
  }
});

test("admin has its own sign-in that only staff can pass", async ({ page, context }) => {
  // Signed out: the admin sends you to its own entrance, with no way to sign up.
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/sign-in/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "Kemikouture admin" })).toBeVisible();
  await expect(page.getByRole("link", { name: /create an account|sign up/i })).toHaveCount(0);

  // A customer account is refused and left signed out.
  const email = await signUp(page, "/account");
  await context.clearCookies();
  await page.goto("/admin/sign-in");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That email and password don’t match an admin account.")).toBeVisible({ timeout: 60_000 });
  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth\/sign-in/, { timeout: 60_000 });

  // Once they're made Owner, the same login gets in, and signing out returns here.
  await grantOwner(email);
  await page.goto("/admin/sign-in");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/sign-in/, { timeout: 60_000 });
});

test("admin sections open from a slide-in menu", async ({ page }) => {
  await signInAsOwner(page);

  const menu = page.getByRole("dialog", { name: "Admin menu" });
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  await page.getByRole("button", { name: "Menu" }).click();
  await menu.getByRole("link", { name: "Orders" }).click();
  await expect(page).toHaveURL(/\/admin\/orders/, { timeout: 60_000 });
  await expect(menu).toBeHidden();
});

test("owner prices delivery by state and the customer sees it at checkout", async ({ page, browser }) => {
  await signInAsOwner(page);
  await page.goto("/admin/delivery");

  const ogun = page.getByRole("textbox", { name: "Delivery price, Ogun" });
  await ogun.fill("6500");
  const states = page.locator("form").filter({ has: ogun });
  await states.getByRole("button", { name: "Save prices" }).click();
  await expect(states.getByRole("status")).toHaveText("Saved.", { timeout: 60_000 });

  // A customer in Ogun (their own browser session: the shop ignores admin sign-ins) sees that price.
  const shopper = await (await browser.newContext()).newPage();
  await signUp(shopper, "/products/satin-slip-dress");
  await shopper.getByRole("group", { name: /^Size/ }).locator("[role=radio]:not([aria-label*='sold out'])").first().click();
  await shopper.getByRole("button", { name: "Add to bag" }).click();
  await shopper.getByRole("status", { name: "Added to bag" }).getByRole("link", { name: "Checkout" }).click();
  await shopper.getByRole("radio", { name: "Use a new address" }).check();
  await shopper.locator("select[name=state]").selectOption("Ogun");
  await shopper.locator("select[name=lga]").selectOption({ index: 1 });
  await expect(shopper.getByRole("radio", { name: /^Ogun/ })).toBeVisible({ timeout: 30_000 });
  await expect(shopper.getByText("₦6,500").first()).toBeVisible();
  await shopper.context().close();

  // Tidy up: stop offering Ogun again.
  await page.goto("/admin/delivery");
  await page.getByRole("textbox", { name: "Delivery price, Ogun" }).fill("");
  await states.getByRole("button", { name: "Save prices" }).click();
  await expect(states.getByRole("status")).toHaveText("Saved.", { timeout: 60_000 });
});
