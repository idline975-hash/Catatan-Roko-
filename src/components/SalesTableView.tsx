import {ArrowUpDown, Calendar, Pencil, Plus, Search, Trash2} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {
  BrandItem,
  DatePreset,
  SaleEntry,
  SortDirection,
  SortField,
  TableDisplayMode,
} from '../types/sales';
import {formatNumberDots, formatRupiah} from '../utils/formatters';
import {
  computeDailyClosing,
  computeSalesSummary,
  filterAndSortSales,
  resolveDateBounds,
} from '../utils/salesCalculations';
import {SalesSummaryBar} from './SalesSummaryBar';

interface SalesTableViewProps {
  entries: readonly SaleEntry[];
  brands: readonly BrandItem[];
  printTimestamp: string;
  onEditEntry: (entry: SaleEntry) => void;
  onRequestDelete: (entry: SaleEntry) => void;
  onRequestReset: () => void;
  onImportFile: (file: File) => void;
  onExportExcel: () => void;
  onExportCsv: () => void;
  onPrint: () => void;
  onGoToInput: () => void;
  onOpenBrandManager: () => void;
}

const DATE_PRESETS: ReadonlyArray<{id: DatePreset; label: string}> = [
  {id: 'all', label: 'Semua'},
  {id: 'today', label: 'Hari Ini'},
  {id: 'week', label: '7 Hari'},
  {id: 'month', label: 'Bulan Ini'},
  {id: 'custom', label: 'Pilih Tanggal'},
];

const SORT_LABELS: Record<SortField, string> = {
  nomor: 'No. Urut',
  soldAt: 'Tanggal',
  total: 'Subtotal',
  profit: 'Laba',
  category: 'Merek',
};

