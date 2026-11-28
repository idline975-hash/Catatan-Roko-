import {CheckCircle2, Minus, Plus, Settings2} from 'lucide-react';
import {useEffect, useMemo, useRef, useState, type FormEvent} from 'react';
import type {BrandItem, SaleInputPayload} from '../types/sales';
import {
  formatNumberDots,
  formatRupiah,
  parseDigits,
  toLocalDateKey,
} from '../utils/formatters';

interface SalesInputFormProps {
  nextNomor: number;
  brands: readonly BrandItem[];
  onAddEntry: (payload: SaleInputPayload) => void;
  onValidationError: (message: string) => void;
  onOpenBrandManager: () => void;
}

export function SalesInputForm({
  nextNomor,
  brands,
  onAddEntry,
  onValidationError,
  onOpenBrandManager,
}: SalesInputFormProps) {
  const [nomor, setNomor] = useState<number>(nextNomor);
  const [qty, setQty] = useState<number>(1);
  const [selectedBrandId, setSelectedBrandId] = useState<string>(
    () => brands[0]?.id ?? 'neslite',
  );
  const [customName, setCustomName] = useState<string>('');
  const [priceText, setPriceText] = useState<string>(() => {
    const first = brands[0];
    return first && first.defaultPrice > 0
      ? formatNumberDots(first.defaultPrice)
      : '';
  });
  const [costText, setCostText] = useState<string>(() => {
    const first = brands[0];
    return first && first.costPrice > 0 ? formatNumberDots(first.costPrice) : '';
  });
  const [saleDate, setSaleDate] = useState<string>(() => toLocalDateKey());

  const customInputRef = useRef<HTMLInputElement>(null);
  const priceInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNomor(nextNomor);
  }, [nextNomor]);

  const activeBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) ?? brands[0] ?? null,
    [brands, selectedBrandId],
  );

  useEffect(() => {
    if (activeBrand && activeBrand.id !== selectedBrandId) {
      setSelectedBrandId(activeBrand.id);
    }
  }, [activeBrand, selectedBrandId]);

  const unitPrice = parseDigits(priceText);
  const costPrice = parseDigits(costText);
  const subtotal = unitPrice * qty;
  const estimatedProfit = (unitPrice - costPrice) * qty;

  const handleSelectBrand = (brand: BrandItem) => {
    setSelectedBrandId(brand.id);
    if (brand.defaultPrice > 0) {
      setPriceText(formatNumberDots(brand.defaultPrice));
    } else {
      setPriceText('');
    }
    if (brand.costPrice > 0) {
      setCostText(formatNumberDots(brand.costPrice));
    } else {
      setCostText('');
    }

    if (brand.isOther) {
      window.setTimeout(() => customInputRef.current?.focus(), 40);
    } else {
      setCustomName('');
      window.setTimeout(() => priceInputRef.current?.focus(), 40);
    }
  };

  const handleAdjustQty = (delta: number) => {
    setQty((prev) => Math.max(1, prev + delta));
  };

  const handlePriceChange = (raw: string) => {
    const digits = parseDigits(raw);
    setPriceText(digits > 0 ? formatNumberDots(digits) : '');
  };

  const handleCostChange = (raw: string) => {
    const digits = parseDigits(raw);
    setCostText(digits > 0 ? formatNumberDots(digits) : '');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();

    if (!activeBrand) {
      onValidationError('Tambahkan minimal satu merek terlebih dahulu.');
      return;
    }

    if (!Number.isFinite(nomor) || nomor < 1) {
      onValidationError('Nomor urut minimal 1.');
      return;
    }

    if (unitPrice <= 0) {
      onValidationError('Masukkan nominal harga jual yang valid.');
      priceInputRef.current?.focus();
      return;
    }

    const todayKey = toLocalDateKey();
    let soldAtIso: string | undefined;
    if (saleDate && saleDate !== todayKey) {
      const now = new Date();
      const [y, m, d] = saleDate.split('-').map((n) => Number.parseInt(n, 10));
      if (y && m && d) {
        soldAtIso = new Date(
          y,
          m - 1,
          d,
          now.getHours(),
          now.getMinutes(),
          now.getSeconds(),
        ).toISOString();
      }
    }

    onAddEntry({
      nomor: Math.floor(nomor),
      brandId: activeBrand.id,
      category: activeBrand.name,
      customName: activeBrand.isOther ? customName.trim() : '',
      unitPrice,
      costPrice,
      qty,
      soldAt: soldAtIso,
    });

    setPriceText(
      activeBrand.defaultPrice > 0
        ? formatNumberDots(activeBrand.defaultPrice)
        : '',
    );
    setCostText(
      activeBrand.costPrice > 0 ? formatNumberDots(activeBrand.costPrice) : '',
    );
    setQty(1);
    setCustomName('');
    priceInputRef.current?.focus();
  };

  return (
    <section
      aria-labelledby="form-heading"
      className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5 mb-6">
        <div>
          <h1 id="form-heading" className="font-display text-xl font-bold text-slate-900">
            Input Transaksi Baru
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pilih merek untuk mengisi harga default otomatis, atau ubah nominal secara manual.
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <span className="block text-xs font-medium text-slate-500">No. Urut</span>
            <span className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
              #{nomor}
            </span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="input-nomor"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Nomor Urut
            </label>
            <input
              id="input-nomor"
              type="number"
              min={1}
              required
              value={nomor}
              onChange={(e) =>
                setNomor(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
              }
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-4 py-3 font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="input-qty"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Jumlah Bungkus (Qty)
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAdjustQty(-1)}
                aria-label="Kurangi jumlah"
                className="flex h-[48px] w-12 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                id="input-qty"
                type="number"
                min={1}
                required
                value={qty}
                onChange={(e) =>
                  setQty(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                }
                className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 py-3 text-center font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
              <button
                type="button"
                onClick={() => handleAdjustQty(1)}
                aria-label="Tambah jumlah"
                className="flex h-[48px] w-12 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="input-tanggal"
              className="mb-2 block text-sm font-medium text-slate-700"
            >
              Tanggal Transaksi
            </label>
            <input
              id="input-tanggal"
              type="date"
              required
              value={saleDate}
              onChange={(e) => setSaleDate(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3.5 py-3 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>
        </div>

        <div>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-slate-700">
              Jenis / Merek Rokok
            </span>
            <button
              type="button"
              onClick={onOpenBrandManager}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-600 cursor-pointer"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Atur Merek, Harga &amp; Stok</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {brands.map((brand) => {
              const isActive = activeBrand?.id === brand.id;
              const isLowStock =
                brand.stock > 0 &&
                brand.lowStockThreshold > 0 &&
                brand.stock <= brand.lowStockThreshold;
              return (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => handleSelectBrand(brand)}
                  aria-pressed={isActive}
                  className={`flex min-h-[58px] flex-col justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                    brand.isOther ? 'col-span-2' : ''
                  } ${
                    isActive
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <span className="block truncate text-sm font-semibold">
                    {brand.name}
                  </span>
                  <span className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 tabular-nums truncate">
                    <span>
                      {brand.defaultPrice > 0
                        ? formatRupiah(brand.defaultPrice)
                        : 'Harga manual'}
                    </span>
                    {brand.stock > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            isLowStock ? 'font-semibold text-amber-700' : ''
                          }
                        >
                          Stok {brand.stock}
                        </span>
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {activeBrand?.isOther && (
          <div className="rounded-xl border border-amber-300 bg-amber-50/60 p-4">
            <label
              htmlFor="input-custom-name"
              className="mb-2 block text-sm font-medium text-amber-900"
            >
              Nama Barang / Rokok Lainnya (Opsional)
            </label>
            <input
              ref={customInputRef}
              id="input-custom-name"
              type="text"
              maxLength={100}
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Opsional — ketik manual, misal: Surya 12, Korek..."
              className="w-full min-h-[44px] rounded-lg border border-amber-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="input-harga"
                className="text-sm font-medium text-slate-700"
              >
                Harga Jual Satuan (Rp)
              </label>
              <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                Subtotal: {formatRupiah(subtotal)}
              </span>
            </div>

            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 font-mono text-base font-bold text-slate-500">
                Rp
              </span>
              <input
                ref={priceInputRef}
                id="input-harga"
                type="text"
                inputMode="numeric"
                required
                value={priceText}
                onChange={(e) => handlePriceChange(e.target.value)}
                placeholder="26.000"
                className="w-full min-h-[54px] rounded-xl border border-slate-300 bg-white pl-12 pr-4 py-3 font-mono text-xl font-bold text-slate-900 tabular-nums placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <label
                htmlFor="input-modal"
                className="text-sm font-medium text-slate-700"
              >
                Harga Modal Satuan (Opsional)
              </label>
              <span
                className={`font-mono text-xs font-semibold tabular-nums ${
                  estimatedProfit >= 0 ? 'text-slate-700' : 'text-rose-700'
                }`}
              >
                Laba: {formatRupiah(estimatedProfit)}
              </span>
            </div>

            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 font-mono text-base font-bold text-slate-400">
                Rp
              </span>
              <input
                id="input-modal"
                type="text"
                inputMode="numeric"
                value={costText}
                onChange={(e) => handleCostChange(e.target.value)}
                placeholder="24.000"
                className="w-full min-h-[54px] rounded-xl border border-slate-300 bg-white pl-12 pr-4 py-3 font-mono text-xl font-bold text-slate-900 tabular-nums placeholder-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>
        </div>

        <button
          type="submit"
          className="flex w-full min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-emerald-600 px-6 py-3.5 font-display text-base font-bold text-white shadow-xs hover:bg-emerald-500 active:scale-[0.99] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>Simpan Data Penjualan</span>
        </button>
      </form>
    </section>
  );
}
