import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router";
import ProtectedPageShell from "../../../components/layout/ProtectedPageShell";
import { AppTableShell } from "../../../components/tables";
import {
  AppLoader,
  ConfirmDialog,
  InlineAlert,
  PagePlaceholder,
} from "../../../components/ui";
import { AlertIcon, BoxCubeIcon, ErrorIcon, GridIcon, ListIcon, PencilIcon, PlusIcon, TrashBinIcon } from "../../../icons";
import { useAuth } from "../../auth/hooks/useAuth";
import { isOwner } from "../../auth/utils/access";
import { getErrorMessage } from "../../../utils/errors";
import { getCategories } from "../../categories/api/categoriesApi";
import type { CategoryDto } from "../../categories/types/category";
import { useOutlet } from "../../outlets/hooks/useOutlet";
import { deleteProduct, getProducts } from "../api/productsApi";
import type { ProductDto } from "../types/product";
import {
  formatRupiah,
  formatStockQuantity,
  getStockBadgeClasses,
} from "../utils/presentation";
import { API_BASE_URL } from "../../../api/client/config";
import { accentFor } from "../../../utils/accent";

type ProductsLocationState = {
  successMessage?: string;
};

type ViewMode = "list" | "grid";

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M9.167 15.833a6.667 6.667 0 1 0 0-13.333 6.667 6.667 0 0 0 0 13.333ZM17.5 17.5l-3.625-3.625" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ProductThumbnail({ product, large = false }: { product: ProductDto; large?: boolean }) {
  const [failed, setFailed] = useState(false);
  const size = large ? "h-16 w-16 rounded-2xl text-lg" : "h-11 w-11 rounded-2xl text-sm";
  if (product.imageUrl && !failed) {
    return <div className={`${size} shrink-0 overflow-hidden border border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-900`}><img src={`${API_BASE_URL}${product.imageUrl}`} alt={product.name} className="h-full w-full object-cover" onError={() => setFailed(true)} /></div>;
  }
  return <div className={`${size} flex shrink-0 items-center justify-center font-semibold ${accentFor(product.name)}`}>{product.name.trim().charAt(0).toUpperCase() || "?"}</div>;
}

