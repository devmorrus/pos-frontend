import { expect, test } from "@playwright/test";
import { adminSession, mockJson, mockOutlets, ownerSession, seedAuthSession } from "./fixtures/morrus";

const summary = {
  outletId: null,
  currency: "IDR",
  timeZone: "UTC",
  current: {
    startDate: "2026-02-01", endDate: "2026-02-02",
    metrics: { grossRevenue: 50000, totalDiscount: 0, totalRefund: 0, netRevenue: 50000, transactionCount: 1, netQty: 1, costOfGoodsSold: 20000, grossProfit: 30000, grossMarginPercentage: 60, averageOrderValue: 50000, totalTax: 0, totalServiceCharge: 0 },
    topProducts: [], categories: [], outlets: [], notices: [],
  },
  previous: {
    startDate: "2026-01-30", endDate: "2026-01-31",
    metrics: { grossRevenue: 40000, totalDiscount: 0, totalRefund: 0, netRevenue: 40000, transactionCount: 1, netQty: 1, costOfGoodsSold: 20000, grossProfit: 20000, grossMarginPercentage: 50, averageOrderValue: 40000, totalTax: 0, totalServiceCharge: 0 },
    topProducts: [], categories: [], outlets: [], notices: [],
  },
  comparison: { netRevenue: { difference: 10000, percentageChange: 25 }, transactionCount: { difference: 0, percentageChange: 0 }, costOfGoodsSold: { difference: 0, percentageChange: 0 }, grossProfit: { difference: 10000, percentageChange: 50 }, grossMarginPercentagePointChange: 10 },
  dataLimitations: [{ code: "EXCHANGES_EXCLUDED", message: "Exchange diabaikan." }],
};

const generated = {
  status: "generated", generatedAt: "2026-02-02T00:00:00Z", model: "test-model", analytics: summary,
  summary: { text: "Penjualan bersih meningkat pada periode ini.", evidence: [{ path: "current.metrics.netRevenue", value: 50000 }] },
  highlights: [{ text: "Laba kotor tercatat positif.", evidence: [{ path: "current.metrics.grossProfit", value: 30000 }] }],
  recommendations: [{ action: "Tinjau performa produk.", reason: "Gunakan data penjualan sebagai dasar pemeriksaan.", evidence: [{ path: "current.metrics.netRevenue", value: 50000 }] }],
};

async function setup(page: Parameters<typeof seedAuthSession>[0]) {
  await seedAuthSession(page, ownerSession);
  await mockOutlets(page);
  await mockJson(page, "**/api/analytics/analysis", generated, { method: "POST" });
}

test.describe("AI analytics", () => {
  test("Owner dapat membuat analisis manual dan melihat evidence", async ({ page }) => {
    await setup(page);
    await page.goto("/analytics/ai");
    await expect(page.getByRole("heading", { name: "Analisis AI", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Buat Analisis" })).toBeVisible();
    await page.getByRole("button", { name: "Buat Analisis" }).click();
    await expect(page.getByText("Penjualan bersih meningkat pada periode ini.")).toBeVisible();
    await expect(page.getByText(/current\.metrics\.netRevenue:.*50\.000/).first()).toBeVisible();
    await expect(page.getByText("EXCHANGES_EXCLUDED: Exchange diabaikan.")).toBeVisible();
    await expect(page.getByText("Tinjau performa produk.")).toBeVisible();
  });

  test("empty result tidak menampilkan rekomendasi AI", async ({ page }) => {
    await setup(page);
    await mockJson(page, "**/api/analytics/analysis", { ...generated, status: "no_activity", model: null, summary: { text: "Tidak ada penjualan atau refund pada periode terpilih.", evidence: [] }, highlights: [], recommendations: [] }, { method: "POST" });
    await page.goto("/analytics/ai");
    await page.getByRole("button", { name: "Buat Analisis" }).click();
    await expect(page.getByText("Tidak ada penjualan atau refund pada periode terpilih.")).toBeVisible();
    await expect(page.getByText("Belum ada rekomendasi. Periksa catatan data di atas.")).toBeVisible();
  });

  test("evidence memakai satuan uang, persen, poin persentase, dan jumlah yang benar", async ({ page }) => {
    await setup(page);
    const cases = [
      { path: "comparison.netRevenue.percentageChange", value: -5.074, expected: "-5,07%" },
      { path: "comparison.transactionCount.percentageChange", value: 0, expected: "0%" },
      { path: "current.metrics.grossMarginPercentage", value: 55.28, expected: "55,28%" },
      { path: "previous.categories[0].contributionPercentage", value: 25.5, expected: "25,5%" },
      { path: "comparison.grossMarginPercentagePointChange", value: -1.25, expected: "-1,25 poin persentase" },
      { path: "current.metrics.transactionCount", value: 730, expected: "730" },
      { path: "comparison.transactionCount.difference", value: -12, expected: "-12" },
      { path: "current.topProducts[0].netQty", value: 12.5, expected: "12,5" },
      { path: "previous.outlets[0].transactionCount", value: 0, expected: "0" },
      { path: "current.metrics.netRevenue", value: 51114300, expected: "Rp 51.114.300" },
      { path: "comparison.netRevenue.difference", value: -2728000, expected: "-Rp 2.728.000" },
      { path: "current.topProducts[0].costOfGoodsSold", value: 20000, expected: "Rp 20.000" },
    ];
    await mockJson(page, "**/api/analytics/analysis", {
      ...generated,
      summary: { ...generated.summary, evidence: cases.slice(0, 5) },
      highlights: [{ ...generated.highlights[0], evidence: cases.slice(5, 9) }],
      recommendations: [{ ...generated.recommendations[0], evidence: cases.slice(9) }],
    }, { method: "POST" });
    await page.goto("/analytics/ai");
    await page.getByRole("button", { name: "Buat Analisis" }).click();
    for (const item of cases) {
      await expect(page.getByText(`${item.path}: ${item.expected}`, { exact: true })).toBeVisible();
    }
  });

  test("Admin dapat membuka halaman, role lain tidak melihat menu", async ({ page }) => {
    await seedAuthSession(page, adminSession);
    await mockOutlets(page);
    await page.goto("/analytics/ai");
    await expect(page.getByRole("heading", { name: "Analisis AI", exact: true })).toBeVisible();

    await seedAuthSession(page, { ...adminSession, role: "Kasir" });
    await page.goto("/dashboard");
    await expect(page.getByRole("link", { name: "Analisis AI" })).toHaveCount(0);
  });
});
