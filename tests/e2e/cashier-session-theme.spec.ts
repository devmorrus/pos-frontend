import { expect, test } from "@playwright/test";
import { mockJson, mockOutlets, ownerSession, seedAuthSession } from "./fixtures/morrus";

for (const theme of ["light", "dark"]) {
  for (const active of [false, true]) {
    test(`${theme}: field sesi kasir ${active ? "aktif" : "baru"} terbaca`, async ({ page }) => {
      await seedAuthSession(page, ownerSession);
      await page.addInitScript((value) => localStorage.setItem("theme", value), theme);
      await mockOutlets(page);
      await mockJson(page, /\/api\/cashier-sessions\/current(\?.*)?$/, active ? {
        id: "session-1", outletId: "8bba5427-017e-40fb-886f-5e4c6c9a3809",
        outletName: "Outlet Utama", userId: ownerSession.userId, userName: ownerSession.name,
        openingTime: "2026-12-08T00:00:00Z", closingTime: null, openingCash: 100000,
        expectedCash: 100000, actualCash: null, variance: null, status: "Open",
        totalCashReceived: 0, totalPettyCashExpenses: 0, paymentsSummary: {},
      } : null);
      await mockJson(page, /\/api\/cashier-sessions\/session-1\/petty-cash$/, []);
      await page.goto("/cashier/session");

      const fields = page.locator("main input, main select");
      await expect(fields).toHaveCount(active ? 4 : 2);
      for (const field of await fields.all()) {
        await expect(field).toHaveCSS("background-color", theme === "dark" ? "rgb(12, 17, 29)" : "rgb(255, 255, 255)");
        await expect(field).toHaveCSS("color", theme === "dark" ? "rgb(255, 255, 255)" : "rgb(16, 24, 40)");
      }
      const cash = page.getByLabel(active ? "Kas aktual saat tutup sesi" : "Kas awal");
      await cash.fill("150000");
      await expect(cash).toHaveValue("150000");
    });
  }
}
