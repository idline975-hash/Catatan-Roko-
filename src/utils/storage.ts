import {
  DEFAULT_BRAND_SEEDS,
  type BrandItem,
  type SaleEntry,
} from '../types/sales';
import {
  generateEntryId,
  parseTimestampToDateMeta,
  sanitizeBrandId,
} from './formatters';

export const STORAGE_KEY = 'rekap_penjualan_rokok_v1';
export const BRANDS_STORAGE_KEY = 'rekap_merek_rokok_v1';
export const MIGRATION_DISMISSED_KEY = 'rekap_migrasi_ditolak_v1';

export function buildDefaultBrands(): BrandItem[] {
  return DEFAULT_BRAND_SEEDS.map((seed, index) => ({
    id: seed.id,
    name: seed.name,
    defaultPrice: seed.defaultPrice,
    costPrice: seed.costPrice,
    stock: seed.stock,
    lowStockThreshold: seed.lowStockThreshold,
    sortOrder: index,
    isOther: seed.isOther,
  }));
}

function normalizeBrand(raw: unknown, fallbackIndex: number): BrandItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (!name) return null;

  const id =
    typeof record.id === 'string' && /^[a-zA-Z0-9_\-]+$/.test(record.id)
      ? record.id
      : sanitizeBrandId(name);

  const defaultPrice = Math.max(0, Math.round(Number(record.defaultPrice) || 0));
  const costPrice = Math.max(0, Math.round(Number(record.costPrice) || 0));
  const stock = Math.max(0, Math.floor(Number(record.stock) || 0));
  const lowStockThreshold = Math.max(
    0,
    Math.floor(Number(record.lowStockThreshold) || 0),
  );
  const sortOrder = Number.isFinite(Number(record.sortOrder))
    ? Math.floor(Number(record.sortOrder))
    : fallbackIndex;

  return {
    id,
    name: name.slice(0, 60),
    defaultPrice,
    costPrice,
    stock,
    lowStockThreshold,
    sortOrder,
    isOther: Boolean(record.isOther) || name.toUpperCase() === 'DAN LAIN LAIN',
  };
}

function normalizeEntry(raw: unknown): SaleEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;

  const category =
    typeof record.category === 'string' ? record.category.trim() : '';
  if (!category) return null;

  const nomor = Number(record.nomor);
  const unitPrice = Number(record.unitPrice);
  const qty = Number(record.qty);
  const total = Number(record.total);
  const costPrice = Math.max(0, Math.round(Number(record.costPrice) || 0));

  if (!Number.isFinite(nomor) || nomor < 1) return null;
  if (!Number.isFinite(unitPrice) || unitPrice <= 0) return null;
  if (!Number.isFinite(qty) || qty < 1) return null;

  const safeQty = Math.floor(qty);
  const safeUnitPrice = Math.round(unitPrice);
  const safeTotal =
    Number.isFinite(total) && total > 0
      ? Math.round(total)
      : safeUnitPrice * safeQty;
  const safeProfit = Number.isFinite(Number(record.profit))
    ? Math.round(Number(record.profit))
    : (safeUnitPrice - costPrice) * safeQty;

  const brandId =
    typeof record.brandId === 'string' &&
    /^[a-zA-Z0-9_\-]+$/.test(record.brandId)
      ? record.brandId
      : sanitizeBrandId(category);

  const rawTs =
    typeof record.timestamp === 'string' ? record.timestamp : undefined;
  const rawSoldAt =
    typeof record.soldAt === 'string' ? record.soldAt : undefined;
  const dateMeta = parseTimestampToDateMeta(rawTs, rawSoldAt);

  return {
    id:
      typeof record.id === 'string' &&
      record.id &&
      /^[a-zA-Z0-9_\-]+$/.test(record.id)
        ? record.id
        : generateEntryId(),
    nomor: Math.floor(nomor),
    brandId,
    category: category.slice(0, 60),
    customName:
      typeof record.customName === 'string'
        ? record.customName.trim().slice(0, 100)
        : '',
    unitPrice: safeUnitPrice,
    costPrice,
    qty: safeQty,
    total: safeTotal,
    profit: safeProfit,
    soldAt: dateMeta.soldAt,
    dateKey:
      typeof record.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.dateKey)
        ? record.dateKey
        : dateMeta.dateKey,
    timestamp: dateMeta.timestamp,
  };
}

export function loadBrandsData(): BrandItem[] {
  try {
    const raw = localStorage.getItem(BRANDS_STORAGE_KEY);
    if (!raw) return buildDefaultBrands();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return buildDefaultBrands();
    }
    const normalized = parsed
      .map((item, idx) => normalizeBrand(item, idx))
      .filter((item): item is BrandItem => item !== null)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    return normalized.length > 0 ? normalized : buildDefaultBrands();
  } catch {
    return buildDefaultBrands();
  }
}

export function saveBrandsData(brands: readonly BrandItem[]): boolean {
  try {
    localStorage.setItem(BRANDS_STORAGE_KEY, JSON.stringify(brands));
    return true;
  } catch {
    return false;
  }
}

export function loadSalesData(): SaleEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeEntry)
      .filter((entry): entry is SaleEntry => entry !== null);
  } catch {
    return [];
  }
}

export function saveSalesData(entries: readonly SaleEntry[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalSalesData(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