export default function ProductsPage() {
  const location = useLocation();
  const { session } = useAuth();
  const [products, setProducts] = useState<ProductDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const { selectedOutletId } = useOutlet();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(
    (location.state as ProductsLocationState | null)?.successMessage ?? null,
  );
  const [deleteTarget, setDeleteTarget] = useState<ProductDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [query, setQuery] = useState("");
  const [view, setView] = useState<ViewMode>("list");

  const ownerMode = isOwner(session?.role);

  const categoryNameById = useMemo(
    () =>
      new Map(
        categories.map((category) => [
          category.id,
          category.parentName ? `${category.parentName} / ${category.name}` : category.name,
        ]),
      ),
    [categories],
  );

  async function loadLookups() {
    const categoriesResult = await getCategories();
    setCategories(categoriesResult);
  }

  async function loadProducts(currentOutletId: string | null) {
    if (ownerMode && !currentOutletId) {
      setProducts([]);
      setError(null);
      setIsLoading(false);
      return;
    }

    const outletId = currentOutletId || session?.outletId || undefined;
    const result = await getProducts(outletId ? { outletId } : {});
    setProducts(result);
  }

  useEffect(() => {
    async function loadPage() {
      setIsLoading(true);
      setError(null);

      try {
        await loadLookups();
        await loadProducts(selectedOutletId);
      } catch (requestError) {
        setError(getErrorMessage(requestError, "Gagal memuat daftar produk."));
      } finally {
        setIsLoading(false);
      }
    }

    void loadPage();
  }, [ownerMode, selectedOutletId, session?.outletId, session?.role]);

  async function handleDeleteConfirm() {
    if (!deleteTarget) {
      return;
    }

    setIsDeleting(true);
    setError(null);

    try {
      await deleteProduct(deleteTarget.id);
      setSuccessMessage(
        `Produk ${deleteTarget.name} berhasil dihapus atau dinonaktifkan sesuai aturan backend.`,
      );
      setDeleteTarget(null);
      await loadProducts(selectedOutletId);
    } catch (requestError) {
      setError(getErrorMessage(requestError, "Gagal menghapus produk."));
    } finally {
      setIsDeleting(false);
    }
  }

  const shouldShowOutletPrompt = ownerMode && !selectedOutletId;
  const normalizedQuery = query.trim().toLowerCase();
  const filteredProducts = useMemo(() => products.filter((product) => {
    if (!normalizedQuery) return true;
    return [product.name, product.sku, product.barcode ?? "", categoryNameById.get(product.categoryId) ?? ""].some((value) => value.toLowerCase().includes(normalizedQuery));
  }), [products, normalizedQuery, categoryNameById]);
  const stockStats = useMemo(() => {
    const low = products.filter((product) => product.qtyOnHand > 0 && product.qtyOnHand <= 5).length;
    const out = products.filter((product) => product.qtyOnHand <= 0).length;
    return { low, out, safe: products.length - low - out };
  }, [products]);
  const categoryStats = useMemo(() => {
    const counts = new Map<string, number>();
    products.forEach((product) => counts.set(product.categoryId, (counts.get(product.categoryId) ?? 0) + 1));
    const items = [...counts.entries()].map(([id, count]) => ({ id, count, name: categoryNameById.get(id) ?? "Tanpa kategori" })).sort((a, b) => b.count - a.count).slice(0, 5);
    return { items, max: Math.max(1, ...items.map((item) => item.count)) };
  }, [products, categoryNameById]);

  return (
    <ProtectedPageShell
      title="Produk"
      description="Kelola master produk MorrusPOS lengkap dengan kategori, harga, tipe konsinyasi, dan stok per outlet."
    >
      <InlineAlert tone="success" message={successMessage} />
      <InlineAlert tone="error" message={error} />

      <section className="relative overflow-hidden rounded-3xl border border-gray-200 bg-gradient-to-br from-brand-50/80 via-white to-white p-6 shadow-theme-xs dark:border-gray-800 dark:from-brand-500/10 dark:via-gray-900 dark:to-gray-900 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand-500/10 blur-3xl" />
        <div className="relative grid gap-8 lg:grid-cols-[auto_1fr_1.2fr] lg:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full border-[10px] border-success-100 text-center dark:border-success-500/10"><span className="text-3xl font-semibold text-gray-900 dark:text-white">{products.length}</span><span className="text-xs text-gray-500">produk</span></div>
            <div className="space-y-2 text-xs text-gray-600 dark:text-gray-300"><span className="block"><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-success-500" />Stok aman {stockStats.safe}</span><span className="block"><i className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-warning-500" />Perlu perhatian {stockStats.low + stockStats.out}</span></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {[{ label: "Total produk", value: products.length, icon: <BoxCubeIcon className="h-5 w-5" />, tone: "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300" }, { label: "Stok menipis", value: stockStats.low, icon: <AlertIcon className="h-5 w-5" />, tone: "bg-warning-50 text-warning-600 dark:bg-warning-500/10 dark:text-warning-300" }, { label: "Stok habis", value: stockStats.out, icon: <ErrorIcon className="h-5 w-5" />, tone: "bg-error-50 text-error-600 dark:bg-error-500/10 dark:text-error-300" }].map((stat) => <div key={stat.label} className="flex items-center gap-4 rounded-2xl border border-gray-200/80 bg-white/80 px-4 py-3 dark:border-gray-800 dark:bg-gray-900/70"><div className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.tone}`}>{stat.icon}</div><p className="flex-1 text-sm text-gray-500 dark:text-gray-400">{stat.label}</p><p className="text-2xl font-semibold text-gray-900 dark:text-white">{stat.value}</p></div>)}
          </div>
          <div className="rounded-2xl border border-gray-200/80 bg-white/80 p-5 dark:border-gray-800 dark:bg-gray-900/70"><h3 className="text-sm font-semibold text-gray-900 dark:text-white">Kategori dengan produk terbanyak</h3>{categoryStats.items.length === 0 ? <p className="mt-4 text-sm text-gray-500">Belum ada produk untuk dihitung.</p> : <ul className="mt-4 space-y-3.5">{categoryStats.items.map((item) => <li key={item.id}><div className="mb-1.5 flex justify-between gap-3 text-xs"><span className="truncate font-medium text-gray-700 dark:text-gray-200">{item.name}</span><span className="text-gray-500">{item.count} produk</span></div><div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800"><div className="h-full rounded-full bg-brand-500" style={{ width: `${(item.count / categoryStats.max) * 100}%` }} /></div></li>)}</ul>}</div>
        </div>
      </section>

      <AppTableShell title="Daftar produk" description={`${filteredProducts.length} dari ${products.length} produk`} actions={<Link to="/products/create" className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-4 py-2.5 text-sm font-semibold text-white shadow-theme-xs transition hover:bg-brand-600"><PlusIcon className="h-4 w-4" />Tambah produk</Link>}>
        {isLoading ? (
          <AppLoader label="Memuat daftar produk..." />
        ) : shouldShowOutletPrompt ? (
          <div className="p-6">
            <PagePlaceholder
              title="Pilih outlet terlebih dahulu"
              description="Owner perlu memilih outlet agar listing produk dan stok saat ini dapat dimuat dengan konteks yang benar."
              status="Outlet required"
            />
          </div>
        ) : products.length === 0 ? (
          <div className="p-6">
            <PagePlaceholder
              title="Belum ada produk"
              description="Tambahkan produk pertama untuk outlet yang sedang dipilih agar modul kasir dan stok siap dilanjutkan."
              status="Empty"
            />
          </div>
        ) : filteredProducts.length === 0 ? <div className="flex flex-col items-center px-6 py-16 text-center"><SearchIcon className="h-8 w-8 text-gray-400" /><p className="mt-4 font-semibold text-gray-900 dark:text-white">Produk tidak ditemukan</p><button type="button" onClick={() => setQuery("")} className="mt-4 rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 dark:border-gray-800 dark:text-gray-200">Reset pencarian</button></div> : (
          <>
            <div className="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 dark:border-gray-800 sm:flex-row sm:items-center sm:justify-between"><div className="relative w-full sm:max-w-xs"><SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari produk, SKU, barcode..." className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-brand-300 focus:ring-4 focus:ring-brand-500/10 dark:border-gray-800 dark:bg-gray-950 dark:text-white" /></div><div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-1 dark:border-gray-800 dark:bg-gray-950">{([{ value: "list", label: "Daftar", icon: <ListIcon className="h-4 w-4" /> }, { value: "grid", label: "Kartu", icon: <GridIcon className="h-4 w-4" /> }] as const).map((option) => <button key={option.value} type="button" onClick={() => setView(option.value)} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${view === option.value ? "bg-white text-gray-900 shadow-theme-xs dark:bg-gray-800 dark:text-white" : "text-gray-500"}`}>{option.icon}{option.label}</button>)}</div></div>
            {view === "list" ? <ul className="divide-y divide-gray-100 dark:divide-gray-800">{filteredProducts.map((product) => <li key={product.id} className="group flex flex-col gap-3 px-5 py-4 transition hover:bg-gray-50/80 dark:hover:bg-white/[0.02] sm:px-6 lg:flex-row lg:items-center"><div className="flex min-w-0 flex-1 items-center gap-3"><ProductThumbnail product={product} /><div className="min-w-0"><p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{product.name}</p><p className="mt-1 text-xs text-gray-500">{product.sku} · {categoryNameById.get(product.categoryId) ?? "Tanpa kategori"}</p></div></div><div className="flex items-center gap-3 pl-14 lg:pl-0"><p className="text-sm font-semibold text-gray-900 dark:text-white">{formatRupiah(product.basePrice)}<span className="ml-1 text-xs font-normal text-gray-400">/ {product.unit}</span></p><span className={`rounded-full px-3 py-1 text-xs font-semibold ${getStockBadgeClasses(product.qtyOnHand)}`}>{formatStockQuantity(product.qtyOnHand)}</span><Link to={`/products/${product.id}/edit`} aria-label={`Edit ${product.name}`} className="rounded-xl p-2 text-gray-500 hover:bg-brand-50 hover:text-brand-600"><PencilIcon className="h-4 w-4" /></Link><button type="button" onClick={() => setDeleteTarget(product)} aria-label={`Hapus ${product.name}`} className="rounded-xl p-2 text-gray-500 hover:bg-error-50 hover:text-error-600"><TrashBinIcon className="h-4 w-4" /></button></div></li>)}</ul> : <div className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">{filteredProducts.map((product) => <article key={product.id} className="rounded-3xl border border-gray-200 bg-white p-5 shadow-theme-xs dark:border-gray-800 dark:bg-gray-900"><div className="flex items-start justify-between"><ProductThumbnail product={product} large /><div className="flex gap-1"><Link to={`/products/${product.id}/edit`} aria-label={`Edit ${product.name}`} className="rounded-xl p-2 text-gray-500 hover:text-brand-600"><PencilIcon className="h-4 w-4" /></Link><button type="button" onClick={() => setDeleteTarget(product)} aria-label={`Hapus ${product.name}`} className="rounded-xl p-2 text-gray-500 hover:text-error-600"><TrashBinIcon className="h-4 w-4" /></button></div></div><p className="mt-4 text-base font-semibold text-gray-900 dark:text-white">{product.name}</p><p className="mt-1 text-xs text-gray-500">{product.sku} · {categoryNameById.get(product.categoryId) ?? "Tanpa kategori"}</p><div className="mt-4 flex items-end justify-between"><p className="text-lg font-semibold text-gray-900 dark:text-white">{formatRupiah(product.basePrice)}<span className="ml-1 text-xs font-normal text-gray-400">/ {product.unit}</span></p><span className={`rounded-full px-3 py-1 text-xs font-semibold ${getStockBadgeClasses(product.qtyOnHand)}`}>{formatStockQuantity(product.qtyOnHand)}</span></div></article>)}</div>}
          </>
        )}
      </AppTableShell>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus produk"
        description={`Anda yakin ingin menghapus produk ${deleteTarget?.name ?? ""}? Backend dapat melakukan hard delete atau menonaktifkan produk jika sudah punya riwayat transaksi.`}
        confirmLabel="Hapus produk"
        isBusy={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteConfirm()}
      />
    </ProtectedPageShell>
  );
}
