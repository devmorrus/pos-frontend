import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { useOutlet } from "../../outlets/hooks/useOutlet";
import { getOutlets } from "../../outlets/api/outletsApi";
import type { OutletDto } from "../../outlets/types/outlet";
import { createAiAnalysis } from "../api/analyticsApi";
import type { AiAnalysis, AiEvidence, AnalyticsFilters, AnalyticsNotice } from "../types/analytics";
import ProtectedPageShell from "../../../components/layout/ProtectedPageShell";
import { AppLoader, InlineAlert } from "../../../components/ui";
import { isPrivilegedUser } from "../../auth/utils/access";

function dateValue(date: Date) {
  return date.toISOString().slice(0, 10);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);
}

function formatNumber(value: number | null) {
  return value === null ? "Tidak tersedia" : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value);
}

function formatEvidence({ path, value }: AiEvidence) {
  const fields = path.split(".");
  const field = fields[fields.length - 1];
  if (field === "grossMarginPercentagePointChange") return `${formatNumber(value)} poin persentase`;
  if (field === "percentageChange" || field === "grossMarginPercentage" || field === "contributionPercentage") {
    return `${formatNumber(value)}%`;
  }
  const metric = field === "difference" ? fields[fields.length - 2] : field;
  if (["grossRevenue", "totalDiscount", "totalRefund", "netRevenue", "costOfGoodsSold", "grossProfit",
    "averageOrderValue", "totalTax", "totalServiceCharge"].includes(metric)) {
    return formatCurrency(value);
  }
  return formatNumber(value);
}

function errorMessage(error: unknown) {
  const apiError = error as { status?: number; message?: string };
  const messages: Record<number, string> = {
    401: "Sesi tidak valid. Silakan masuk kembali.",
    403: "Halaman analisis hanya tersedia untuk Owner/Admin.",
    422: "Data terlalu besar untuk dianalisis. Pilih satu outlet atau periode lebih pendek.",
    429: "Batas permintaan analisis tercapai. Coba lagi setelah beberapa saat.",
    502: "Provider AI mengembalikan hasil yang tidak valid.",
    503: "Layanan AI belum tersedia atau belum dikonfigurasi.",
    504: "Provider AI terlalu lama merespons. Coba lagi nanti.",
  };
  return (apiError.status && messages[apiError.status]) || apiError.message || "Gagal membuat analisis AI.";
}

function Evidence({ evidence }: { evidence: AiEvidence[] }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2" aria-label="Angka pendukung">
      {evidence.map((item) => (
        <span key={`${item.path}-${item.value}`} className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
          {item.path}: {formatEvidence(item)}
        </span>
      ))}
    </div>
  );
}

function NoticeList({ title, notices }: { title: string; notices: AnalyticsNotice[] }) {
  if (!notices.length) return null;
  return (
    <div className="rounded-3xl border border-warning-200 bg-warning-50 p-5 dark:border-warning-500/20 dark:bg-warning-500/10">
      <h3 className="text-sm font-semibold text-warning-800 dark:text-warning-200">{title}</h3>
      <ul className="mt-3 space-y-2 text-sm text-warning-800 dark:text-warning-100">
        {notices.map((notice) => <li key={notice.code}><span className="font-semibold">{notice.code}</span>: {notice.message}</li>)}
      </ul>
    </div>
  );
}

export default function AiAnalysisPage() {
  const { session } = useAuth();
  const { selectedOutletId } = useOutlet();
  const today = useMemo(() => new Date(), []);
  const [filters, setFilters] = useState<AnalyticsFilters>(() => {
    const start = new Date(today);
    start.setDate(start.getDate() - 30);
    return { startDate: dateValue(start), endDate: dateValue(today) };
  });
  const [outlets, setOutlets] = useState<OutletDto[]>([]);
  const [analysis, setAnalysis] = useState<AiAnalysis | null>(null);
  const [isLoadingOutlets, setIsLoadingOutlets] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isPrivilegedUser(session?.role)) return;
    setIsLoadingOutlets(true);
    getOutlets().then(setOutlets).catch(() => setError("Gagal memuat daftar outlet.")).finally(() => setIsLoadingOutlets(false));
  }, [session?.role]);

  useEffect(() => {
    if (selectedOutletId && !filters.outletId) setFilters((current) => ({ ...current, outletId: selectedOutletId }));
  }, [selectedOutletId, filters.outletId]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!filters.startDate || !filters.endDate || filters.startDate > filters.endDate) {
      setError("Periode tanggal tidak valid.");
      return;
    }
    setIsAnalyzing(true);
    setError(null);
    setAnalysis(null);
    try { setAnalysis(await createAiAnalysis(filters)); }
    catch (requestError) { setError(errorMessage(requestError)); }
    finally { setIsAnalyzing(false); }
  };

  if (!isPrivilegedUser(session?.role)) {
    return <ProtectedPageShell title="Analisis AI" description="Analisis performa dan rekomendasi operasional."><InlineAlert tone="error" message="Halaman ini hanya tersedia untuk Owner/Admin." /></ProtectedPageShell>;
  }

  return (
    <ProtectedPageShell title="Analisis AI" description="Buat narasi dan rekomendasi operasional berdasarkan data penjualan yang sudah direkonsiliasi. Analisis hanya berjalan saat Anda menekan tombol.">
      <InlineAlert tone="error" message={error} />
      <form onSubmit={submit} className="rounded-3xl border border-gray-200 bg-white p-5 shadow-theme-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="grid gap-4 md:grid-cols-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Mulai
            <input required type="date" value={filters.startDate} onChange={(event) => setFilters({ ...filters, startDate: event.target.value })} className="mt-2 h-11 w-full rounded-2xl border border-gray-200 px-3 text-sm dark:border-gray-800 dark:bg-gray-950 dark:text-white" />
          </label>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Selesai
            <input required type="date" value={filters.endDate} onChange={(event) => setFilters({ ...filters, endDate: event.target.value })} className="mt-2 h-11 w-full rounded-2xl border border-gray-200 px-3 text-sm dark:border-gray-800 dark:bg-gray-950 dark:text-white" />
          </label>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Outlet
            <select value={filters.outletId ?? ""} onChange={(event) => setFilters({ ...filters, outletId: event.target.value || undefined })} disabled={isLoadingOutlets} className="mt-2 h-11 w-full rounded-2xl border border-gray-200 px-3 text-sm dark:border-gray-800 dark:bg-gray-950 dark:text-white">
              <option value="">Semua Outlet</option>
              {outlets.map((outlet) => <option key={outlet.id} value={outlet.id}>{outlet.name}</option>)}
            </select>
          </label>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={isAnalyzing} className="rounded-2xl bg-brand-500 px-5 py-3 text-sm font-semibold text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-60">
            {isAnalyzing ? "Menganalisis..." : "Buat Analisis"}
          </button>
          <p className="text-xs text-gray-500 dark:text-gray-400">Permintaan dibatasi per bisnis. Hasil tidak disimpan oleh aplikasi.</p>
        </div>
      </form>

      {isAnalyzing && <AppLoader label="Menyiapkan analisis AI..." />}
      {analysis && !isAnalyzing && <AnalysisResult analysis={analysis} />}
    </ProtectedPageShell>
  );
}

