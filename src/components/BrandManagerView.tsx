import {AlertTriangle, CheckCircle2, PackagePlus, Pencil, Plus, Trash2, X} from 'lucide-react';
import {useState, type FormEvent} from 'react';
import type {BrandInputPayload, BrandItem} from '../types/sales';
import {formatNumberDots, formatRupiah, parseDigits} from '../utils/formatters';

interface BrandManagerViewProps {
  brands: readonly BrandItem[];
  onAddBrand: (payload: BrandInputPayload) => void;
  onUpdateBrand: (id: string, payload: BrandInputPayload) => void;
  onDeleteBrand: (id: string) => void;
  onAdjustStock: (id: string, delta: number) => void;
  onValidationError: (message: string) => void;
}

interface BrandFormState {
  id: string | null;
  name: string;
  defaultPriceText: string;
  costPriceText: string;
  stock: number;
  lowStockThreshold: number;
  isOther: boolean;
}

const EMPTY_FORM: BrandFormState = {
  id: null,
  name: '',
  defaultPriceText: '',
  costPriceText: '',
  stock: 0,
  lowStockThreshold: 5,
  isOther: false,
};

export function BrandManagerView({
  brands,
  onAddBrand,
  onUpdateBrand,
  onDeleteBrand,
  onAdjustStock,
  onValidationError,
}: BrandManagerViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [formState, setFormState] = useState<BrandFormState>(EMPTY_FORM);

  const openCreateForm = () => {
    setFormState(EMPTY_FORM);
    setFormOpen(true);
  };

  const openEditForm = (brand: BrandItem) => {
    setFormState({
      id: brand.id,
      name: brand.name,
      defaultPriceText:
        brand.defaultPrice > 0 ? formatNumberDots(brand.defaultPrice) : '',
      costPriceText: brand.costPrice > 0 ? formatNumberDots(brand.costPrice) : '',
      stock: brand.stock,
      lowStockThreshold: brand.lowStockThreshold,
      isOther: brand.isOther,
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = formState.name.trim();
    if (!cleanName) {
      onValidationError('Nama merek tidak boleh kosong.');
      return;
    }

    const duplicate = brands.find(
      (b) =>
        b.name.toUpperCase() === cleanName.toUpperCase() && b.id !== formState.id,
    );
    if (duplicate) {
      onValidationError(`Merek "${cleanName}" sudah ada.`);
      return;
    }

    const payload: BrandInputPayload = {
      name: cleanName,
      defaultPrice: parseDigits(formState.defaultPriceText),
      costPrice: parseDigits(formState.costPriceText),
      stock: Math.max(0, Math.floor(formState.stock)),
      lowStockThreshold: Math.max(0, Math.floor(formState.lowStockThreshold)),
      isOther: formState.isOther,
    };

    if (formState.id) {
      onUpdateBrand(formState.id, payload);
    } else {
      onAddBrand(payload);
    }
    setFormOpen(false);
  };

  const totalStockCount = brands.reduce((sum, b) => sum + b.stock, 0);
  const totalStockValue = brands.reduce(
    (sum, b) => sum + b.stock * (b.costPrice > 0 ? b.costPrice : b.defaultPrice),
    0,
  );
  const lowStockBrands = brands.filter(
    (b) => b.lowStockThreshold > 0 && b.stock <= b.lowStockThreshold,
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* KPI summary strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">Total Merek Aktif</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {brands.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Dapat ditambah, diubah, dan diatur harganya
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">Total Stok Gudang</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
            {formatNumberDots(totalStockCount)} bks
          </p>
          <p className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
            Nilai aset: {formatRupiah(totalStockValue)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-medium text-slate-500">Status Stok</p>
          <p
            className={`mt-1.5 font-display text-2xl font-bold ${
              lowStockBrands.length > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {lowStockBrands.length > 0
              ? `${lowStockBrands.length} Merek Menipis`
              : 'Semua Stok Aman'}
          </p>
          <p className="mt-1 text-xs text-slate-600 truncate">
            {lowStockBrands.length > 0
              ? lowStockBrands.map((b) => b.name).join(', ')
              : 'Tidak ada merek di bawah batas minimum'}
          </p>
        </div>
      </div>

      {/* Brands table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900">
              Daftar Merek, Harga Default &amp; Stok
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Stok berkurang otomatis setiap transaksi penjualan disimpan.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Tambah Merek</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full border-collapse text-left whitespace-nowrap">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700">
                <th className="px-4 py-3.5">Merek</th>
                <th className="px-4 py-3.5 text-right">Harga Jual Default</th>
                <th className="px-4 py-3.5 text-right">Harga Modal</th>
                <th className="px-4 py-3.5 text-right">Margin / Bks</th>
                <th className="px-4 py-3.5 text-right">Stok Saat Ini</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-center">Restok Cepat</th>
                <th className="px-4 py-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {brands.map((brand) => {
                const margin =
                  brand.defaultPrice > 0 && brand.costPrice > 0
                    ? brand.defaultPrice - brand.costPrice
                    : 0;
                const isOut = brand.stock === 0 && brand.lowStockThreshold > 0;
                const isLow =
                  brand.stock > 0 &&
                  brand.lowStockThreshold > 0 &&
                  brand.stock <= brand.lowStockThreshold;

                return (
                  <tr key={brand.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      <span>{brand.name}</span>
                      {brand.isOther && (
                        <span className="ml-2 text-xs font-normal text-slate-500">
                          (Input manual)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {brand.defaultPrice > 0 ? formatRupiah(brand.defaultPrice) : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-600 tabular-nums">
                      {brand.costPrice > 0 ? formatRupiah(brand.costPrice) : '-'}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${
                        margin > 0
                          ? 'text-emerald-700'
                          : margin < 0
                            ? 'text-rose-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {brand.defaultPrice > 0 && brand.costPrice > 0
                        ? formatRupiah(margin)
                        : '-'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {brand.stock} bks
                    </td>
                    <td className="px-4 py-3">
                      {brand.lowStockThreshold === 0 ? (
                        <span className="text-xs text-slate-500">Tanpa batas</span>
                      ) : isOut ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Habis
                        </span>
                      ) : isLow ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          Menipis (≤{brand.lowStockThreshold})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Aman
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onAdjustStock(brand.id, 10)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          +10
                        </button>
                        <button
                          type="button"
                          onClick={() => onAdjustStock(brand.id, 20)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-mono text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          +20
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditForm(brand)}
                          aria-label={`Edit merek ${brand.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        {brands.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteBrand(brand.id)}
                            aria-label={`Hapus merek ${brand.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {formOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="brand-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-4">
              <div className="flex items-center gap-2">
                <PackagePlus className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                <h2 id="brand-modal-title" className="font-display text-lg font-bold">
                  {formState.id ? 'Edit Merek & Stok' : 'Tambah Merek Baru'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup modal merek"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="brand-name"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Nama Merek
                </label>
                <input
                  id="brand-name"
                  type="text"
                  maxLength={60}
                  required
                  value={formState.name}
                  onChange={(e) =>
                    setFormState((prev) => ({...prev, name: e.target.value}))
                  }
                  placeholder="Misal: SURYA 12, DJARUM SUPER"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="brand-default-price"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Harga Jual Default (Rp)
                  </label>
                  <input
                    id="brand-default-price"
                    type="text"
                    inputMode="numeric"
                    value={formState.defaultPriceText}
                    onChange={(e) => {
                      const d = parseDigits(e.target.value);
                      setFormState((prev) => ({
                        ...prev,
                        defaultPriceText: d > 0 ? formatNumberDots(d) : '',
                      }));
                    }}
                    placeholder="26.000"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="brand-cost-price"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Harga Modal (Rp)
                  </label>
                  <input
                    id="brand-cost-price"
                    type="text"
                    inputMode="numeric"
                    value={formState.costPriceText}
                    onChange={(e) => {
                      const d = parseDigits(e.target.value);
                      setFormState((prev) => ({
                        ...prev,
                        costPriceText: d > 0 ? formatNumberDots(d) : '',
                      }));
                    }}
                    placeholder="24.000"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="brand-stock"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Stok Saat Ini (Bungkus)
                  </label>
                  <input
                    id="brand-stock"
                    type="number"
                    min={0}
                    value={formState.stock}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        stock: Math.max(0, Number.parseInt(e.target.value, 10) || 0),
                      }))
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="brand-threshold"
                    className="mb-1.5 block text-xs font-medium text-slate-700"
                  >
                    Batas Peringatan Stok
                  </label>
                  <input
                    id="brand-threshold"
                    type="number"
                    min={0}
                    value={formState.lowStockThreshold}
                    onChange={(e) =>
                      setFormState((prev) => ({
                        ...prev,
                        lowStockThreshold: Math.max(
                          0,
                          Number.parseInt(e.target.value, 10) || 0,
                        ),
                      }))
                    }
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.isOther}
                  onChange={(e) =>
                    setFormState((prev) => ({...prev, isOther: e.target.checked}))
                  }
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                />
                <span>Izinkan input nama barang manual (seperti DAN LAIN LAIN)</span>
              </label>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Simpan Merek
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
