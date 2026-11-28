export const DEFAULT_BRAND_SEEDS: ReadonlyArray<{
  id: string;
  name: string;
  defaultPrice: number;
  costPrice: number;
  stock: number;
  lowStockThreshold: number;
  isOther: boolean;
}> = [
  {
    id: 'neslite',
    name: 'NESLITE',
    defaultPrice: 0,
    costPrice: 0,
    stock: 0,
    lowStockThreshold: 5,
    isOther: false,
  },
  {
    id: '76_apel',
    name: '76 APEL',
    defaultPrice: 0,
    costPrice: 0,
    stock: 0,
    lowStockThreshold: 5,
    isOther: false,
  },
  {
    id: 'refil',
    name: 'REFIL',
    defaultPrice: 0,
    costPrice: 0,
    stock: 0,
    lowStockThreshold: 5,
    isOther: false,
  },
  {
    id: 'garpit',
    name: 'GARPIT',
    defaultPrice: 0,
    costPrice: 0,
    stock: 0,
    lowStockThreshold: 5,
    isOther: false,
  },
  {
    id: 'samsu',
    name: 'SAMSU',
    defaultPrice: 0,
    costPrice: 0,
    stock: 0,
    lowStockThreshold: 5,
    isOther: false,
  },
  {
    id: 'magnum',
    name: 'MAGNUM',
    defaultPrice: 0,
    costPrice: 0,
    stock: 0,
    lowStockThreshold: 5,
    isOther: false,
  },
  {
    id: 'dan_lain_lain',
    name: 'DAN LAIN LAIN',
    defaultPrice: 0,
    costPrice: 0,
    stock: 0,
    lowStockThreshold: 0,
    isOther: true,
  },
];

export type ViewMode = 'input' | 'table' | 'brands';
export type TableDisplayMode = 'matrix' | 'detail' | 'daily';
export type DatePreset = 'all' | 'today' | 'week' | 'month' | 'custom';

export type SortField = 'nomor' | 'soldAt' | 'total' | 'profit' | 'category';
export type SortDirection = 'asc' | 'desc';

export type ToastType = 'success' | 'error' | 'info';

export interface BrandItem {
  id: string;
  name: string;
  defaultPrice: number;
  costPrice: number;
  stock: number;
  lowStockThreshold: number;
  sortOrder: number;
  isOther: boolean;
}

export interface BrandInputPayload {
  name: string;
  defaultPrice: number;
  costPrice: number;
  stock: number;
  lowStockThreshold: number;
  isOther: boolean;
}

export interface SaleEntry {
  id: string;
  nomor: number;
  brandId: string;
  category: string;
  customName: string;
  unitPrice: number;
  costPrice: number;
  qty: number;
  total: number;
  profit: number;
  soldAt: string;
  dateKey: string;
  timestamp: string;
}

export interface SaleInputPayload {
  nomor: number;
  brandId: string;
  category: string;
  customName: string;
  unitPrice: number;
  costPrice: number;
  qty: number;
  soldAt?: string;
}

export interface SalesSummary {
  grandTotal: number;
  totalCost: number;
  totalProfit: number;
  totalQty: number;
  transactionCount: number;
  categoryTotals: Record<string, number>;
  categoryProfits: Record<string, number>;
  categoryQtys: Record<string, number>;
  topCategory: string | null;
  topAmount: number;
}

export interface DailyClosingSummary {
  dateKey: string;
  label: string;
  transactionCount: number;
  totalQty: number;
  revenue: number;
  cost: number;
  profit: number;
}

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}
