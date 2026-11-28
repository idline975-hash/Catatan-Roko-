import {CloudUpload} from 'lucide-react';
import {useCallback, useMemo, useState} from 'react';
import {BrandManagerView} from './components/BrandManagerView';
import {ConfirmModal} from './components/ConfirmModal';
import {EditEntryModal} from './components/EditEntryModal';
import {Header} from './components/Header';
import {SalesInputForm} from './components/SalesInputForm';
import {SalesTableView} from './components/SalesTableView';
import {ToastContainer} from './components/ToastContainer';
import {useSalesLedger} from './hooks/useSalesLedger';
import {useToast} from './hooks/useToast';
import type {
  BrandInputPayload,
  BrandItem,
  SaleEntry,
  SaleInputPayload,
  ViewMode,
} from './types/sales';
import {formatRupiah} from './utils/formatters';
import {
  exportSalesToCsv,
  exportSalesToExcel,
  importSalesFromFile,
} from './utils/salesCalculations';

type ConfirmActionState =
  | {type: 'delete'; entry: SaleEntry}
  | {type: 'delete-brand'; brand: BrandItem}
  | {type: 'reset'}
  | null;

export default function App() {
  const [activeView, setActiveView] = useState<ViewMode>('input');
  const [editingEntry, setEditingEntry] = useState<SaleEntry | null>(null);
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState>(null);
  const [printTimestamp, setPrintTimestamp] = useState<string>('');

  const {toasts, showToast, dismissToast} = useToast();

  const handleStorageError = useCallback(() => {
    showToast('Gagal menyimpan ke memori browser.', 'error');
  }, [showToast]);

  const handleAuthFeedback = useCallback(
    (message: string, type: 'success' | 'error' | 'info') => {
      showToast(message, type);
    },
    [showToast],
  );

  const {
    user,
    authReady,
    cloudLoading,
    entries,
    brands,
    nextNomor,
    localEntriesToMigrateCount,
    signInWithGoogle,
    signOutUser,
    migrateLocalToCloud,
    dismissLocalMigration,
    addEntry,
    updateEntry,
    deleteEntry,
    resetAll,
    addBrand,
    updateBrand,
    deleteBrand,
    adjustBrandStock,
    importSalesBatch,
  } = useSalesLedger({
    onStorageError: handleStorageError,
    onAuthFeedback: handleAuthFeedback,
  });

  const lowStockCount = useMemo(
    () =>
      brands.filter(
        (b) => b.lowStockThreshold > 0 && b.stock <= b.lowStockThreshold,
      ).length,
    [brands],
  );

  const handleAddEntry = useCallback(
    (payload: SaleInputPayload) => {
      const created = addEntry(payload);
      const label = created.customName
        ? `${created.category} (${created.customName})`
        : created.category;
      showToast(
        `Tersimpan: #${created.nomor} ${label} (${formatRupiah(created.total)})`,
        'success',
      );
    },
    [addEntry, showToast],
  );

  const handleUpdateEntry = useCallback(
    (id: string, payload: SaleInputPayload) => {
      const updated = updateEntry(id, payload);
      if (updated) {
        showToast(`Data #${updated.nomor} berhasil diperbarui.`, 'info');
      }
    },
    [updateEntry, showToast],
  );

  const handleRequestDelete = useCallback((entry: SaleEntry) => {
    setConfirmAction({type: 'delete', entry});
  }, []);

  const handleRequestDeleteBrand = useCallback(
    (brandId: string) => {
      const target = brands.find((b) => b.id === brandId);
      if (!target) return;
      setConfirmAction({type: 'delete-brand', brand: target});
    },
    [brands],
  );

  const handleRequestReset = useCallback(() => {
    if (entries.length === 0) {
      showToast('Tabel data sudah kosong.', 'info');
      return;
    }
    setConfirmAction({type: 'reset'});
  }, [entries.length, showToast]);

  const handleConfirm = useCallback(() => {
    if (!confirmAction) return;
    if (confirmAction.type === 'delete') {
      deleteEntry(confirmAction.entry.id);
      showToast(`Data #${confirmAction.entry.nomor} berhasil dihapus.`, 'info');
    } else if (confirmAction.type === 'delete-brand') {
      deleteBrand(confirmAction.brand.id);
      showToast(`Merek "${confirmAction.brand.name}" dihapus.`, 'info');
    } else {
      void resetAll();
      showToast('Semua data penjualan berhasil direset.', 'info');
    }
    setConfirmAction(null);
  }, [confirmAction, deleteEntry, deleteBrand, resetAll, showToast]);

  const handleAddBrand = useCallback(
    (payload: BrandInputPayload) => {
      const created = addBrand(payload);
      showToast(`Merek "${created.name}" berhasil ditambahkan.`, 'success');
    },
    [addBrand, showToast],
  );

  const handleUpdateBrand = useCallback(
    (id: string, payload: BrandInputPayload) => {
      updateBrand(id, payload);
      showToast(`Pengaturan merek "${payload.name}" diperbarui.`, 'info');
    },
    [updateBrand, showToast],
  );

  const handleAdjustStock = useCallback(
    (id: string, delta: number) => {
      void adjustBrandStock(id, delta);
      const brand = brands.find((b) => b.id === id);
      if (brand) {
        showToast(`Stok ${brand.name} ditambah +${delta} bungkus.`, 'success');
      }
    },
    [adjustBrandStock, brands, showToast],
  );

  const handleImportFile = useCallback(
    async (file: File) => {
      try {
        const result = await importSalesFromFile(file, brands, nextNomor);
        if (result.importedEntries.length === 0) {
          showToast(
            'Tidak ada baris transaksi valid yang ditemukan di file tersebut.',
            'error',
          );
          return;
        }
        await importSalesBatch(result.importedEntries, result.newBrands);
        const skippedMsg =
          result.skippedRows > 0 ? ` (${result.skippedRows} baris dilewati)` : '';
        showToast(
          `Berhasil mengimpor ${result.importedEntries.length} transaksi${skippedMsg}.`,
          'success',
        );
      } catch {
        showToast(
          'Gagal membaca file. Pastikan formatnya CSV atau Excel (.xlsx).',
          'error',
        );
      }
    },
    [brands, nextNomor, importSalesBatch, showToast],
  );

  const handleExportExcel = useCallback(async () => {
    try {
      const exported = await exportSalesToExcel(entries, brands);
      if (!exported) {
        showToast('Tidak ada data untuk diekspor.', 'error');
        return;
      }
      showToast('File Excel (.xlsx) 3 sheet berhasil diunduh.', 'success');
    } catch {
      showToast('Gagal membuat file Excel.', 'error');
    }
  }, [entries, brands, showToast]);

  const handleExportCsv = useCallback(() => {
    const exported = exportSalesToCsv(entries, brands);
    if (!exported) {
      showToast('Tidak ada data untuk diekspor.', 'error');
      return;
    }
    showToast('File CSV rapi berhasil diunduh.', 'success');
  }, [entries, brands, showToast]);

  const handlePrint = useCallback(() => {
    if (entries.length === 0) {
      showToast('Tidak ada data untuk dicetak.', 'error');
      return;
    }
    const now = new Date().toLocaleString('id-ID', {
      dateStyle: 'full',
      timeStyle: 'short',
    });
    setPrintTimestamp(now);
    window.setTimeout(() => window.print(), 40);
  }, [entries.length, showToast]);

  const handleValidationError = useCallback(
    (message: string) => {
      showToast(message, 'error');
    },
    [showToast],
  );

  const confirmModalTitle =
    confirmAction?.type === 'delete'
      ? `Hapus Data #${confirmAction.entry.nomor}?`
      : confirmAction?.type === 'delete-brand'
        ? `Hapus Merek "${confirmAction.brand.name}"?`
        : 'Reset Semua Data?';

  const confirmModalDesc =
    confirmAction?.type === 'delete'
      ? 'Baris transaksi ini akan dihapus permanen dan stok merek akan dikembalikan.'
      : confirmAction?.type === 'delete-brand'
        ? 'Merek ini dihapus dari daftar input cepat. Riwayat transaksi lama tetap tersimpan di tabel.'
        : `Seluruh ${entries.length} data penjualan akan dihapus dan nomor urut kembali ke 1.`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        activeView={activeView}
        totalTransactions={entries.length}
        lowStockCount={lowStockCount}
        user={user}
        authReady={authReady}
        onSwitchView={setActiveView}
        onSignIn={() => void signInWithGoogle()}
        onSignOut={() => void signOutUser()}
      />

      <main className="px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {localEntriesToMigrateCount > 0 && (
          <div className="no-print mx-auto mb-6 flex max-w-7xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm text-emerald-950">
            <div className="flex items-center gap-3">
              <CloudUpload className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>
                Ditemukan <strong>{localEntriesToMigrateCount} transaksi lokal</strong> di browser ini.
                Pindahkan ke akun Google Anda agar aman dan tersinkronisasi?
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={dismissLocalMigration}
                className="min-h-[38px] rounded-xl border border-emerald-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                Nanti Saja
              </button>
              <button
                type="button"
                onClick={() => void migrateLocalToCloud()}
                className="min-h-[38px] rounded-xl bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                Pindahkan ke Cloud
              </button>
            </div>
          </div>
        )}

        {cloudLoading ? (
          <div className="mx-auto max-w-4xl space-y-4">
            <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          </div>
        ) : activeView === 'input' ? (
          <SalesInputForm
            nextNomor={nextNomor}
            brands={brands}
            onAddEntry={handleAddEntry}
            onValidationError={handleValidationError}
            onOpenBrandManager={() => setActiveView('brands')}
          />
        ) : activeView === 'brands' ? (
          <BrandManagerView
            brands={brands}
            onAddBrand={handleAddBrand}
            onUpdateBrand={handleUpdateBrand}
            onDeleteBrand={handleRequestDeleteBrand}
            onAdjustStock={handleAdjustStock}
            onValidationError={handleValidationError}
          />
        ) : (
          <SalesTableView
            entries={entries}
            brands={brands}
            printTimestamp={printTimestamp}
            onEditEntry={setEditingEntry}
            onRequestDelete={handleRequestDelete}
            onRequestReset={handleRequestReset}
            onImportFile={(file) => void handleImportFile(file)}
            onExportExcel={() => void handleExportExcel()}
            onExportCsv={handleExportCsv}
            onPrint={handlePrint}
            onGoToInput={() => setActiveView('input')}
            onOpenBrandManager={() => setActiveView('brands')}
          />
        )}
      </main>

      <EditEntryModal
        entry={editingEntry}
        brands={brands}
        onSave={handleUpdateEntry}
        onClose={() => setEditingEntry(null)}
        onValidationError={handleValidationError}
      />

      <ConfirmModal
        open={confirmAction !== null}
        title={confirmModalTitle}
        description={confirmModalDesc}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
