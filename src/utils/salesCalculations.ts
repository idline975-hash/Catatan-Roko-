import {readSheet} from 'read-excel-file/browser';
import writeXlsxFile, {type CellObject, type Row, type SheetData} from 'write-excel-file/browser';
import {
  type BrandItem,
  type DailyClosingSummary,
  type DatePreset,
  type SaleEntry,
  type SalesSummary,
  type SortDirection,
  type SortField,
} from '../types/sales';
import {
  formatDateKeyLabel,
  formatRupiah,
  formatTimestamp,
  generateEntryId,
  parseDigits,
  parseTimestampToDateMeta,
  sanitizeBrandId,
  sanitizeCsvCell,
  toLocalDateKey,
} from './formatters';

export interface SalesFilterOptions {
  categoryFilter: string;
  searchQuery: string;
  datePreset: DatePreset;
  startDate: string;
  endDate: string;
  sortField: SortField;
  sortDirection: SortDirection;
}

export interface ImportSalesResult {
  importedEntries: SaleEntry[];
  newBrands: BrandItem[];
  skippedRows: number;
}

export function computeNextNomor(entries: readonly SaleEntry[]): number {
  let maxNo = 0;
  for (let i = 0; i < entries.length; i++) {
    const n = Number(entries[i].nomor);
    if (Number.isFinite(n) && n > maxNo) {
      maxNo = n;
    }
  }
  return maxNo + 1;
}

export function resolveDateBounds(
  preset: DatePreset,
  customStart: string,
  customEnd: string,
): {startKey: string | null; endKey: string | null} {
  const today = new Date();
  const todayKey = toLocalDateKey(today);

  if (preset === 'today') {
    return {startKey: todayKey, endKey: todayKey};
  }

  if (preset === 'week') {
    const weekAgo = new Date(today);
    weekAgo.setDate(today.getDate() - 6);
    return {startKey: toLocalDateKey(weekAgo), endKey: todayKey};
  }

  if (preset === 'month') {
    const monthStart = `${todayKey.slice(0, 7)}-01`;
    return {startKey: monthStart, endKey: todayKey};
  }

  if (preset === 'custom') {
    return {
      startKey: customStart || null,
      endKey: customEnd || null,
    };
  }

  return {startKey: null, endKey: null};
}

export function computeSalesSummary(
  entries: readonly SaleEntry[],
  brands: readonly BrandItem[],
): SalesSummary {
  const categoryTotals: Record<string, number> = {};
  const categoryProfits: Record<string, number> = {};
  const categoryQtys: Record<string, number> = {};

  for (const b of brands) {
    categoryTotals[b.name] = 0;
    categoryProfits[b.name] = 0;
    categoryQtys[b.name] = 0;
  }

  let grandTotal = 0;
  let totalCost = 0;
  let totalProfit = 0;
  let totalQty = 0;

  for (let i = 0; i < entries.length; i++) {
    const item = entries[i];
    grandTotal += item.total;
    totalCost += item.costPrice * item.qty;
    totalProfit += item.profit;
    totalQty += item.qty;

    categoryTotals[item.category] = (categoryTotals[item.category] ?? 0) + item.total;
    categoryProfits[item.category] = (categoryProfits[item.category] ?? 0) + item.profit;
    categoryQtys[item.category] = (categoryQtys[item.category] ?? 0) + item.qty;
  }

  let topCategory: string | null = null;
  let topAmount = 0;
  for (const [cat, amount] of Object.entries(categoryTotals)) {
    if (amount > topAmount) {
      topAmount = amount;
      topCategory = cat;
    }
  }

  return {
    grandTotal,
    totalCost,
    totalProfit,
    totalQty,
    transactionCount: entries.length,
    categoryTotals,
    categoryProfits,
    categoryQtys,
    topCategory,
    topAmount,
  };
}

export function computeDailyClosing(
  entries: readonly SaleEntry[],
): DailyClosingSummary[] {
  const map = new Map<string, DailyClosingSummary>();

  for (let i = 0; i < entries.length; i++) {
    const item = entries[i];
    const existing = map.get(item.dateKey);
    const itemCost = item.costPrice * item.qty;
    if (existing) {
      existing.transactionCount += 1;
      existing.totalQty += item.qty;
      existing.revenue += item.total;
      existing.cost += itemCost;
      existing.profit += item.profit;
    } else {
      map.set(item.dateKey, {
        dateKey: item.dateKey,
        label: formatDateKeyLabel(item.dateKey),
        transactionCount: 1,
        totalQty: item.qty,
        revenue: item.total,
        cost: itemCost,
        profit: item.profit,
      });
    }
  }

  return Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
}

