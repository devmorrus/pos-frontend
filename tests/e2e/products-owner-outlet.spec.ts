import { expect, test } from "@playwright/test";
import {
  mockCategories,
  mockOutlets,
  mockProducts,
  ownerSession,
  seedAuthSession,
} from "./fixtures/morrus";

test.describe("Owner products flow", () => {
  test("owner melihat produk dari outlet aktif default", async ({ page }) => {
    await seedAuthSession(page, ownerSession);
    await mockOutlets(page);
    await mockCategories(page);
    await mockProducts(page);

    await page.goto("/products");

    await expect(page).toHaveURL(/\/products$/);
    await expect(page.locator("select").first()).toHaveValue("8bba5427-017e-40fb-886f-5e4c6c9a3809");

    await expect(page.getByText("Nasi Goreng")).toBeVisible();
    await expect(page.getByText("SKU-001")).toBeVisible();
    await expect(page.getByText("porsi")).toBeVisible();
  });
});
