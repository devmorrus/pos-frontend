import { expect, test } from "@playwright/test";
import { adminSession, mockJson, mockOutlets, ownerSession, seedAuthSession } from "./fixtures/morrus";

for (const session of [ownerSession, adminSession]) {
  test(`${session.role}: shortcut membuka analisis tanpa mengirim permintaan AI`, async ({ page }) => {
    await seedAuthSession(page, session);
    await mockOutlets(page);
    const analysisRequests: string[] = [];
    page.on("request", (request) => {
      if (request.url().includes("/api/analytics/analysis")) analysisRequests.push(request.method());
    });
    await page.goto("/dashboard");
    const shortcut = page.getByRole("link", { name: "Buka Analisis AI", exact: true });
    await expect(shortcut).toBeVisible();
    await expect(shortcut.locator("span")).toBeVisible();
    await expect(shortcut).toHaveAttribute("href", "/analytics/ai");
    await page.getByRole("button", { name: "Laporan", exact: true }).click();
    await expect(page.getByRole("link", { name: "Rekap Penjualan", exact: true })).toBeVisible();
    await expect(page.getByRole("complementary").getByRole("link", { name: "Analisis AI", exact: true })).toHaveCount(0);
    const selectedOutlet = "0d594cfd-989f-47d7-a83e-a2a7f03c934e";
    await page.locator("header select").selectOption(selectedOutlet);
    await shortcut.focus();
    await expect(shortcut).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/analytics\/ai$/);
    await expect(page.getByRole("heading", { name: "Analisis AI", exact: true })).toBeVisible();
    await expect(page.getByLabel("Outlet", { exact: true })).toHaveValue(selectedOutlet);
    await expect(shortcut).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Analisis AI", exact: true })).toHaveCount(0);
    expect(analysisRequests).toEqual([]);
    await page.goBack();
    await expect(shortcut).toBeVisible();
  });
}

test("mobile: ikon tetap di kanan bawah saat scroll dan tidak menutupi konten terakhir", async ({ page }) => {
  await seedAuthSession(page, ownerSession);
  await mockOutlets(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/profile/change-password");
  const shortcut = page.getByRole("link", { name: "Buka Analisis AI", exact: true });
  await expect(shortcut).toBeVisible();
  await expect(shortcut.locator("span")).toBeHidden();
  const initial = await shortcut.boundingBox();
  expect(initial).not.toBeNull();
  expect(initial!.width).toBe(56);
  expect(initial!.height).toBe(56);
  expect(initial!.x + initial!.width).toBeLessThanOrEqual(390 - 16);
  expect(initial!.y + initial!.height).toBeLessThanOrEqual(844 - 16);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const afterScroll = await shortcut.boundingBox();
  expect(afterScroll).toEqual(initial);
  const content = await page.locator("main > :last-child").boundingBox();
  expect(content).not.toBeNull();
  expect(content!.y + content!.height).toBeLessThanOrEqual(afterScroll!.y);
  await shortcut.click();
  await expect(page).toHaveURL(/\/analytics\/ai$/);
  await expect(shortcut).toHaveCount(0);
});

for (const role of ["Kasir", "KepalaCabang", "Gudang", "Keuangan"]) {
  test(`${role}: shortcut AI tidak tersedia meskipun punya izin laporan`, async ({ page }) => {
    await seedAuthSession(page, { ...adminSession, role });
    await mockOutlets(page);
    await page.goto("/profile/change-password");
    await expect(page.getByRole("heading", { name: "Dashboard Operasional", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Buka Analisis AI", exact: true })).toHaveCount(0);
    await page.goto("/analytics/ai");
    await expect(page.getByRole("heading", { name: "Akses dibatasi", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Buat Analisis" })).toHaveCount(0);
  });
}

test("guest tidak mendapat shortcut AI", async ({ page }) => {
  await page.goto("/signin");
  await expect(page.getByRole("button", { name: "Masuk ke MorrusPOS" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Buka Analisis AI", exact: true })).toHaveCount(0);
});

test("shortcut tidak mengganggu layar transaksi POS", async ({ page }) => {
  await seedAuthSession(page, adminSession);
  await mockOutlets(page);
  await mockJson(page, /\/api\/cashier-sessions\/current(\?.*)?$/, {
    id: "session-1", outletId: adminSession.outletId, outletName: "Outlet Utama",
    userId: adminSession.userId, userName: adminSession.name,
    openingTime: "2026-12-08T00:00:00Z", closingTime: null, openingCash: 100000,
    expectedCash: 100000, actualCash: null, variance: null, status: "Open",
    totalCashReceived: 0, totalPettyCashExpenses: 0, paymentsSummary: {},
  });
  await page.goto("/cashier/session");
  await page.getByRole("button", { name: "Buka POS", exact: true }).click();
  await expect(page.getByRole("link", { name: "Kelola Sesi", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/pos$/);
  await expect(page.getByRole("link", { name: "Buka Analisis AI", exact: true })).toHaveCount(0);
});