export function filterAndSortSales(
  entries: readonly SaleEntry[],
  options: SalesFilterOptions,
): SaleEntry[] {
  const normalizedQuery = options.searchQuery.trim().toLowerCase();
  const {startKey, endKey} = resolveDateBounds(
    options.datePreset,
    options.startDate,
    options.endDate,
  );

  const filtered = entries.filter((item) => {
    if (options.categoryFilter !== 'ALL' && item.category !== options.categoryFilter) {
      return false;
    }
    if (startKey && item.dateKey < startKey) {
      return false;
    }
    if (endKey && item.dateKey > endKey) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return (
      String(item.nomor).includes(normalizedQuery) ||
      item.category.toLowerCase().includes(normalizedQuery) ||
      item.customName.toLowerCase().includes(normalizedQuery) ||
      item.dateKey.includes(normalizedQuery)
    );
  });

  const multiplier = options.sortDirection === 'asc' ? 1 : -1;
  return filtered.sort((a, b) => {
    let primary = 0;
    if (options.sortField === 'nomor') {
      primary = a.nomor - b.nomor;
    } else if (options.sortField === 'total') {
      primary = a.total - b.total;
    } else if (options.sortField === 'profit') {
      primary = a.profit - b.profit;
    } else if (options.sortField === 'soldAt') {
      primary = a.soldAt.localeCompare(b.soldAt);
    } else if (options.sortField === 'category') {
      primary = a.category.localeCompare(b.category);
    }

    if (primary !== 0) {
      return primary * multiplier;
    }
    return (a.nomor - b.nomor) * multiplier;
  });
}

function getExportBrandColumns(
  entries: readonly SaleEntry[],
  brands: readonly BrandItem[],
): string[] {
  const names = brands.map((b) => b.name);
  const seen = new Set(names);
  for (const e of entries) {
    if (!seen.has(e.category)) {
      seen.add(e.category);
      names.push(e.category);
    }
  }
  return names;
}

