import { expect, test } from "@playwright/test";
import { buyDress, grantOwner, resetSiteCopy, signUp } from "./helpers";

// Multi-step owner journeys: allow for a slow link to the database.
test.describe.configure({ timeout: 300_000 });

test("non-owners can't see the admin", async ({ page }) => {
  await signUp(page, "/account");
  await page.goto("/admin");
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
  const ownerEmail = await signUp(owner, "/account");
  await grantOwner(ownerEmail);
  await owner.goto(`/admin/orders/${orderNumber}`);
  await expect(owner.getByRole("heading", { name: orderNumber })).toBeVisible({ timeout: 60_000 });

  await owner.getByRole("button", { name: "Mark as confirmed" }).click();
  await expect(owner.getByRole("button", { name: "Mark as in transit" })).toBeVisible({ timeout: 60_000 });
  await owner.getByLabel("Courier").first().fill("Test Courier");
  await owner.getByLabel("Tracking number").first().fill("TRK123");
  await owner.getByRole("button", { name: "Mark as in transit" }).click();
  await expect(owner.getByRole("button", { name: "Mark as delivered" })).toBeVisible({ timeout: 60_000 });
  await owner.getByRole("button", { name: "Mark as delivered" }).click();
  await expect(owner.getByText("Delivered").first()).toBeVisible({ timeout: 60_000 });

  // Partial refund.
  owner.on("dialog", (d) => d.accept());
  await owner.getByLabel("Amount (₦)").fill("1000");
  await owner.locator('input[name="reason"]').fill("Goodwill credit");
  await owner.getByRole("button", { name: "Issue refund" }).click();
  await expect(owner.getByText("Refund issued.")).toBeVisible({ timeout: 60_000 });
  await owner.reload();
  await expect(owner.getByText(/₦1,000 · succeeded/)).toBeVisible({ timeout: 60_000 });

  // Customer sees the journey and courier.
  await customer.goto(`/account/orders/${orderNumber}`);
  await expect(customer.getByText("Delivered (done)")).toBeAttached({ timeout: 60_000 });
  await expect(customer.getByText("TRK123")).toBeVisible();

  await customerCtx.close();
  await ownerCtx.close();
});

test("owner creates, stocks and publishes a product", async ({ page }) => {
  const email = await signUp(page, "/account");
  await grantOwner(email);
  const name = `Sample E2E Wrap ${Date.now()}`;

  await page.goto("/admin/products/new");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Price (₦)", { exact: true }).fill("15000");
  await page.getByRole("button", { name: "Create product" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible({ timeout: 60_000 });

  // Sizes, then a colour: every combination appears under Quantities by itself.
  await page.getByLabel("Option", { exact: true }).fill("Size");
  await page.getByLabel("Choices, separated by commas").fill("S, M");
  await page.getByRole("button", { name: "Add", exact: true }).last().click();
  await expect(page.getByRole("button", { name: "Remove M" })).toBeVisible({ timeout: 60_000 });
  await page.getByLabel("Another option").fill("Colour");
  await page.getByLabel("Choices, separated by commas").fill("Wine");
  await page.getByRole("button", { name: "Add", exact: true }).last().click();
  await expect(page.getByRole("spinbutton", { name: "Quantity in stock, M / Wine" })).toBeVisible({ timeout: 60_000 });

  await page.getByRole("spinbutton", { name: "Quantity in stock, S / Wine" }).fill("3");
  await page.getByRole("button", { name: "Save quantities" }).click();
  await expect(page.getByText("Running low: 3 left")).toBeVisible({ timeout: 60_000 });

  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByRole("link", { name: /View in shop/ })).toBeVisible({ timeout: 60_000 });
  const href = await page.getByRole("link", { name: /View in shop/ }).getAttribute("href");

  await page.goto(href!);
  await expect(page.getByRole("heading", { name })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("radio", { name: "S", exact: true }).click();
  await expect(page.getByText("In stock").or(page.getByText(/Only \d+ left/))).toBeVisible();

  // Tidy up: archive the test product.
  await page.goBack();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
});

test("owner edits the banner and hero words in Site content", async ({ page }) => {
  const email = await signUp(page, "/account");
  await grantOwner(email);
  const stamp = Date.now();
  try {
    await page.goto("/admin/content");
    await page.getByLabel("Banner text").fill(`E2E BANNER ${stamp}`);
    await page.getByRole("textbox", { name: "Headline", exact: true }).fill(`E2E headline ${stamp}`);
    await page.getByRole("button", { name: "Save site content" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved.", { timeout: 60_000 });

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: `E2E headline ${stamp}` })).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("region", { name: "Announcement" })).toContainText(`E2E BANNER ${stamp}`);
  } finally {
    await resetSiteCopy();
  }
});

