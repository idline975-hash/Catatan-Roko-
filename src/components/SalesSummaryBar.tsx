import {
  Download,
  FileSpreadsheet,
  Printer,
  RotateCcw,
  Upload,
} from 'lucide-react';
import {useRef, type ChangeEvent} from 'react';
import type {BrandItem, SalesSummary} from '../types/sales';
import {formatRupiah} from '../utils/formatters';

interface SalesSummaryBarProps {
  summary: SalesSummary;
  brands: readonly BrandItem[];
  activeCategoryFilter: string;
  onCategoryFilterChange: (category: string) => void;
  onImportFile: (file: File) => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onPrint: () => void;
  onRequestReset: () => void;
  onOpenBrandManager: () => void;
}

export function SalesSummaryBar({
  summary,
  brands,
  activeCategoryFilter,
  onCategoryFilterChange,
  onImportFile,
  onExportExcel,
  onExportCsv,
  onPrint,
  onRequestReset,
  onOpenBrandManager,
}: SalesSummaryBarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lowStockBrands = brands.filter(
    (b) => b.lowStockThreshold > 0 && b.stock <= b.lowStockThreshold,
  );

  const marginPercent =
    summary.grandTotal > 0
      ? ((summary.totalProfit / summary.grandTotal) * 100).toFixed(1)
      : '0.0';

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportFile(file);
    }
    e.target.value = '';
  };

  return (
    <div className="no-print space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">Total Omzet</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatRupiah(summary.grandTotal)}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
            {summary.transactionCount} transaksi · {summary.totalQty} bungkus
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">Total Laba Bersih</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-bold tabular-nums ${
              summary.totalProfit >= 0 ? 'text-slate-900' : 'text-rose-700'
            }`}
          >
            {formatRupiah(summary.totalProfit)}
          </p>
          <p className="mt-1.5 font-mono text-xs text-slate-600 tabular-nums">
            Modal: {formatRupiah(summary.totalCost)} · Margin {marginPercent}%
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">Merek Terlaris</p>
          <p className="mt-1.5 font-display text-2xl font-bold text-slate-900 truncate">
            {summary.topCategory ?? '-'}
          </p>
          <p className="mt-1.5 font-mono text-xs text-slate-600 tabular-nums">
            {formatRupiah(summary.topAmount)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <p className="text-sm font-medium text-slate-500">Peringatan Stok</p>
            <p
              className={`mt-1.5 font-display text-2xl font-bold ${
                lowStockBrands.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {lowStockBrands.length > 0
                ? `${lowStockBrands.length} Menipis`
                : 'Stok Aman'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenBrandManager}
            className="mt-1.5 text-left text-xs font-semibold text-emerald-700 hover:text-emerald-600 truncate cursor-pointer"
          >
            {lowStockBrands.length > 0
              ? `Cek: ${lowStockBrands.map((b) => b.name).join(', ')}`
              : 'Kelola merek & stok →'}
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
          <h2 className="text-xs font-semibold text-slate-600">
            Ringkasan Per Merek (klik untuk filter cepat)
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            {activeCategoryFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => onCategoryFilterChange('ALL')}
                className="mr-2 text-xs font-semibold text-emerald-700 hover:text-emerald-600 cursor-pointer"
              >
                Tampilkan Semua
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Pilih file CSV atau Excel untuk diimpor"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Impor CSV/Excel</span>
            </button>
            <button
              type="button"
              onClick={onExportExcel}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-600/30 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={onPrint}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Cetak A4</span>
            </button>
            <button
              type="button"
              onClick={onRequestReset}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {brands.map((brand) => {
            const isSelected = activeCategoryFilter === brand.name;
            const revenue = summary.categoryTotals[brand.name] ?? 0;
            const qty = summary.categoryQtys[brand.name] ?? 0;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() =>
                  onCategoryFilterChange(isSelected ? 'ALL' : brand.name)
                }
                className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-emerald-600 bg-emerald-50'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-300 hover:bg-white'
                }`}
              >
                <span className="block truncate text-xs font-medium text-slate-600">
                  {brand.name}
                </span>
                <span className="mt-1 block font-mono text-sm font-bold text-slate-900 tabular-nums">
                  {formatRupiah(revenue)}
                </span>
                <span className="mt-0.5 block font-mono text-[11px] text-slate-500 tabular-nums">
                  {qty} bks
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
