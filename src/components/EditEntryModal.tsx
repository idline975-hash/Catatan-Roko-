import {Minus, Plus, X} from 'lucide-react';
import {useEffect, useMemo, useState, type FormEvent} from 'react';
import type {BrandItem, SaleEntry, SaleInputPayload} from '../types/sales';
import {formatNumberDots, formatRupiah, parseDigits} from '../utils/formatters';

interface EditEntryModalProps {
  entry: SaleEntry | null;
  brands: readonly BrandItem[];
  onSave: (id: string, payload: SaleInputPayload) => void;
  onClose: () => void;
  onValidationError: (message: string) => void;
}

export function EditEntryModal({
  entry,
  brands,
  onSave,
  onClose,
  onValidationError,
}: EditEntryModalProps) {
  const [nomor, setNomor] = useState<number>(1);
  const [qty, setQty] = useState<number>(1);
  const [brandId, setBrandId] = useState<string>('');
  const [customName, setCustomName] = useState<string>('');
  const [priceText, setPriceText] = useState<string>('');
  const [costText, setCostText] = useState<string>('');
  const [dateKey, setDateKey] = useState<string>('');

  useEffect(() => {
    if (!entry) return;
    const matchedBrand =
      brands.find((b) => b.id === entry.brandId) ??
      brands.find((b) => b.name.toUpperCase() === entry.category.toUpperCase()) ??
      brands[0];

    setNomor(entry.nomor);
    setQty(entry.qty);
    setBrandId(matchedBrand?.id ?? entry.brandId);
    setCustomName(entry.customName);
    setPriceText(formatNumberDots(entry.unitPrice));
    setCostText(entry.costPrice > 0 ? formatNumberDots(entry.costPrice) : '');
    setDateKey(entry.dateKey);
  }, [entry, brands]);

  useEffect(() => {
    if (!entry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entry, onClose]);

  const selectedBrand = useMemo(
    () => brands.find((b) => b.id === brandId) ?? null,
    [brands, brandId],
  );

  if (!entry) return null;

  const unitPrice = parseDigits(priceText);
  const costPrice = parseDigits(costText);
  const total = unitPrice * qty;
  const profit = total - costPrice * qty;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (unitPrice <= 0) {
      onValidationError('Masukkan nominal harga jual yang valid.');
      return;
    }

    let soldAtIso = entry.soldAt;
    if (dateKey && dateKey !== entry.dateKey) {
      const baseTime = new Date(entry.soldAt);
      const [y, m, d] = dateKey.split('-').map((n) => Number.parseInt(n, 10));
      if (y && m && d) {
        soldAtIso = new Date(
          y,
          m - 1,
          d,
          Number.isNaN(baseTime.getTime()) ? 12 : baseTime.getHours(),
          Number.isNaN(baseTime.getTime()) ? 0 : baseTime.getMinutes(),
        ).toISOString();
      }
    }

    onSave(entry.id, {
      nomor: Math.max(1, Math.floor(nomor)),
      brandId: selectedBrand?.id ?? entry.brandId,
      category: selectedBrand?.name ?? entry.category,
      customName: selectedBrand?.isOther ? customName.trim() : '',
      unitPrice,
      costPrice,
      qty: Math.max(1, Math.floor(qty)),
      soldAt: soldAtIso,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-modal-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-slate-200 pb-4">
          <h3 id="edit-modal-title" className="font-display text-lg font-bold text-slate-900">
            Edit Transaksi #{entry.nomor}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal edit"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="edit-nomor" className="mb-1.5 block text-xs font-medium text-slate-700">
                Nomor Urut
              </label>
              <input
                id="edit-nomor"
                type="number"
                min={1}
                required
                value={nomor}
                onChange={(e) =>
                  setNomor(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                }
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label htmlFor="edit-qty" className="mb-1.5 block text-xs font-medium text-slate-700">
                Qty
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Kurangi jumlah"
                  className="flex h-[42px] w-9 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <input
                  id="edit-qty"
                  type="number"
                  min={1}
                  required
                  value={qty}
                  onChange={(e) =>
                    setQty(Math.max(1, Number.parseInt(e.target.value, 10) || 1))
                  }
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2 py-2 text-center font-mono text-sm font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
                <button
                  type="button"
                  onClick={() => setQty((q) => q + 1)}
                  aria-label="Tambah jumlah"
                  className="flex h-[42px] w-9 shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="edit-date" className="mb-1.5 block text-xs font-medium text-slate-700">
                Tanggal
              </label>
              <input
                id="edit-date"
                type="date"
                required
                value={dateKey}
                onChange={(e) => setDateKey(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-2.5 py-2 font-mono text-xs font-semibold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-category" className="mb-1.5 block text-xs font-medium text-slate-700">
              Jenis / Merek Rokok
            </label>
            <select
              id="edit-category"
              value={brandId}
              onChange={(e) => {
                const nextBrand = brands.find((b) => b.id === e.target.value);
                setBrandId(e.target.value);
                if (nextBrand) {
                  if (nextBrand.defaultPrice > 0) {
                    setPriceText(formatNumberDots(nextBrand.defaultPrice));
                  }
                  if (nextBrand.costPrice > 0) {
                    setCostText(formatNumberDots(nextBrand.costPrice));
                  }
                }
              }}
              className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>

          {selectedBrand?.isOther && (
            <div>
              <label htmlFor="edit-custom" className="mb-1.5 block text-xs font-medium text-amber-800">
                Nama Barang Lainnya (Opsional)
              </label>
              <input
                id="edit-custom"
                type="text"
                maxLength={100}
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Opsional — ketik manual, misal: Surya 12"
                className="w-full min-h-[42px] rounded-xl border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-amber-500 focus:outline-none"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="edit-price" className="text-xs font-medium text-slate-700">
                  Harga Jual (Rp)
                </label>
                <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                  {formatRupiah(total)}
                </span>
              </div>
              <input
                id="edit-price"
                type="text"
                inputMode="numeric"
                required
                value={priceText}
                onChange={(e) => {
                  const d = parseDigits(e.target.value);
                  setPriceText(d > 0 ? formatNumberDots(d) : '');
                }}
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="edit-cost" className="text-xs font-medium text-slate-700">
                  Modal Satuan (Rp)
                </label>
                <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                  Laba {formatRupiah(profit)}
                </span>
              </div>
              <input
                id="edit-cost"
                type="text"
                inputMode="numeric"
                value={costText}
                onChange={(e) => {
                  const d = parseDigits(e.target.value);
                  setCostText(d > 0 ? formatNumberDots(d) : '');
                }}
                placeholder="0"
                className="w-full min-h-[46px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
            >
              Simpan Perubahan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
