import { useEffect, useRef, useState } from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { useOutlet } from "../../outlets/hooks/useOutlet";
import { getOutlets } from "../../outlets/api/outletsApi";
import type { OutletDto } from "../../outlets/types/outlet";
import { createAiAnalysis } from "../api/analyticsApi";
import type { AiAnalysis, AnalyticsFilters } from "../types/analytics";
import AnalysisResult from "../components/AnalysisResult";
import ProtectedPageShell from "../../../components/layout/ProtectedPageShell";
import { AppLoader, InlineAlert } from "../../../components/ui";
import { isPrivilegedUser } from "../../auth/utils/access";

function dateValue(date: Date) {
  return date.toISOString().slice(0, 10);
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

export default function AiAnalysisPage() {
  const { session } = useAuth();
  const { selectedOutletId } = useOutlet();
  const [filters, setFilters] = useState<AnalyticsFilters>(() => {
    const today = new Date();
    const start = new Date(today);
    start.setUTCDate(start.getUTCDate() - 30);
    const end = new Date(today);
    end.setUTCDate(end.getUTCDate() - 1);
    return { startDate: dateValue(start), endDate: dateValue(end), outletId: selectedOutletId ?? undefined };
  });
  const [outlets, setOutlets] = useState<OutletDto[]>([]);
  const [analysis, setAnalysis] = useState<AiAnalysis | null>(null);
  const [isLoadingOutlets, setIsLoadingOutlets] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    if (!isPrivilegedUser(session?.role)) return;
    setIsLoadingOutlets(true);
    getOutlets().then(setOutlets).catch(() => setError("Gagal memuat daftar outlet.")).finally(() => setIsLoadingOutlets(false));
  }, [session?.role]);

  useEffect(() => {
    setFilters((current) => ({ ...current, outletId: selectedOutletId ?? undefined }));
    setAnalysis(null);
  }, [selectedOutletId]);

  const changeFilters = (next: AnalyticsFilters) => {
    setFilters(next);
    setAnalysis(null);
    setError(null);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting.current) return;
    if (!filters.startDate || !filters.endDate || filters.startDate > filters.endDate) {
      setError("Periode tanggal tidak valid.");
      return;
    }
    submitting.current = true;
    setIsAnalyzing(true);
    setError(null);
    setAnalysis(null);
    try { setAnalysis(await createAiAnalysis(filters)); }
    catch (requestError) { setError(errorMessage(requestError)); }
    finally { submitting.current = false; setIsAnalyzing(false); }
  };

  if (!isPrivilegedUser(session?.role)) {
    return <ProtectedPageShell title="Analisis AI" description="Analisis performa dan rekomendasi operasional."><InlineAlert tone="error" message="Halaman ini hanya tersedia untuk Owner/Admin." /></ProtectedPageShell>;
  }

  return (
    <ProtectedPageShell title="Analisis AI" description="Lihat penjualan, produk terlaris, keuntungan kotor, dan performa cabang. Pilih periode lalu tekan Buat Analisis untuk mendapatkan penjelasan AI.">
      <InlineAlert tone="error" message={error} />
      <form onSubmit={submit} className="rounded-3xl border border-gray-200 bg-white p-5 shadow-theme-sm dark:border-gray-800 dark:bg-gray-900">
        <fieldset disabled={isAnalyzing} className="grid gap-4 md:grid-cols-3">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Mulai
            <input required type="date" value={filters.startDate} onChange={(event) => changeFilters({ ...filters, startDate: event.target.value })} className="mt-2 h-11 w-full rounded-2xl border border-gray-200 px-3 text-sm dark:border-gray-800 dark:bg-gray-950 dark:text-white" />
          </label>
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Selesai
            <input required type="date" value={filters.endDate} onChange={(event) => changeFilters({ ...filters, endDate: event.target.value })} className="mt-2 h-11 w-full rounded-2xl border border-gray-200 px-3 text-sm dark:border-gray-800 dark:bg-gray-950 dark:text-white" />
          </label>
          <label htmlFor="analysis-outlet" className="text-sm font-medium text-gray-700 dark:text-gray-300">Outlet
            <select id="analysis-outlet" aria-label="Outlet" value={filters.outletId ?? ""} onChange={(event) => changeFilters({ ...filters, outletId: event.target.value || undefined })} disabled={isLoadingOutlets} className="mt-2 h-11 w-full rounded-2xl border border-gray-200 px-3 text-sm dark:border-gray-800 dark:bg-gray-950 dark:text-white">
              <option value="">Semua Outlet</option>
              {outlets.map((outlet) => <option key={outlet.id} value={outlet.id}>{outlet.name}</option>)}
            </select>
          </label>
        </fieldset>
        <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Periode awal: 30 hari terakhir sampai kemarin (UTC), agar tidak memasukkan hari yang belum selesai. Tanggal dapat diubah.</p>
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