function AnalysisResult({ analysis }: { analysis: AiAnalysis }) {
  const current = analysis.analytics.current.metrics;
  const comparison = analysis.analytics.comparison;
  return (
    <div className="space-y-6" aria-live="polite">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[["Penjualan Bersih", current.netRevenue], ["Laba Kotor", current.grossProfit], ["Transaksi", current.transactionCount], ["Margin", current.grossMarginPercentage]].map(([label, value]) => (
          <div key={String(label)} className="rounded-3xl border border-gray-200 bg-white p-5 shadow-theme-sm dark:border-gray-800 dark:bg-gray-900">
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400">{label}</p>
            <p className="mt-2 text-xl font-semibold text-gray-900 dark:text-white">{label === "Transaksi" ? formatNumber(value as number) : label === "Margin" ? `${formatNumber(value as number | null)}${value === null ? "" : "%"}` : formatCurrency(value as number)}</p>
          </div>
        ))}
      </div>
      <div className="rounded-3xl border border-brand-200 bg-brand-50 p-6 dark:border-brand-500/20 dark:bg-brand-500/10">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-semibold text-brand-900 dark:text-brand-100">Ringkasan AI</h3><span className="text-xs text-brand-700 dark:text-brand-200">{analysis.status === "generated" ? `Model: ${analysis.model ?? "-"}` : "Tanpa provider AI"}</span></div>
        <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-brand-950 dark:text-brand-50">{analysis.summary.text}</p>
        <Evidence evidence={analysis.summary.evidence} />
      </div>
      <NoticeList title="Catatan periode saat ini" notices={analysis.analytics.current.notices} />
      <NoticeList title="Batasan data yang wajib diperhatikan" notices={analysis.analytics.dataLimitations} />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-theme-sm dark:border-gray-800 dark:bg-gray-900"><h3 className="text-base font-semibold text-gray-900 dark:text-white">Sorotan</h3>{analysis.highlights.length ? <div className="mt-4 space-y-4">{analysis.highlights.map((item, index) => <article key={`${index}-${item.text}`} className="border-b border-gray-100 pb-4 last:border-0 dark:border-gray-800"><p className="whitespace-pre-wrap text-sm leading-6 text-gray-700 dark:text-gray-300">{item.text}</p><Evidence evidence={item.evidence} /></article>)}</div> : <p className="mt-4 text-sm text-gray-500">Belum ada sorotan yang tersedia.</p>}</section>
        <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-theme-sm dark:border-gray-800 dark:bg-gray-900"><h3 className="text-base font-semibold text-gray-900 dark:text-white">Rekomendasi</h3>{analysis.recommendations.length ? <div className="mt-4 space-y-4">{analysis.recommendations.map((item, index) => <article key={`${index}-${item.action}`} className="border-b border-gray-100 pb-4 last:border-0 dark:border-gray-800"><h4 className="text-sm font-semibold text-gray-900 dark:text-white">{item.action}</h4><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-600 dark:text-gray-400">{item.reason}</p><Evidence evidence={item.evidence} /></article>)}</div> : <p className="mt-4 text-sm text-gray-500">Belum ada rekomendasi. Periksa catatan data di atas.</p>}</section>
      </div>
      <section className="rounded-3xl border border-gray-200 bg-white p-6 shadow-theme-sm dark:border-gray-800 dark:bg-gray-900"><h3 className="text-base font-semibold text-gray-900 dark:text-white">Perbandingan periode</h3><div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{([
        ["Penjualan bersih", comparison.netRevenue, false],
        ["Transaksi", comparison.transactionCount, true],
        ["HPP", comparison.costOfGoodsSold, false],
        ["Laba kotor", comparison.grossProfit, false],
      ] as const).map(([label, item, isCount]) => <div key={label} className="rounded-2xl bg-gray-50 p-4 dark:bg-gray-950"><p className="text-xs text-gray-500 dark:text-gray-400">{label}</p><p className="mt-1 font-semibold text-gray-900 dark:text-white">{isCount ? formatNumber(item.difference) : formatCurrency(item.difference)}</p><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Perubahan: {item.percentageChange === null ? "Tidak tersedia" : `${formatNumber(item.percentageChange)}%`}</p></div>)}</div></section>
    </div>
  );
}
