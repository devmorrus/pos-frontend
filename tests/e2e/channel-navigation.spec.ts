import { expect, test } from "@playwright/test";
import { mockOutlets, ownerSession, seedAuthSession } from "./fixtures/morrus";

test("menu Channel disembunyikan meskipun pengguna punya izin", async ({ page }) => {
  await seedAuthSession(page, {
    ...ownerSession,
    permissions: [...ownerSession.permissions, "channel_settlement.manage"],
  });
  await mockOutlets(page);
  await page.goto("/profile/change-password");

  const sidebar = page.getByRole("complementary");
  await expect(sidebar.getByRole("button", { name: "Penjualan", exact: true })).toBeVisible();
  await expect(sidebar.getByRole("button", { name: "Channel", exact: true })).toHaveCount(0);
  await expect(sidebar.locator('a[href="/channel-accounts"], a[href="/channel-settlements"], a[href="/gobiz"]')).toHaveCount(0);
});