export async function exportSalesToExcel(
  entries: readonly SaleEntry[],
  brands: readonly BrandItem[],
): Promise<boolean> {
  if (entries.length === 0) {
    return false;
  }

  const sortedEntries = [...entries].sort((a, b) => a.nomor - b.nomor);
  const brandColumns = getExportBrandColumns(sortedEntries, brands);
  const summary = computeSalesSummary(sortedEntries, brands);
  const dailyRows = computeDailyClosing(sortedEntries);

  const countByCategory: Record<string, number> = {};
  let maxCustomLen = 18;
  let maxTimeLen = 18;

  for (const cat of brandColumns) {
    countByCategory[cat] = 0;
  }

  for (const item of sortedEntries) {
    countByCategory[item.category] = (countByCategory[item.category] ?? 0) + 1;
    if (item.customName.length > maxCustomLen) {
      maxCustomLen = Math.min(40, item.customName.length + 3);
    }
    if (item.timestamp.length > maxTimeLen) {
      maxTimeLen = Math.min(24, item.timestamp.length + 2);
    }
  }

  const exportDateDisplay = new Date().toLocaleString('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  // No + N brand columns + Keterangan + Qty + Modal + Subtotal + Laba + Waktu Input
  const totalColumns = 1 + brandColumns.length + 6;

  const titleRow: Row = [
    {
      value: 'LAPORAN REKAPITULASI PENJUALAN ROKOK',
      type: String,
      columnSpan: totalColumns,
      fontWeight: 'bold',
      fontSize: 13,
      textColor: '#FFFFFF',
      backgroundColor: '#0F172A',
      align: 'center',
      alignVertical: 'center',
      height: 30,
    },
  ];

  const metaRow: Row = [
    {
      value: `Diekspor: ${exportDateDisplay}  |  Transaksi: ${summary.transactionCount}  |  Bungkus: ${summary.totalQty}  |  Omzet: ${formatRupiah(summary.grandTotal)}  |  Laba: ${formatRupiah(summary.totalProfit)}`,
      type: String,
      columnSpan: totalColumns,
      fontSize: 10,
      textColor: '#334155',
      backgroundColor: '#F1F5F9',
      align: 'center',
      alignVertical: 'center',
      height: 22,
      bottomBorderStyle: 'thin',
      bottomBorderColor: '#CBD5E1',
    },
  ];

  const spacerRow: Row = [{value: '', height: 10}];

  const headerStyle: Partial<CellObject> = {
    fontWeight: 'bold',
    fontSize: 10,
    textColor: '#FFFFFF',
    backgroundColor: '#1E293B',
    borderStyle: 'thin',
    borderColor: '#475569',
    alignVertical: 'center',
    height: 26,
  };

  const tableHeaders: Row = [
    {...headerStyle, value: 'No', type: String, align: 'center'},
    ...brandColumns.map(
      (cat): CellObject => ({
        ...headerStyle,
        value: cat,
        type: String,
        align: 'right',
      }),
    ),
    {...headerStyle, value: 'Keterangan Lain-Lain', type: String, align: 'left'},
    {...headerStyle, value: 'Qty', type: String, align: 'center'},
    {...headerStyle, value: 'Total Modal', type: String, align: 'right'},
    {...headerStyle, value: 'Subtotal', type: String, align: 'right'},
    {...headerStyle, value: 'Laba', type: String, align: 'right'},
    {...headerStyle, value: 'Waktu Input', type: String, align: 'center'},
  ];

  const dataRows: Row[] = sortedEntries.map((item, idx) => {
    const rowBg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    const baseCell: Partial<CellObject> = {
      fontSize: 10,
      textColor: '#0F172A',
      backgroundColor: rowBg,
      borderStyle: 'thin',
      borderColor: '#E2E8F0',
      alignVertical: 'center',
      height: 21,
    };

    const brandCells: CellObject[] = brandColumns.map((cat) =>
      item.category === cat
        ? {
            ...baseCell,
            value: item.total,
            type: Number,
            format: '#,##0',
            align: 'right',
            fontWeight: 'bold',
          }
        : {
            ...baseCell,
            value: undefined,
            align: 'right',
          },
    );

    return [
      {...baseCell, value: item.nomor, type: Number, format: '0', align: 'center'},
      ...brandCells,
      {
        ...baseCell,
        value: item.customName || '-',
        type: String,
        align: item.customName ? 'left' : 'center',
        textColor: item.customName ? '#0F172A' : '#94A3B8',
      },
      {...baseCell, value: item.qty, type: Number, format: '0', align: 'center'},
      {
        ...baseCell,
        value: item.costPrice * item.qty,
        type: Number,
        format: '"Rp "#,##0',
        align: 'right',
      },
      {
        ...baseCell,
        value: item.total,
        type: Number,
        format: '"Rp "#,##0',
        align: 'right',
        fontWeight: 'bold',
      },
      {
        ...baseCell,
        value: item.profit,
        type: Number,
        format: '"Rp "#,##0',
        align: 'right',
        textColor: item.profit >= 0 ? '#065F46' : '#BE123C',
      },
      {...baseCell, value: item.timestamp, type: String, align: 'center', textColor: '#475569'},
    ];
  });

  const totalCellBase: Partial<CellObject> = {
    fontWeight: 'bold',
    fontSize: 10,
    textColor: '#065F46',
    backgroundColor: '#ECFDF5',
    borderStyle: 'thin',
    borderColor: '#A7F3D0',
    topBorderStyle: 'medium',
    topBorderColor: '#10B981',
    bottomBorderStyle: 'medium',
    bottomBorderColor: '#10B981',
    alignVertical: 'center',
    height: 26,
  };

  const totalRow: Row = [
    {...totalCellBase, value: 'TOTAL', type: String, align: 'center'},
    ...brandColumns.map(
      (cat): CellObject => ({
        ...totalCellBase,
        value: summary.categoryTotals[cat] ?? 0,
        type: Number,
        format: '#,##0',
        align: 'right',
      }),
    ),
    {...totalCellBase, value: '', type: String, align: 'center'},
    {...totalCellBase, value: summary.totalQty, type: Number, format: '0', align: 'center'},
    {
      ...totalCellBase,
      value: summary.totalCost,
      type: Number,
      format: '"Rp "#,##0',
      align: 'right',
    },
    {
      ...totalCellBase,
      value: summary.grandTotal,
      type: Number,
      format: '"Rp "#,##0',
      align: 'right',
      backgroundColor: '#D1FAE5',
    },
    {
      ...totalCellBase,
      value: summary.totalProfit,
      type: Number,
      format: '"Rp "#,##0',
      align: 'right',
      backgroundColor: '#D1FAE5',
    },
    {...totalCellBase, value: '', type: String, align: 'center'},
  ];

  const mainSheetData: SheetData = [
    titleRow,
    metaRow,
    spacerRow,
    tableHeaders,
    ...dataRows,
    totalRow,
  ];

  // Sheet 2: Ringkasan Merek
  const summaryTitleRow: Row = [
    {
      value: 'RINGKASAN PENJUALAN & LABA PER MEREK',
      type: String,
      columnSpan: 6,
      fontWeight: 'bold',
      fontSize: 12,
      textColor: '#FFFFFF',
      backgroundColor: '#0F172A',
      align: 'center',
      alignVertical: 'center',
      height: 28,
    },
  ];

  const summaryHeaderRow: Row = [
    {...headerStyle, value: 'Merek / Kategori', type: String, align: 'left'},
    {...headerStyle, value: 'Transaksi', type: String, align: 'center'},
    {...headerStyle, value: 'Bungkus', type: String, align: 'center'},
    {...headerStyle, value: 'Omzet', type: String, align: 'right'},
    {...headerStyle, value: 'Laba Bersih', type: String, align: 'right'},
    {...headerStyle, value: 'Porsi (%)', type: String, align: 'right'},
  ];

  const summaryRows: Row[] = brandColumns.map((cat, idx) => {
    const rowBg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    const baseCell: Partial<CellObject> = {
      fontSize: 10,
      textColor: '#0F172A',
      backgroundColor: rowBg,
      borderStyle: 'thin',
      borderColor: '#E2E8F0',
      alignVertical: 'center',
      height: 22,
    };
    const amount = summary.categoryTotals[cat] ?? 0;
    const profit = summary.categoryProfits[cat] ?? 0;
    const qty = summary.categoryQtys[cat] ?? 0;
    const share = summary.grandTotal > 0 ? amount / summary.grandTotal : 0;

    return [
      {...baseCell, value: cat, type: String, align: 'left', fontWeight: 'bold'},
      {...baseCell, value: countByCategory[cat] ?? 0, type: Number, format: '0', align: 'center'},
      {...baseCell, value: qty, type: Number, format: '0', align: 'center'},
      {...baseCell, value: amount, type: Number, format: '"Rp "#,##0', align: 'right'},
      {...baseCell, value: profit, type: Number, format: '"Rp "#,##0', align: 'right'},
      {...baseCell, value: share, type: Number, format: '0.0%', align: 'right'},
    ];
  });

  const summaryTotalRow: Row = [
    {...totalCellBase, value: 'GRAND TOTAL', type: String, align: 'left'},
    {...totalCellBase, value: summary.transactionCount, type: Number, format: '0', align: 'center'},
    {...totalCellBase, value: summary.totalQty, type: Number, format: '0', align: 'center'},
    {
      ...totalCellBase,
      value: summary.grandTotal,
      type: Number,
      format: '"Rp "#,##0',
      align: 'right',
      backgroundColor: '#D1FAE5',
    },
    {
      ...totalCellBase,
      value: summary.totalProfit,
      type: Number,
      format: '"Rp "#,##0',
      align: 'right',
      backgroundColor: '#D1FAE5',
    },
    {...totalCellBase, value: 1, type: Number, format: '0.0%', align: 'right'},
  ];

  // Sheet 3: Tutup Buku Harian
  const dailyTitleRow: Row = [
    {
      value: 'REKAP TUTUP BUKU HARIAN',
      type: String,
      columnSpan: 6,
      fontWeight: 'bold',
      fontSize: 12,
      textColor: '#FFFFFF',
      backgroundColor: '#0F172A',
      align: 'center',
      alignVertical: 'center',
      height: 28,
    },
  ];

  const dailyHeaderRow: Row = [
    {...headerStyle, value: 'Tanggal', type: String, align: 'left'},
    {...headerStyle, value: 'Transaksi', type: String, align: 'center'},
    {...headerStyle, value: 'Bungkus', type: String, align: 'center'},
    {...headerStyle, value: 'Omzet', type: String, align: 'right'},
    {...headerStyle, value: 'Modal', type: String, align: 'right'},
    {...headerStyle, value: 'Laba Bersih', type: String, align: 'right'},
  ];

  const dailySheetRows: Row[] = dailyRows.map((day, idx) => {
    const rowBg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    const baseCell: Partial<CellObject> = {
      fontSize: 10,
      textColor: '#0F172A',
      backgroundColor: rowBg,
      borderStyle: 'thin',
      borderColor: '#E2E8F0',
      alignVertical: 'center',
      height: 22,
    };

    return [
      {...baseCell, value: day.label, type: String, align: 'left', fontWeight: 'bold'},
      {...baseCell, value: day.transactionCount, type: Number, format: '0', align: 'center'},
      {...baseCell, value: day.totalQty, type: Number, format: '0', align: 'center'},
      {...baseCell, value: day.revenue, type: Number, format: '"Rp "#,##0', align: 'right'},
      {...baseCell, value: day.cost, type: Number, format: '"Rp "#,##0', align: 'right'},
      {...baseCell, value: day.profit, type: Number, format: '"Rp "#,##0', align: 'right'},
    ];
  });

  const dateStr = toLocalDateKey();
  await writeXlsxFile(
    [
      {
        sheet: 'Rekap Penjualan',
        data: mainSheetData,
        orientation: 'landscape',
        stickyRowsCount: 4,
        columns: [
          {width: 7},
          ...brandColumns.map((col) => ({width: Math.max(14, col.length + 4)})),
          {width: maxCustomLen},
          {width: 8},
          {width: 16},
          {width: 17},
          {width: 16},
          {width: maxTimeLen},
        ],
      },
      {
        sheet: 'Ringkasan Merek',
        data: [summaryTitleRow, spacerRow, summaryHeaderRow, ...summaryRows, summaryTotalRow],
        stickyRowsCount: 3,
        columns: [
          {width: 24},
          {width: 14},
          {width: 14},
          {width: 20},
          {width: 20},
          {width: 14},
        ],
      },
      {
        sheet: 'Tutup Buku Harian',
        data: [dailyTitleRow, spacerRow, dailyHeaderRow, ...dailySheetRows],
        stickyRowsCount: 3,
        columns: [
          {width: 24},
          {width: 14},
          {width: 14},
          {width: 20},
          {width: 20},
          {width: 20},
        ],
      },
    ],
    {
      fontFamily: 'Calibri',
      fontSize: 10,
    },
  ).toFile(`Rekap_Penjualan_Rokok_${dateStr}.xlsx`);

  return true;
}

export function exportSalesToCsv(
  entries: readonly SaleEntry[],
  brands: readonly BrandItem[],
): boolean {
  if (entries.length === 0) {
    return false;
  }

  const sortedEntries = [...entries].sort((a, b) => a.nomor - b.nomor);
  const brandColumns = getExportBrandColumns(sortedEntries, brands);
  const summary = computeSalesSummary(sortedEntries, brands);

  const headers = [
    'No',
    ...brandColumns,
    'Keterangan Lain-Lain',
    'Qty',
    'Modal Satuan',
    'Subtotal',
    'Laba',
    'Tanggal',
    'Waktu Input',
  ];
  const lines: string[] = [headers.map(sanitizeCsvCell).join(';')];

  for (const item of sortedEntries) {
    const catCells = brandColumns.map((cat) => (item.category === cat ? item.total : ''));
    lines.push(
      [
        item.nomor,
        ...catCells,
        sanitizeCsvCell(item.customName || '-'),
        item.qty,
        item.costPrice,
        item.total,
        item.profit,
        item.dateKey,
        sanitizeCsvCell(item.timestamp),
      ].join(';'),
    );
  }

  lines.push(
    [
      'TOTAL',
      ...brandColumns.map((cat) => summary.categoryTotals[cat] ?? 0),
      '',
      summary.totalQty,
      summary.totalCost,
      summary.grandTotal,
      summary.totalProfit,
      '',
      '',
    ].join(';'),
  );

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStr = toLocalDateKey();
  link.href = url;
  link.download = `Rekap_Penjualan_Rokok_${dateStr}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return true;
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseNumericCell(val: unknown): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  if (typeof val === 'string') {
    return parseDigits(val);
  }
  return 0;
}

export async function importSalesFromFile(
  file: File,
  existingBrands: readonly BrandItem[],
  startingNomor: number,
): Promise<ImportSalesResult> {
  const lowerName = file.name.toLowerCase();
  let rows: unknown[][] = [];

  if (lowerName.endsWith('.csv') || lowerName.endsWith('.txt')) {
    const rawText = await file.text();
    const cleanText = rawText.replace(/^\uFEFF/, '');
    const rawLines = cleanText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (rawLines.length < 2) {
      return {importedEntries: [], newBrands: [], skippedRows: 0};
    }
    const headerLine = rawLines[0];
    const semicolonCount = (headerLine.match(/;/g) || []).length;
    const commaCount = (headerLine.match(/,/g) || []).length;
    const delimiter = semicolonCount >= commaCount ? ';' : ',';
    rows = rawLines.map((line) => parseCsvLine(line, delimiter));
  } else {
    const sheetRows = await readSheet(file);
    rows = sheetRows.map((r) => r.map((cell) => cell ?? ''));
  }

  // Locate header row (skip optional title/meta rows in exported Excel sheets)
  let headerIdx = -1;
  for (let i = 0; i < Math.min(10, rows.length); i++) {
    const rowUpper = rows[i].map((c) => String(c ?? '').trim().toUpperCase());
    if (
      rowUpper.includes('NO') ||
      rowUpper.includes('MEREK') ||
      rowUpper.includes('KATEGORI') ||
      rowUpper.includes('SUBTOTAL') ||
      rowUpper.includes('HARGA')
    ) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1 || headerIdx >= rows.length - 1) {
    return {importedEntries: [], newBrands: [], skippedRows: rows.length};
  }

  const rawHeaders = rows[headerIdx].map((c) => String(c ?? '').trim());
  const upperHeaders = rawHeaders.map((h) => h.toUpperCase());

  const brandMap = new Map<string, BrandItem>();
  for (const b of existingBrands) {
    brandMap.set(b.name.toUpperCase(), b);
  }
  const newBrands: BrandItem[] = [];

  const getOrCreateBrand = (rawName: string): BrandItem => {
    const cleanName = rawName.trim().slice(0, 60);
    const key = cleanName.toUpperCase();
    const found = brandMap.get(key);
    if (found) return found;

    let candidateId = sanitizeBrandId(cleanName);
    const existingIds = new Set(Array.from(brandMap.values()).map((b) => b.id));
    if (existingIds.has(candidateId)) {
      candidateId = `${candidateId}_${Date.now().toString(36).slice(-4)}`;
    }
    const created: BrandItem = {
      id: candidateId,
      name: cleanName,
      defaultPrice: 0,
      costPrice: 0,
      stock: 0,
      lowStockThreshold: 5,
      sortOrder: brandMap.size + newBrands.length,
      isOther: key === 'DAN LAIN LAIN',
    };
    brandMap.set(key, created);
    newBrands.push(created);
    return created;
  };

  const reservedCols = new Set([
    'NO',
    'KETERANGAN LAIN-LAIN',
    'KETERANGAN',
    'QTY',
    'JUMLAH',
    'MODAL SATUAN',
    'TOTAL MODAL',
    'HARGA MODAL',
    'MODAL',
    'HARGA SATUAN',
    'HARGA',
    'SUBTOTAL',
    'TOTAL',
    'LABA',
    'PROFIT',
    'TANGGAL',
    'WAKTU INPUT',
    'MEREK',
    'KATEGORI',
    'NAMA BARANG',
  ]);

  const noIdx = upperHeaders.indexOf('NO');
  const categoryColIdx = upperHeaders.findIndex(
    (h) => h === 'MEREK' || h === 'KATEGORI',
  );
  const customIdx = upperHeaders.findIndex(
    (h) => h === 'KETERANGAN LAIN-LAIN' || h === 'KETERANGAN' || h === 'NAMA BARANG',
  );
  const qtyIdx = upperHeaders.findIndex((h) => h === 'QTY' || h === 'JUMLAH');
  const unitPriceIdx = upperHeaders.findIndex(
    (h) => h === 'HARGA SATUAN' || h === 'HARGA',
  );
  const totalModalIdx = upperHeaders.indexOf('TOTAL MODAL');
  const unitModalIdx = upperHeaders.findIndex(
    (h) => h === 'MODAL SATUAN' || h === 'HARGA MODAL' || h === 'MODAL',
  );
  const subtotalIdx = upperHeaders.findIndex(
    (h) => h === 'SUBTOTAL' || h === 'TOTAL',
  );
  const dateIdx = upperHeaders.indexOf('TANGGAL');
  const timeIdx = upperHeaders.indexOf('WAKTU INPUT');

  // Identify matrix brand columns if there's no explicit Merek/Kategori column
  const matrixBrandCols: {index: number; name: string}[] = [];
  if (categoryColIdx === -1) {
    rawHeaders.forEach((header, idx) => {
      const upper = header.toUpperCase();
      if (header && !reservedCols.has(upper)) {
        matrixBrandCols.push({index: idx, name: header});
      }
    });
  }

  const importedEntries: SaleEntry[] = [];
  let nextNo = startingNomor;
  let skippedRows = 0;

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.every((cell) => String(cell ?? '').trim() === '')) {
      continue;
    }

    const firstCellUpper = String(row[0] ?? '').trim().toUpperCase();
    if (firstCellUpper === 'TOTAL' || firstCellUpper === 'GRAND TOTAL') {
      continue;
    }

    let brandName = '';
    let rowTotal = subtotalIdx >= 0 ? parseNumericCell(row[subtotalIdx]) : 0;

    if (categoryColIdx >= 0) {
      brandName = String(row[categoryColIdx] ?? '').trim();
    } else {
      for (const col of matrixBrandCols) {
        const val = parseNumericCell(row[col.index]);
        if (val > 0) {
          brandName = col.name;
          if (rowTotal <= 0) {
            rowTotal = val;
          }
          break;
        }
      }
    }

    const qty = qtyIdx >= 0 ? Math.max(1, parseNumericCell(row[qtyIdx])) : 1;
    let unitPrice =
      unitPriceIdx >= 0 ? parseNumericCell(row[unitPriceIdx]) : 0;

    if (rowTotal <= 0 && unitPrice > 0) {
      rowTotal = unitPrice * qty;
    }
    if (unitPrice <= 0 && rowTotal > 0) {
      unitPrice = Math.round(rowTotal / qty);
    }

    if (!brandName || rowTotal <= 0 || unitPrice <= 0) {
      skippedRows += 1;
      continue;
    }

    const brand = getOrCreateBrand(brandName);

    let costPrice = brand.costPrice;
    if (unitModalIdx >= 0) {
      const parsedUnitModal = parseNumericCell(row[unitModalIdx]);
      if (parsedUnitModal > 0) costPrice = parsedUnitModal;
    } else if (totalModalIdx >= 0) {
      const parsedTotalModal = parseNumericCell(row[totalModalIdx]);
      if (parsedTotalModal > 0) costPrice = Math.round(parsedTotalModal / qty);
    }

    const rawNo = noIdx >= 0 ? parseNumericCell(row[noIdx]) : 0;
    const nomor = rawNo >= 1 ? rawNo : nextNo;
    nextNo = Math.max(nextNo + 1, nomor + 1);

    const rawCustom = customIdx >= 0 ? String(row[customIdx] ?? '').trim() : '';
    const customName = rawCustom === '-' ? '' : rawCustom.slice(0, 100);

    const rawDateCell = dateIdx >= 0 ? row[dateIdx] : undefined;
    const rawTimeCell = timeIdx >= 0 ? row[timeIdx] : undefined;
    const dateInputStr =
      rawDateCell instanceof Date
        ? rawDateCell.toISOString()
        : rawDateCell
          ? String(rawDateCell)
          : undefined;
    const timeInputStr =
      rawTimeCell instanceof Date
        ? formatTimestamp(rawTimeCell)
        : rawTimeCell
          ? String(rawTimeCell)
          : undefined;

    const dateMeta = parseTimestampToDateMeta(timeInputStr, dateInputStr);
    const total = Math.round(rowTotal);
    const profit = total - costPrice * qty;

    importedEntries.push({
      id: generateEntryId(),
      nomor,
      brandId: brand.id,
      category: brand.name,
      customName,
      unitPrice,
      costPrice,
      qty,
      total,
      profit,
      soldAt: dateMeta.soldAt,
      dateKey: dateMeta.dateKey,
      timestamp: dateMeta.timestamp,
    });
  }

  return {
    importedEntries,
    newBrands,
    skippedRows,
  };
}