test("owner writes Our story in chapters", async ({ page }) => {
  const email = await signUp(page, "/account");
  await grantOwner(email);
  const stamp = Date.now();
  try {
    await page.goto("/admin/content");
    await page.getByRole("textbox", { name: "Opening", exact: true }).fill(`E2E opening ${stamp}`);
    await page.getByRole("button", { name: "Add a chapter" }).click();
    const chapter = page.getByRole("group", { name: /^Chapter/ }).last();
    await chapter.getByLabel("Layout").selectOption({ label: "Wine band" });
    await chapter.getByLabel("Small label above the title").fill("The hands behind each piece");
    await chapter.getByLabel("Chapter title").fill(`E2E chapter ${stamp}`);
    await chapter.getByLabel("Short line under the title").fill("A short lead.");
    await chapter.getByRole("textbox", { name: "Text", exact: true }).fill("First paragraph.\n\nSecond paragraph.");
    await chapter.getByRole("button", { name: "Add a point" }).click();
    await chapter.getByLabel("Point 1 title").fill("Bold presence");
    await chapter.getByLabel("Point 1 text").fill("Expressive without trying too hard.");
    await page.getByRole("button", { name: "Save site content" }).click();
    await expect(page.getByRole("status")).toHaveText("Saved.", { timeout: 60_000 });

    // The old address still works and lands on the renamed page.
    await page.goto("/about");
    await expect(page).toHaveURL(/\/our-story$/);
    await expect(page.getByText(`E2E opening ${stamp}`)).toBeVisible({ timeout: 60_000 });
    const section = page.getByRole("region", { name: `E2E chapter ${stamp}` });
    await expect(section.getByText("The hands behind each piece")).toBeVisible();
    await expect(section.getByText("A short lead.")).toBeVisible();
    await expect(section.getByText("Second paragraph.")).toBeVisible();
    await expect(section.getByRole("heading", { level: 3, name: "Bold presence" })).toBeVisible();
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
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("E2e-Password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That email and password don’t match an admin account.")).toBeVisible({ timeout: 60_000 });
  await page.goto("/account");
  await expect(page).toHaveURL(/\/auth\/sign-in/, { timeout: 60_000 });

  // Once they're made Owner, the same login gets in, and signing out returns here.
  await grantOwner(email);
  await page.goto("/admin/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("E2e-Password-123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/sign-in/, { timeout: 60_000 });
});

test("admin sections open from a slide-in menu", async ({ page }) => {
  const email = await signUp(page, "/account");
  await grantOwner(email);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible({ timeout: 60_000 });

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

test("owner prices delivery by Lagos LGA and by state", async ({ page }) => {
  await grantOwner(await signUp(page, "/account"));
  await page.goto("/admin/delivery");
  // Every Lagos LGA starts at ₦4,000.
  await expect(page.getByRole("textbox", { name: "Delivery price, Eti-Osa" })).toHaveValue("4000", { timeout: 60_000 });

  const ogun = page.getByRole("textbox", { name: "Delivery price, Ogun" });
  await ogun.fill("6500");
  const states = page.locator("form").filter({ has: ogun });
  await states.getByRole("button", { name: "Save prices" }).click();
  await expect(states.getByRole("status")).toHaveText("Saved.", { timeout: 60_000 });

  // A customer in Ogun now sees that price at checkout.
  await page.goto("/products/satin-slip-dress");
  await page.getByRole("group", { name: /^Size/ }).locator("[role=radio]:not([aria-label*='sold out'])").first().click();
  await page.getByRole("button", { name: "Add to bag" }).click();
  await page.getByRole("dialog", { name: "Added to bag" }).getByRole("link", { name: "Checkout" }).click();
  await page.getByRole("combobox", { name: /^State/ }).selectOption("Ogun");
  await expect(page.getByRole("radio", { name: /^Ogun/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("₦6,500").first()).toBeVisible();

  // Tidy up: stop offering Ogun again.
  await page.goto("/admin/delivery");
  await page.getByRole("textbox", { name: "Delivery price, Ogun" }).fill("");
  await states.getByRole("button", { name: "Save prices" }).click();
  await expect(states.getByRole("status")).toHaveText("Saved.", { timeout: 60_000 });
});
