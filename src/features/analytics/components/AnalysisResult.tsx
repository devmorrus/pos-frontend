import type { AiAnalysis, AiEvidence, AnalyticsNotice, AnalyticsSummary } from "../types/analytics";
import { AppTableShell } from "../../../components/tables";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "../../../components/ui/table";

function number(value: number) {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value);
}

function money(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

function percent(value: number | null) {
  return value === null ? "Tidak tersedia" : `${number(value)}%`;
}

function period(start: string, end: string) {
  const date = (value: string) => new Date(value).toLocaleDateString("id-ID", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
  return `${date(start)} – ${date(end)}`;
}

const metricLabels: Record<string, string> = {
  grossRevenue: "Penjualan sebelum potongan", totalDiscount: "Total diskon", totalRefund: "Total refund",
  netRevenue: "Penjualan bersih", transactionCount: "Jumlah transaksi", netQty: "Jumlah terjual bersih",
  costOfGoodsSold: "Modal barang (HPP)", grossProfit: "Laba kotor", grossMarginPercentage: "Margin kotor",
  averageOrderValue: "Rata-rata nilai transaksi", totalTax: "Pajak", totalServiceCharge: "Biaya layanan",
  contributionPercentage: "Kontribusi penjualan", grossMarginPercentagePointChange: "Perubahan margin kotor",
};

function evidenceLabel(path: string, data: AnalyticsSummary) {
  const [scope, ...fields] = path.split(".");
  const field = fields[fields.length - 1];
  if (scope === "comparison") {
    const metric = metricLabels[fields[0]] ?? "Indikator";
    return field === "percentageChange" ? `Perubahan ${metric.toLowerCase()} (%)`
      : field === "difference" ? `Selisih ${metric.toLowerCase()}` : metric;
  }
  const source = scope === "previous" ? data.previous : data.current;
  const match = /^(topProducts|categories|outlets)\[(\d+)\]$/.exec(fields[0]);
  let subject = "";
  if (match) {
    const index = Number(match[2]);
    if (match[1] === "topProducts") subject = source.topProducts[index]?.productName ?? `Produk urutan ${index + 1}`;
    if (match[1] === "categories") subject = source.categories[index]?.categoryName ?? `Kategori urutan ${index + 1}`;
    if (match[1] === "outlets") subject = source.outlets[index]?.outletName ?? `Cabang urutan ${index + 1}`;
  }
  return `${metricLabels[field] ?? "Angka pendukung"}${subject ? ` · ${subject}` : ""} · ${scope === "previous" ? "periode sebelumnya" : "periode terpilih"}`;
}

function evidenceValue({ path, value }: AiEvidence) {
  const fields = path.split(".");
  const field = fields[fields.length - 1];
  if (field === "grossMarginPercentagePointChange") return `${number(value)} poin persentase`;
  if (["percentageChange", "grossMarginPercentage", "contributionPercentage"].includes(field)) return percent(value);
  const metric = field === "difference" ? fields[fields.length - 2] : field;
  if (["grossRevenue", "totalDiscount", "totalRefund", "netRevenue", "costOfGoodsSold", "grossProfit",
    "averageOrderValue", "totalTax", "totalServiceCharge"].includes(metric)) return money(value);
  return number(value);
}

function Evidence({ evidence, data }: { evidence: AiEvidence[]; data: AnalyticsSummary }) {
  if (!evidence.length) return null;
  return (
    <dl className="mt-3 space-y-2 rounded-xl bg-gray-50 p-3 text-xs dark:bg-gray-950" aria-label="Angka pendukung">
      {evidence.map((item) => (
        <div key={item.path} className="flex flex-wrap justify-between gap-x-4 gap-y-1">
          <dt className="break-words text-gray-600 dark:text-gray-400">{evidenceLabel(item.path, data)}</dt>
          <dd className="font-semibold text-gray-900 dark:text-white">{evidenceValue(item)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Notices({ title, notices }: { title: string; notices: AnalyticsNotice[] }) {
  if (!notices.length) return null;
  return (
    <section className="rounded-2xl border border-warning-200 bg-warning-50 p-4 text-sm text-warning-800 dark:border-warning-500/20 dark:bg-warning-500/10 dark:text-warning-100">
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-2 list-disc space-y-2 pl-5">{notices.map((notice) => <li key={notice.code}>{notice.message}</li>)}</ul>
    </section>
  );
}

const panel = "rounded-3xl border border-gray-200 bg-white p-5 shadow-theme-sm dark:border-gray-800 dark:bg-gray-900 sm:p-6";
const cell = "px-5 py-3 text-right whitespace-nowrap";
const row = "border-b border-gray-100 last:border-0 dark:border-gray-800";

export default function AnalysisResult({ analysis }: { analysis: AiAnalysis }) {
  const data = analysis.analytics;
  const current = data.current.metrics;
  const previous = data.previous.metrics;
  const comparison = data.comparison;
  const hasQualityIssue = analysis.status === "data_quality_issue";
  const products = data.current.topProducts.filter((product) => product.netQty > 0);
  const rows = [
    { label: "Penjualan bersih", current: money(current.netRevenue), previous: money(previous.netRevenue), difference: comparison.netRevenue.difference, change: comparison.netRevenue.percentageChange, isCount: false },
    { label: "Jumlah transaksi", current: number(current.transactionCount), previous: number(previous.transactionCount), difference: comparison.transactionCount.difference, change: comparison.transactionCount.percentageChange, isCount: true },
    { label: "Modal barang (HPP)", current: money(current.costOfGoodsSold), previous: money(previous.costOfGoodsSold), difference: comparison.costOfGoodsSold.difference, change: comparison.costOfGoodsSold.percentageChange, isCount: false },
    { label: "Laba kotor", current: money(current.grossProfit), previous: money(previous.grossProfit), difference: comparison.grossProfit.difference, change: comparison.grossProfit.percentageChange, isCount: false },
  ];

  return (
    <div className="space-y-6 text-gray-900 dark:text-white" aria-live="polite">
      <section className={panel} aria-label="Ringkasan owner">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Ringkasan usaha Anda</h3>
            <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{period(data.current.startDate, data.current.endDate)} · {data.outletId ? data.current.outlets.find((outlet) => outlet.outletId === data.outletId)?.outletName ?? "Outlet terpilih" : "Semua outlet"}</p>
          </div>
          <span className="rounded-lg bg-gray-100 px-3 py-1 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">{hasQualityIssue ? "Data perlu diperiksa" : analysis.status === "no_activity" ? "Tidak ada aktivitas" : "Hasil analisis"}</span>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Penjualan bersih", money(current.netRevenue), "Setelah diskon dan refund; di luar pajak/biaya layanan."],
            ["Laba kotor", money(current.grossProfit), "Penjualan bersih dikurangi modal barang (HPP)."],
            ["Jumlah transaksi", number(current.transactionCount), "Penjualan pada periode ini; refund bukan transaksi baru."],
            ["Margin kotor", percent(current.grossMarginPercentage), "Porsi laba kotor dari penjualan bersih, bukan laba bersih."],
          ].map(([label, value, hint]) => (
            <div key={label} className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-950">
              <p className="text-sm text-gray-600 dark:text-gray-400">{label}</p>
              <p className="mt-2 text-2xl font-semibold">{value}</p>
              <p className="mt-2 text-xs leading-5 text-gray-500 dark:text-gray-400">{hint}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">Angka dihitung oleh sistem dari transaksi. Laba kotor belum dikurangi gaji, sewa, dan biaya operasional lainnya.</p>
      </section>

      <Notices title="Perhatikan sebelum mengambil keputusan" notices={data.current.notices} />
      <Notices title="Catatan periode pembanding" notices={data.previous.notices} />
      {hasQualityIssue && <Notices title="Rincian belum dapat dijadikan kesimpulan" notices={[{ code: "quality", message: "Rincian item dan total transaksi belum cocok. Periksa data terlebih dahulu; peringkat produk dan laporan cabang tidak ditampilkan sampai data diperbaiki." }]} />}

      <AppTableShell title="Penjualan dan keuntungan per periode" description={`Periode terpilih: ${period(data.current.startDate, data.current.endDate)}. Pembanding: ${period(data.previous.startDate, data.previous.endDate)} (${data.timeZone}). Selisih = periode terpilih dikurangi pembanding.`}>
        <Table className="text-sm"><caption className="sr-only">Perbandingan penjualan dan keuntungan</caption>
          <TableHeader><TableRow className="bg-gray-50 dark:bg-gray-950">
            {["Indikator", "Sebelumnya", "Periode terpilih", "Naik / turun"].map((label, i) => <TableCell isHeader key={label} className={i === 0 ? "px-5 py-3 text-left" : cell}>{label}</TableCell>)}
          </TableRow></TableHeader>
          <TableBody>
            {rows.map((item) => <TableRow key={item.label} className={row}>
              <TableCell className="px-5 py-3 font-medium">{item.label}</TableCell>
              <TableCell className={cell}>{item.previous}</TableCell><TableCell className={cell}>{item.current}</TableCell>
              <TableCell className={cell}>
                <span className="font-medium">{item.difference === 0 ? "Tetap" : `${item.difference > 0 ? "Naik" : "Turun"} ${item.isCount ? number(Math.abs(item.difference)) : money(Math.abs(item.difference))}`}</span>
                <span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">{item.change === null ? "Persentase tidak tersedia: pembanding nol/negatif" : `${percent(Math.abs(item.change))} dibanding sebelumnya`}</span>
              </TableCell>
            </TableRow>)}
            <TableRow className={row}><TableCell className="px-5 py-3 font-medium">Margin kotor</TableCell><TableCell className={cell}>{percent(previous.grossMarginPercentage)}</TableCell><TableCell className={cell}>{percent(current.grossMarginPercentage)}</TableCell><TableCell className={cell}>{comparison.grossMarginPercentagePointChange === null ? "Tidak tersedia" : `${comparison.grossMarginPercentagePointChange === 0 ? "Tetap" : comparison.grossMarginPercentagePointChange > 0 ? "Naik" : "Turun"} ${number(Math.abs(comparison.grossMarginPercentagePointChange))} poin persentase`}</TableCell></TableRow>
          </TableBody>
        </Table>
      </AppTableShell>

      {!hasQualityIssue && <>
        <AppTableShell title="5 Produk terlaris" description="Diurutkan berdasarkan jumlah terjual bersih setelah refund, bukan berdasarkan omzet. HPP adalah modal barang yang terjual; laba kotor bukan laba bersih.">
          <Table className="text-sm"><caption className="sr-only">Peringkat produk terlaris</caption>
            <TableHeader><TableRow className="bg-gray-50 dark:bg-gray-950">{["Peringkat / produk", "Terjual bersih", "Penjualan bersih", "Modal barang (HPP)", "Laba kotor"].map((label, i) => <TableCell isHeader key={label} className={i === 0 ? "px-5 py-3 text-left" : cell}>{label}</TableCell>)}</TableRow></TableHeader>
            <TableBody>{products.length ? products.map((product, index) => <TableRow key={product.productId} className={row}>
              <TableCell className="px-5 py-3"><p className="font-medium">{index + 1}. {product.productName}</p><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">SKU: {product.sku}</p></TableCell>
              <TableCell className={cell}>{number(product.netQty)}</TableCell><TableCell className={cell}>{money(product.netRevenue)}</TableCell><TableCell className={cell}>{money(product.costOfGoodsSold)}</TableCell><TableCell className={cell}>{money(product.grossProfit)}</TableCell>
            </TableRow>) : <TableRow><TableCell className="p-5 text-gray-500 dark:text-gray-400">Belum ada produk dengan jumlah terjual bersih positif pada periode ini.</TableCell></TableRow>}</TableBody>
          </Table>
        </AppTableShell>
        <AppTableShell title="Performa cabang" description="Penjualan, modal barang, dan laba kotor setiap outlet pada periode terpilih. Diurutkan berdasarkan penjualan bersih; hanya outlet dengan aktivitas penjualan/refund yang ditampilkan.">
          <Table className="text-sm"><caption className="sr-only">Laporan performa cabang</caption>
            <TableHeader><TableRow className="bg-gray-50 dark:bg-gray-950">{["Cabang", "Transaksi", "Penjualan bersih", "Modal barang (HPP)", "Laba kotor", "Margin kotor"].map((label, i) => <TableCell isHeader key={label} className={i === 0 ? "px-5 py-3 text-left" : cell}>{label}</TableCell>)}</TableRow></TableHeader>
            <TableBody>{data.current.outlets.length ? data.current.outlets.map((outlet) => <TableRow key={outlet.outletId} className={row}>
              <TableCell className="px-5 py-3 font-medium">{outlet.outletName}</TableCell><TableCell className={cell}>{number(outlet.transactionCount)}</TableCell><TableCell className={cell}>{money(outlet.netRevenue)}</TableCell><TableCell className={cell}>{money(outlet.costOfGoodsSold)}</TableCell><TableCell className={cell}>{money(outlet.grossProfit)}</TableCell><TableCell className={cell}>{percent(outlet.grossMarginPercentage)}</TableCell>
            </TableRow>) : <TableRow><TableCell className="p-5 text-gray-500 dark:text-gray-400">Tidak ada aktivitas cabang pada periode ini.</TableCell></TableRow>}</TableBody>
          </Table>
        </AppTableShell>
      </>}

      <section className={panel} aria-label="Penjelasan AI">
        <h3 className="text-lg font-semibold">Penjelasan AI</h3>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">Bantuan membaca data, bukan keputusan otomatis. Periksa angka pendukung sebelum menjalankan saran.</p>
        <div className="mt-5 rounded-2xl bg-brand-50 p-4 dark:bg-brand-500/10">
          <h4 className="font-semibold">{analysis.status === "generated" ? "Ringkasan AI" : analysis.status === "no_activity" ? "Belum ada data untuk dianalisis" : "Analisis ditunda"}</h4>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{analysis.summary.text}</p>
          <Evidence evidence={analysis.summary.evidence} data={data} />
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div><h4 className="font-semibold">Hal yang perlu diperhatikan</h4>{analysis.highlights.length ? <div className="mt-4 space-y-4">{analysis.highlights.map((item, index) => <article key={index} className="border-b border-gray-100 pb-4 last:border-0 dark:border-gray-800"><p className="whitespace-pre-wrap text-sm leading-6">{item.text}</p><Evidence evidence={item.evidence} data={data} /></article>)}</div> : <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Tidak ada sorotan AI untuk hasil ini.</p>}</div>
          <div><h4 className="font-semibold">Saran langkah berikutnya</h4>{analysis.recommendations.length ? <div className="mt-4 space-y-4">{analysis.recommendations.map((item, index) => <article key={index} className="border-b border-gray-100 pb-4 last:border-0 dark:border-gray-800"><h5 className="whitespace-pre-wrap text-sm font-semibold">{index + 1}. {item.action}</h5><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600 dark:text-gray-300">Alasan: {item.reason}</p><Evidence evidence={item.evidence} data={data} /></article>)}</div> : <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">Belum ada rekomendasi. Periksa catatan data di atas.</p>}</div>
        </div>
        <p className="mt-5 text-xs text-gray-500 dark:text-gray-400">{analysis.status === "generated" ? `Dibantu model ${analysis.model ?? "AI"}.` : "Hasil pemeriksaan sistem, tanpa memanggil provider AI."}</p>
      </section>

      <details className={panel}>
        <summary className="cursor-pointer font-semibold">Cara membaca angka &amp; batasan data</summary>
        <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">Persentase tidak tersedia jika dasar perhitungannya nol/negatif. Poin persentase adalah selisih dua margin, bukan persentase pertumbuhan.</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-gray-600 dark:text-gray-300">{data.dataLimitations.map((notice) => <li key={notice.code}>{notice.message}</li>)}</ul>
      </details>
    </div>
  );
}