export function SalesTableView({
  entries,
  brands,
  printTimestamp,
  onEditEntry,
  onRequestDelete,
  onRequestReset,
  onImportFile,
  onExportExcel,
  onExportCsv,
  onPrint,
  onGoToInput,
  onOpenBrandManager,
}: SalesTableViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('nomor');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [displayMode, setDisplayMode] = useState<TableDisplayMode>('matrix');

  // Include any historical category from imported/old entries that may have been removed from brands
  const matrixBrandColumns = useMemo(() => {
    const names = brands.map((b) => b.name);
    const seen = new Set(names);
    for (const entry of entries) {
      if (!seen.has(entry.category)) {
        seen.add(entry.category);
        names.push(entry.category);
      }
    }
    return names;
  }, [brands, entries]);

  const filteredEntries = useMemo(
    () =>
      filterAndSortSales(entries, {
        categoryFilter,
        searchQuery,
        datePreset,
        startDate,
        endDate,
        sortField,
        sortDirection,
      }),
    [entries, categoryFilter, searchQuery, datePreset, startDate, endDate, sortField, sortDirection],
  );

  // Summary bar reflects the selected date range across all brands so KPIs & brand filter grid stay meaningful
  const periodEntries = useMemo(
    () =>
      filterAndSortSales(entries, {
        categoryFilter: 'ALL',
        searchQuery: '',
        datePreset,
        startDate,
        endDate,
        sortField: 'nomor',
        sortDirection: 'asc',
      }),
    [entries, datePreset, startDate, endDate],
  );

  const periodSummary = useMemo(
    () => computeSalesSummary(periodEntries, brands),
    [periodEntries, brands],
  );

  const filteredSummary = useMemo(
    () => computeSalesSummary(filteredEntries, brands),
    [filteredEntries, brands],
  );

  const dailyClosingRows = useMemo(
    () => computeDailyClosing(filteredEntries),
    [filteredEntries],
  );

  const {startKey, endKey} = resolveDateBounds(datePreset, startDate, endDate);
  const periodLabel =
    datePreset === 'all'
      ? 'Semua Periode'
      : startKey && endKey && startKey === endKey
        ? `Tanggal ${startKey}`
        : `${startKey || '...'} s.d. ${endKey || '...'}`;

  const hasActiveFilter =
    categoryFilter !== 'ALL' ||
    searchQuery.trim().length > 0 ||
    datePreset !== 'all';

  const handleSelectDayForDetail = (dateKey: string) => {
    setDatePreset('custom');
    setStartDate(dateKey);
    setEndDate(dateKey);
    setDisplayMode('detail');
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="print-only hidden mb-4 border-b-2 border-slate-900 pb-2 text-center">
        <h1 className="text-xl font-bold uppercase">
          Laporan Rekapitulasi Penjualan Rokok
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Periode: {periodLabel} · Dicetak pada:{' '}
          {printTimestamp || new Date().toLocaleString('id-ID')}
        </p>
      </div>

      <SalesSummaryBar
        summary={periodSummary}
        brands={brands}
        activeCategoryFilter={categoryFilter}
        onCategoryFilterChange={setCategoryFilter}
        onImportFile={onImportFile}
        onExportExcel={onExportExcel}
        onExportCsv={onExportCsv}
        onPrint={onPrint}
        onRequestReset={onRequestReset}
        onOpenBrandManager={onOpenBrandManager}
      />

      <section className="print-surface rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        {/* Top filter & view-mode controls */}
        <div className="no-print mb-5 space-y-3 border-b border-slate-200 pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Date Period Presets */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                {DATE_PRESETS.map((preset) => {
                  const active = datePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setDatePreset(preset.id)}
                      className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-white font-semibold text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              {datePreset === 'custom' && (
                <div className="flex flex-wrap items-center gap-2">
                  <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <input
                    type="date"
                    aria-label="Tanggal mulai"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
                  />
                  <span className="text-xs text-slate-500">s.d.</span>
                  <input
                    type="date"
                    aria-label="Tanggal akhir"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              )}
            </div>

            {/* Display mode switcher */}
            <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setDisplayMode('matrix')}
                className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  displayMode === 'matrix'
                    ? 'bg-white font-semibold text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Matriks Merek
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('detail')}
                className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  displayMode === 'detail'
                    ? 'bg-white font-semibold text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Daftar Rinci
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('daily')}
                className={`min-h-[34px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  displayMode === 'daily'
                    ? 'bg-white font-semibold text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tutup Buku Harian
              </button>
            </div>
          </div>

          {/* Search, Category Filter & Multi-Field Sort */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <select
                id="filter-category"
                aria-label="Filter merek"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                <option value="ALL">Semua Merek</option>
                {matrixBrandColumns.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                id="sort-field"
                aria-label="Urutkan berdasarkan"
                value={sortField}
                onChange={(e) => setSortField(e.target.value as SortField)}
                className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              >
                {Object.entries(SORT_LABELS).map(([field, label]) => (
                  <option key={field} value={field}>
                    Urut: {label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() =>
                  setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
                }
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>{sortDirection === 'asc' ? 'Naik (A→Z / 1→9)' : 'Turun (Z→A / 9→1)'}</span>
              </button>
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor, merek, tanggal..."
                aria-label="Cari nomor, merek, atau nama barang"
                className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>
        </div>

        {/* Empty / Filtered Empty States */}
        {entries.length === 0 ? (
          <div className="py-12 text-center">
            <h3 className="font-display text-base font-bold text-slate-900">
              Belum ada data penjualan
            </h3>
            <p className="mt-1 mb-5 text-sm text-slate-600">
              Mulai catat transaksi pertama atau impor data dari file CSV/Excel.
            </p>
            <button
              type="button"
              onClick={onGoToInput}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Catat Transaksi Pertama</span>
            </button>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="py-12 text-center">
            <h3 className="font-display text-base font-bold text-slate-900">
              Tidak ada data yang cocok
            </h3>
            <p className="mt-1 mb-4 text-sm text-slate-600">
              Coba ubah rentang tanggal, kata kunci, atau filter merek.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter('ALL');
                  setSearchQuery('');
                  setDatePreset('all');
                  setStartDate('');
                  setEndDate('');
                }}
                className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Reset Semua Filter
              </button>
            )}
          </div>
        ) : displayMode === 'daily' ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700">
                  <th className="px-4 py-3.5">Tanggal</th>
                  <th className="px-4 py-3.5 text-center">Transaksi</th>
                  <th className="px-4 py-3.5 text-center">Bungkus</th>
                  <th className="px-4 py-3.5 text-right">Omzet</th>
                  <th className="px-4 py-3.5 text-right">Total Modal</th>
                  <th className="px-4 py-3.5 text-right">Laba Bersih</th>
                  <th className="px-4 py-3.5 text-right">Margin</th>
                  <th className="no-print px-4 py-3.5 text-center">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {dailyClosingRows.map((day) => {
                  const margin =
                    day.revenue > 0 ? ((day.profit / day.revenue) * 100).toFixed(1) : '0.0';
                  return (
                    <tr key={day.dateKey} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        <span>{day.label}</span>
                        <span className="ml-2 font-mono text-xs text-slate-400 tabular-nums">
                          {day.dateKey}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-slate-700 tabular-nums">
                        {day.transactionCount}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-slate-700 tabular-nums">
                        {day.totalQty}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(day.revenue)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                        {formatRupiah(day.cost)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                          day.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatRupiah(day.profit)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600 tabular-nums">
                        {margin}%
                      </td>
                      <td className="no-print px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleSelectDayForDetail(day.dateKey)}
                          className="text-xs font-semibold text-emerald-700 hover:text-emerald-600 cursor-pointer"
                        >
                          Lihat Transaksi
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-100 text-sm font-bold">
                <tr>
                  <td className="px-4 py-3.5 text-slate-700">TOTAL</td>
                  <td className="px-4 py-3.5 text-center font-mono text-slate-800 tabular-nums">
                    {filteredSummary.transactionCount}
                  </td>
                  <td className="px-4 py-3.5 text-center font-mono text-slate-800 tabular-nums">
                    {filteredSummary.totalQty}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums">
                    {formatRupiah(filteredSummary.grandTotal)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                    {formatRupiah(filteredSummary.totalCost)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums">
                    {formatRupiah(filteredSummary.totalProfit)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs text-slate-700 tabular-nums">
                    {filteredSummary.grandTotal > 0
                      ? `${((filteredSummary.totalProfit / filteredSummary.grandTotal) * 100).toFixed(1)}%`
                      : '0.0%'}
                  </td>
                  <td className="no-print px-4 py-3.5" />
                </tr>
              </tfoot>
            </table>
          </div>
        ) : displayMode === 'detail' ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700">
                  <th className="w-14 px-3 py-3.5 text-center">No</th>
                  <th className="px-4 py-3.5">Tanggal &amp; Waktu</th>
                  <th className="px-4 py-3.5">Merek / Keterangan</th>
                  <th className="px-4 py-3.5 text-center">Qty</th>
                  <th className="px-4 py-3.5 text-right">Harga Jual</th>
                  <th className="px-4 py-3.5 text-right">Modal Satuan</th>
                  <th className="px-4 py-3.5 text-right">Subtotal</th>
                  <th className="px-4 py-3.5 text-right">Laba</th>
                  <th className="no-print w-24 px-3 py-3.5 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredEntries.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3 py-3 text-center font-mono font-semibold text-slate-600 tabular-nums">
                      {item.nomor}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {item.timestamp}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <span>{item.category}</span>
                      {item.customName && (
                        <span className="ml-2 text-xs font-normal text-amber-800">
                          — {item.customName}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-slate-700 tabular-nums">
                      {item.qty}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-700 tabular-nums">
                      {formatRupiah(item.unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums">
                      {item.costPrice > 0 ? formatRupiah(item.costPrice) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatRupiah(item.total)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                        item.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatRupiah(item.profit)}
                    </td>
                    <td className="no-print px-3 py-3 text-center">
                      <div className="inline-flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditEntry(item)}
                          title="Edit baris ini"
                          aria-label={`Edit data nomor ${item.nomor}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(item)}
                          title="Hapus baris ini"
                          aria-label={`Hapus data nomor ${item.nomor}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 bg-slate-100 text-sm font-bold">
                <tr>
                  <td colSpan={3} className="px-4 py-3.5 text-slate-700">
                    TOTAL ({filteredSummary.transactionCount} transaksi)
                  </td>
                  <td className="px-4 py-3.5 text-center font-mono text-slate-800 tabular-nums">
                    {filteredSummary.totalQty}
                  </td>
                  <td className="px-4 py-3.5" />
                  <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                    {formatRupiah(filteredSummary.totalCost)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums">
                    {formatRupiah(filteredSummary.grandTotal)}
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums">
                    {formatRupiah(filteredSummary.totalProfit)}
                  </td>
                  <td className="no-print px-3 py-3.5" />
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 text-xs font-semibold tracking-wide text-slate-700">
                  <th className="w-14 px-3 py-3.5 text-center">No</th>
                  <th className="px-3 py-3.5">Tanggal</th>
                  {matrixBrandColumns.map((cat) => (
                    <th key={cat} className="px-4 py-3.5 text-right">
                      {cat}
                    </th>
                  ))}
                  <th className="px-4 py-3.5 text-right text-emerald-700">Laba</th>
                  <th className="no-print w-24 px-3 py-3.5 text-center">Aksi</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredEntries.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-3 py-3 text-center font-mono font-semibold text-slate-600 tabular-nums">
                      {item.nomor}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-500 tabular-nums">
                      {item.dateKey}
                    </td>

                    {matrixBrandColumns.map((cat) => {
                      if (item.category !== cat) {
                        return (
                          <td
                            key={cat}
                            className="px-4 py-3 text-right font-mono text-slate-300 tabular-nums"
                          >
                            -
                          </td>
                        );
                      }

                      return (
                        <td
                          key={cat}
                          className="bg-emerald-50/40 px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums"
                        >
                          {item.customName && (
                            <span className="block font-sans text-xs font-semibold text-amber-800">
                              {item.customName}
                            </span>
                          )}
                          <span>{formatRupiah(item.total)}</span>
                          {item.qty > 1 && (
                            <span className="block text-xs font-normal text-slate-500">
                              {item.qty}x @ {formatNumberDots(item.unitPrice)}
                            </span>
                          )}
                        </td>
                      );
                    })}

                    <td
                      className={`px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums ${
                        item.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatRupiah(item.profit)}
                    </td>

                    <td className="no-print px-3 py-3 text-center">
                      <div className="inline-flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => onEditEntry(item)}
                          title="Edit baris ini"
                          aria-label={`Edit data nomor ${item.nomor}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDelete(item)}
                          title="Hapus baris ini"
                          aria-label={`Hapus data nomor ${item.nomor}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>

              <tfoot className="border-t-2 border-slate-300 bg-slate-100 text-sm font-bold">
                <tr>
                  <td
                    colSpan={2}
                    className="px-3 py-3.5 text-center text-xs font-semibold text-slate-700"
                  >
                    TOTAL
                  </td>
                  {matrixBrandColumns.map((cat) => (
                    <td
                      key={cat}
                      className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums"
                    >
                      {formatRupiah(filteredSummary.categoryTotals[cat] ?? 0)}
                    </td>
                  ))}
                  <td className="px-4 py-3.5 text-right font-mono text-emerald-700 tabular-nums">
                    {formatRupiah(filteredSummary.totalProfit)}
                  </td>
                  <td className="no-print px-3 py-3.5 text-center font-mono text-xs text-slate-700 tabular-nums">
                    {formatRupiah(filteredSummary.grandTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
