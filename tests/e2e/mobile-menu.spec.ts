import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

test("phone menu drops a sheet with every page and closes on navigation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  const menu = page.locator("#mobile-menu");
  for (const name of ["This drop", "Shop all", "Our story", "Wishlist", "Contact"]) {
    await expect(menu.getByRole("link", { name, exact: true })).toBeInViewport();
  }
  // A sheet under the header, not a full-screen takeover.
  const box = await menu.boundingBox();
  expect(box!.height).toBeLessThan(844 * 0.85);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await page.getByRole("button", { name: "Menu" }).click();
  await menu.getByRole("link", { name: "Our story", exact: true }).click();
  await expect(page).toHaveURL(/\/our-story$/);
  await expect(menu).toHaveCount(0);
});
