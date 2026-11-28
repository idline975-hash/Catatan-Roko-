import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from '../firebase';
import type {
  BrandInputPayload,
  BrandItem,
  SaleEntry,
  SaleInputPayload,
} from '../types/sales';
import {
  formatTimestamp,
  generateEntryId,
  parseTimestampToDateMeta,
  sanitizeBrandId,
} from '../utils/formatters';
import {computeNextNomor, computeSalesSummary} from '../utils/salesCalculations';
import {
  MIGRATION_DISMISSED_KEY,
  buildDefaultBrands,
  clearLocalSalesData,
  loadBrandsData,
  loadSalesData,
  saveBrandsData,
  saveSalesData,
} from '../utils/storage';

interface UseSalesLedgerOptions {
  onStorageError?: () => void;
  onAuthFeedback?: (message: string, type: 'success' | 'error' | 'info') => void;
}

export function useSalesLedger(options?: UseSalesLedgerOptions) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);

  const [localEntries, setLocalEntries] = useState<SaleEntry[]>(() => loadSalesData());
  const [localBrands, setLocalBrands] = useState<BrandItem[]>(() => loadBrandsData());

  const [cloudEntries, setCloudEntries] = useState<SaleEntry[]>([]);
  const [cloudBrands, setCloudBrands] = useState<BrandItem[]>([]);

  const [migrationDismissed, setMigrationDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(MIGRATION_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  const onStorageErrorRef = useRef(options?.onStorageError);
  onStorageErrorRef.current = options?.onStorageError;
  const onAuthFeedbackRef = useRef(options?.onAuthFeedback);
  onAuthFeedbackRef.current = options?.onAuthFeedback;

  const isCloudMode = Boolean(authReady && user);
  const entries = isCloudMode ? cloudEntries : localEntries;
  const brands = isCloudMode
    ? cloudBrands.length > 0
      ? cloudBrands
      : localBrands
    : localBrands;

  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const brandsRef = useRef(brands);
  brandsRef.current = brands;

  const isInitialMount = useRef(true);
  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (!isCloudMode) {
      const okSales = saveSalesData(localEntries);
      const okBrands = saveBrandsData(localBrands);
      if (!okSales || !okBrands) {
        onStorageErrorRef.current?.();
      }
    }
  }, [isCloudMode, localEntries, localBrands]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setCloudEntries([]);
        setCloudBrands([]);
        setCloudLoading(false);
      }
    });
    return () => unsub();
  }, []);

  // Ensure user profile & default brands exist in Firestore, then subscribe in real time.
  useEffect(() => {
    if (!authReady || !user) return;

    let cancelled = false;
    let unsubBrands: (() => void) | undefined;
    let unsubSales: (() => void) | undefined;

    const setupCloudListeners = async () => {
      setCloudLoading(true);
      const uid = user.uid;
      const userDocPath = `users/${uid}`;
      const userDocRef = doc(db, 'users', uid);

      try {
        const userSnap = await getDoc(userDocRef);
        if (!userSnap.exists()) {
          await setDoc(userDocRef, {
            uid,
            displayName: (user.displayName || 'Pemilik Toko').slice(0, 100),
            email: (user.email || '').slice(0, 160),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(userDocRef, {
            displayName: (user.displayName || 'Pemilik Toko').slice(0, 100),
            email: (user.email || '').slice(0, 160),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, userDocPath);
      }

      if (cancelled) return;

      // Seed default brands if the user has no brands in Firestore yet
      const brandsPath = `users/${uid}/brands`;
      const brandsQuery = query(
        collection(db, brandsPath),
        where('ownerId', '==', uid),
      );
      try {
        const existingBrandsSnap = await getDocs(brandsQuery);
        if (existingBrandsSnap.empty) {
          const seedList = buildDefaultBrands();
          const batch = writeBatch(db);
          for (const b of seedList) {
            const ref = doc(db, brandsPath, b.id);
            batch.set(ref, {
              id: b.id,
              ownerId: uid,
              name: b.name,
              defaultPrice: b.defaultPrice,
              costPrice: b.costPrice,
              stock: b.stock,
              lowStockThreshold: b.lowStockThreshold,
              sortOrder: b.sortOrder,
              isOther: b.isOther,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, brandsPath);
      }

      if (cancelled) return;

      unsubBrands = onSnapshot(
        brandsQuery,
        (snapshot) => {
          const next: BrandItem[] = snapshot.docs
            .map((d) => {
              const data = d.data();
              return {
                id: String(data.id ?? d.id),
                name: String(data.name ?? ''),
                defaultPrice: Number(data.defaultPrice ?? 0),
                costPrice: Number(data.costPrice ?? 0),
                stock: Number(data.stock ?? 0),
                lowStockThreshold: Number(data.lowStockThreshold ?? 0),
                sortOrder: Number(data.sortOrder ?? 0),
                isOther: Boolean(data.isOther),
              };
            })
            .sort((a, b) => a.sortOrder - b.sortOrder);
          setCloudBrands(next);
          setCloudLoading(false);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, brandsPath);
        },
      );

      const salesPath = `users/${uid}/sales`;
      const salesQuery = query(
        collection(db, salesPath),
        where('ownerId', '==', uid),
      );

      unsubSales = onSnapshot(
        salesQuery,
        (snapshot) => {
          const next: SaleEntry[] = snapshot.docs.map((d) => {
            const data = d.data();
            return {
              id: String(data.id ?? d.id),
              nomor: Number(data.nomor ?? 1),
              brandId: String(data.brandId ?? 'dan_lain_lain'),
              category: String(data.category ?? 'DAN LAIN LAIN'),
              customName: String(data.customName ?? ''),
              unitPrice: Number(data.unitPrice ?? 0),
              costPrice: Number(data.costPrice ?? 0),
              qty: Number(data.qty ?? 1),
              total: Number(data.total ?? 0),
              profit: Number(data.profit ?? 0),
              soldAt: String(data.soldAt ?? ''),
              dateKey: String(data.dateKey ?? ''),
              timestamp: String(data.timestamp ?? ''),
            };
          });
          setCloudEntries(next);
          setCloudLoading(false);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, salesPath);
        },
      );
    };

    void setupCloudListeners().catch((err) => {
      setCloudLoading(false);
      onAuthFeedbackRef.current?.(
        err instanceof Error ? err.message : 'Gagal terhubung ke cloud.',
        'error',
      );
    });

    return () => {
      cancelled = true;
      unsubBrands?.();
      unsubSales?.();
    };
  }, [authReady, user]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      onAuthFeedbackRef.current?.(
        'Berhasil masuk. Data sekarang tersinkronisasi dengan Google Cloud.',
        'success',
      );
    } catch (error) {
      const message =
        error instanceof Error && error.message.includes('popup-closed')
          ? 'Login Google dibatalkan.'
          : 'Gagal masuk dengan Google. Coba lagi.';
      onAuthFeedbackRef.current?.(message, 'error');
    }
  }, []);

  const signOutUser = useCallback(async () => {
    try {
      await signOut(auth);
      onAuthFeedbackRef.current?.(
        'Keluar dari akun. Beralih ke penyimpanan lokal browser.',
        'info',
      );
    } catch {
      onAuthFeedbackRef.current?.('Gagal keluar dari akun.', 'error');
    }
  }, []);

  const localEntriesToMigrateCount =
    isCloudMode && !migrationDismissed ? localEntries.length : 0;

  const dismissLocalMigration = useCallback(() => {
    setMigrationDismissed(true);
    try {
      localStorage.setItem(MIGRATION_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  const migrateLocalToCloud = useCallback(async () => {
    if (!user || localEntries.length === 0) return;
    const uid = user.uid;
    const salesPath = `users/${uid}/sales`;
    const brandsPath = `users/${uid}/brands`;

    try {
      const existingBrandIds = new Set(cloudBrands.map((b) => b.id));
      const existingEntryIds = new Set(cloudEntries.map((e) => e.id));
      const batch = writeBatch(db);

      for (const b of localBrands) {
        if (!existingBrandIds.has(b.id)) {
          batch.set(doc(db, brandsPath, b.id), {
            id: b.id,
            ownerId: uid,
            name: b.name.slice(0, 60),
            defaultPrice: b.defaultPrice,
            costPrice: b.costPrice,
            stock: b.stock,
            lowStockThreshold: b.lowStockThreshold,
            sortOrder: b.sortOrder,
            isOther: b.isOther,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      let migratedCount = 0;
      for (const item of localEntries) {
        const targetId = existingEntryIds.has(item.id) ? generateEntryId() : item.id;
        batch.set(doc(db, salesPath, targetId), {
          id: targetId,
          ownerId: uid,
          nomor: item.nomor,
          brandId: item.brandId,
          category: item.category.slice(0, 60),
          customName: item.customName.slice(0, 100),
          unitPrice: item.unitPrice,
          costPrice: item.costPrice,
          qty: item.qty,
          total: item.total,
          profit: item.profit,
          soldAt: item.soldAt,
          dateKey: item.dateKey,
          timestamp: item.timestamp.slice(0, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        migratedCount += 1;
      }

      await batch.commit();
      clearLocalSalesData();
      setLocalEntries([]);
      dismissLocalMigration();
      onAuthFeedbackRef.current?.(
        `${migratedCount} transaksi lokal berhasil dipindahkan ke Cloud.`,
        'success',
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, salesPath);
    }
  }, [
    user,
    localEntries,
    localBrands,
    cloudBrands,
    cloudEntries,
    dismissLocalMigration,
  ]);

  const nextNomor = useMemo(() => computeNextNomor(entries), [entries]);
  const summary = useMemo(
    () => computeSalesSummary(entries, brands),
    [entries, brands],
  );

  const adjustBrandStock = useCallback(
    async (brandId: string, delta: number) => {
      if (delta === 0) return;
      const target = brandsRef.current.find((b) => b.id === brandId);
      if (!target) return;
      const nextStock = Math.max(0, target.stock + delta);

      if (isCloudMode && user) {
        const path = `users/${user.uid}/brands/${brandId}`;
        try {
          await updateDoc(doc(db, path), {
            stock: nextStock,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        setLocalBrands((prev) =>
          prev.map((b) => (b.id === brandId ? {...b, stock: nextStock} : b)),
        );
      }
    },
    [isCloudMode, user],
  );

  const addEntry = useCallback(
    (payload: SaleInputPayload): SaleEntry => {
      const targetBrand = brandsRef.current.find((b) => b.id === payload.brandId);
      const cleanCustomName = targetBrand?.isOther
        ? payload.customName.trim().slice(0, 100)
        : '';
      const dateMeta = parseTimestampToDateMeta(
        payload.soldAt ? formatTimestamp(new Date(payload.soldAt)) : undefined,
        payload.soldAt,
      );
      const total = Math.round(payload.unitPrice * payload.qty);
      const costPrice = Math.max(0, Math.round(payload.costPrice));
      const profit = total - costPrice * payload.qty;

      const newEntry: SaleEntry = {
        id: generateEntryId(),
        nomor: Math.max(1, Math.floor(payload.nomor)),
        brandId: payload.brandId,
        category: payload.category.slice(0, 60),
        customName: cleanCustomName,
        unitPrice: Math.round(payload.unitPrice),
        costPrice,
        qty: Math.max(1, Math.floor(payload.qty)),
        total,
        profit,
        soldAt: dateMeta.soldAt,
        dateKey: dateMeta.dateKey,
        timestamp: dateMeta.timestamp,
      };

      if (isCloudMode && user) {
        const salesPath = `users/${user.uid}/sales/${newEntry.id}`;
        void setDoc(doc(db, salesPath), {
          ...newEntry,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          handleFirestoreError(error, OperationType.CREATE, salesPath);
        });
      } else {
        setLocalEntries((prev) => [...prev, newEntry]);
      }

      if (targetBrand && targetBrand.stock > 0) {
        void adjustBrandStock(targetBrand.id, -newEntry.qty);
      }

      return newEntry;
    },
    [isCloudMode, user, adjustBrandStock],
  );

  const updateEntry = useCallback(
    (id: string, payload: SaleInputPayload): SaleEntry | null => {
      const existing = entriesRef.current.find((item) => item.id === id);
      if (!existing) return null;

      const targetBrand = brandsRef.current.find((b) => b.id === payload.brandId);
      const cleanCustomName = targetBrand?.isOther
        ? payload.customName.trim().slice(0, 100)
        : '';
      const dateMeta = payload.soldAt
        ? parseTimestampToDateMeta(
            formatTimestamp(new Date(payload.soldAt)),
            payload.soldAt,
          )
        : {
            soldAt: existing.soldAt,
            dateKey: existing.dateKey,
            timestamp: existing.timestamp,
          };

      const qty = Math.max(1, Math.floor(payload.qty));
      const unitPrice = Math.round(payload.unitPrice);
      const costPrice = Math.max(0, Math.round(payload.costPrice));
      const total = unitPrice * qty;
      const profit = total - costPrice * qty;

      const updated: SaleEntry = {
        ...existing,
        nomor: Math.max(1, Math.floor(payload.nomor)),
        brandId: payload.brandId,
        category: payload.category.slice(0, 60),
        customName: cleanCustomName,
        unitPrice,
        costPrice,
        qty,
        total,
        profit,
        soldAt: dateMeta.soldAt,
        dateKey: dateMeta.dateKey,
        timestamp: dateMeta.timestamp,
      };

      if (isCloudMode && user) {
        const path = `users/${user.uid}/sales/${id}`;
        void updateDoc(doc(db, path), {
          nomor: updated.nomor,
          brandId: updated.brandId,
          category: updated.category,
          customName: updated.customName,
          unitPrice: updated.unitPrice,
          costPrice: updated.costPrice,
          qty: updated.qty,
          total: updated.total,
          profit: updated.profit,
          soldAt: updated.soldAt,
          dateKey: updated.dateKey,
          timestamp: updated.timestamp,
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          handleFirestoreError(error, OperationType.UPDATE, path);
        });
      } else {
        setLocalEntries((prev) =>
          prev.map((item) => (item.id === id ? updated : item)),
        );
      }

      // Sync stock delta when qty or brand changed
      if (existing.brandId === updated.brandId) {
        const diff = existing.qty - updated.qty;
        if (diff !== 0) {
          void adjustBrandStock(updated.brandId, diff);
        }
      } else {
        void adjustBrandStock(existing.brandId, existing.qty);
        void adjustBrandStock(updated.brandId, -updated.qty);
      }

      return updated;
    },
    [isCloudMode, user, adjustBrandStock],
  );

  const deleteEntry = useCallback(
    (id: string) => {
      const existing = entriesRef.current.find((item) => item.id === id);

      if (isCloudMode && user) {
        const path = `users/${user.uid}/sales/${id}`;
        void deleteDoc(doc(db, path)).catch((error) => {
          handleFirestoreError(error, OperationType.DELETE, path);
        });
      } else {
        setLocalEntries((prev) => prev.filter((item) => item.id !== id));
      }

      if (existing) {
        void adjustBrandStock(existing.brandId, existing.qty);
      }
    },
    [isCloudMode, user, adjustBrandStock],
  );

  const resetAll = useCallback(async () => {
    if (isCloudMode && user) {
      const salesPath = `users/${user.uid}/sales`;
      try {
        const current = entriesRef.current;
        const batchSize = 400;
        for (let i = 0; i < current.length; i += batchSize) {
          const batch = writeBatch(db);
          const slice = current.slice(i, i + batchSize);
          for (const item of slice) {
            batch.delete(doc(db, salesPath, item.id));
          }
          await batch.commit();
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, salesPath);
      }
    } else {
      setLocalEntries([]);
    }
  }, [isCloudMode, user]);

  const addBrand = useCallback(
    (payload: BrandInputPayload): BrandItem => {
      const cleanName = payload.name.trim().slice(0, 60);
      let candidateId = sanitizeBrandId(cleanName);
      const existingIds = new Set(brandsRef.current.map((b) => b.id));
      if (existingIds.has(candidateId)) {
        candidateId = `${candidateId}_${Date.now().toString(36).slice(-4)}`;
      }
      const nextSortOrder =
        brandsRef.current.reduce((max, b) => Math.max(max, b.sortOrder), -1) + 1;

      const created: BrandItem = {
        id: candidateId,
        name: cleanName,
        defaultPrice: Math.max(0, Math.round(payload.defaultPrice)),
        costPrice: Math.max(0, Math.round(payload.costPrice)),
        stock: Math.max(0, Math.floor(payload.stock)),
        lowStockThreshold: Math.max(0, Math.floor(payload.lowStockThreshold)),
        sortOrder: nextSortOrder,
        isOther: payload.isOther,
      };

      if (isCloudMode && user) {
        const path = `users/${user.uid}/brands/${created.id}`;
        void setDoc(doc(db, path), {
          ...created,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          handleFirestoreError(error, OperationType.CREATE, path);
        });
      } else {
        setLocalBrands((prev) => [...prev, created]);
      }

      return created;
    },
    [isCloudMode, user],
  );

  const updateBrand = useCallback(
    (id: string, payload: BrandInputPayload) => {
      const existing = brandsRef.current.find((b) => b.id === id);
      if (!existing) return;

      const updated: BrandItem = {
        ...existing,
        name: payload.name.trim().slice(0, 60),
        defaultPrice: Math.max(0, Math.round(payload.defaultPrice)),
        costPrice: Math.max(0, Math.round(payload.costPrice)),
        stock: Math.max(0, Math.floor(payload.stock)),
        lowStockThreshold: Math.max(0, Math.floor(payload.lowStockThreshold)),
        isOther: payload.isOther,
      };

      if (isCloudMode && user) {
        const path = `users/${user.uid}/brands/${id}`;
        void updateDoc(doc(db, path), {
          name: updated.name,
          defaultPrice: updated.defaultPrice,
          costPrice: updated.costPrice,
          stock: updated.stock,
          lowStockThreshold: updated.lowStockThreshold,
          sortOrder: updated.sortOrder,
          isOther: updated.isOther,
          updatedAt: serverTimestamp(),
        }).catch((error) => {
          handleFirestoreError(error, OperationType.UPDATE, path);
        });
      } else {
        setLocalBrands((prev) => prev.map((b) => (b.id === id ? updated : b)));
      }
    },
    [isCloudMode, user],
  );

  const deleteBrand = useCallback(
    (id: string) => {
      if (isCloudMode && user) {
        const path = `users/${user.uid}/brands/${id}`;
        void deleteDoc(doc(db, path)).catch((error) => {
          handleFirestoreError(error, OperationType.DELETE, path);
        });
      } else {
        setLocalBrands((prev) => prev.filter((b) => b.id !== id));
      }
    },
    [isCloudMode, user],
  );

  const importSalesBatch = useCallback(
    async (newEntries: readonly SaleEntry[], newBrands: readonly BrandItem[]) => {
      if (isCloudMode && user) {
        const uid = user.uid;
        const brandsPath = `users/${uid}/brands`;
        const salesPath = `users/${uid}/sales`;

        try {
          const allOps: Array<() => void> = [];
          const batchSize = 400;

          const itemsToWrite = [
            ...newBrands.map((b) => ({kind: 'brand' as const, data: b})),
            ...newEntries.map((e) => ({kind: 'sale' as const, data: e})),
          ];

          for (let i = 0; i < itemsToWrite.length; i += batchSize) {
            const batch = writeBatch(db);
            const slice = itemsToWrite.slice(i, i + batchSize);
            for (const op of slice) {
              if (op.kind === 'brand') {
                const b = op.data;
                batch.set(doc(db, brandsPath, b.id), {
                  ...b,
                  ownerId: uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              } else {
                const s = op.data;
                batch.set(doc(db, salesPath, s.id), {
                  ...s,
                  ownerId: uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
            }
            await batch.commit();
          }
          void allOps;
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, salesPath);
        }
      } else {
        if (newBrands.length > 0) {
          setLocalBrands((prev) => [...prev, ...newBrands]);
        }
        if (newEntries.length > 0) {
          setLocalEntries((prev) => [...prev, ...newEntries]);
        }
      }
    },
    [isCloudMode, user],
  );

  return {
    user,
    authReady,
    isCloudMode,
    cloudLoading,
    entries,
    brands,
    nextNomor,
    summary,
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
  };
}
