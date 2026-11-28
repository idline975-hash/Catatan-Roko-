import type {User} from 'firebase/auth';
import {LogIn, LogOut} from 'lucide-react';
import type {ViewMode} from '../types/sales';

interface HeaderProps {
  activeView: ViewMode;
  totalTransactions: number;
  lowStockCount: number;
  user: User | null;
  authReady: boolean;
  onSwitchView: (view: ViewMode) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function Header({
  activeView,
  totalTransactions,
  lowStockCount,
  user,
  authReady,
  onSwitchView,
  onSignIn,
  onSignOut,
}: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 py-3 sm:px-6 lg:px-8">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => onSwitchView('input')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-md cursor-pointer"
        >
          Catatan Roko
        </button>

        {/* Zone 2: Direct single-line navigation links */}
        <nav
          aria-label="Navigasi utama"
          className="flex items-center gap-4 sm:gap-6 overflow-x-auto text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onSwitchView('input')}
            aria-current={activeView === 'input' ? 'page' : undefined}
            className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-sm ${
              activeView === 'input'
                ? 'font-semibold text-emerald-700'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Input Data
            {activeView === 'input' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-emerald-600"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSwitchView('table')}
            aria-current={activeView === 'table' ? 'page' : undefined}
            className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-sm ${
              activeView === 'table'
                ? 'font-semibold text-emerald-700'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tabel &amp; Rekap
            <span className="ml-1.5 font-mono text-xs text-slate-500 tabular-nums">
              ({totalTransactions})
            </span>
            {activeView === 'table' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-emerald-600"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSwitchView('brands')}
            aria-current={activeView === 'brands' ? 'page' : undefined}
            className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-sm ${
              activeView === 'brands'
                ? 'font-semibold text-emerald-700'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Merek &amp; Stok
            {lowStockCount > 0 && (
              <span className="ml-1.5 font-mono text-xs font-semibold text-amber-700 tabular-nums">
                ({lowStockCount} menipis)
              </span>
            )}
            {activeView === 'brands' && (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 -bottom-[13px] h-0.5 bg-emerald-600"
              />
            )}
          </button>
        </nav>

        {/* Zone 3: Single primary account / sync control */}
        <div className="flex items-center shrink-0">
          {!authReady ? (
            <span className="text-xs text-slate-400 whitespace-nowrap">Memuat...</span>
          ) : user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Masuk sebagai ${user.email || user.displayName || 'Akun Google'} — klik untuk keluar`}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <span className="hidden sm:inline max-w-[120px] truncate text-slate-900">
                {user.displayName?.split(' ')[0] || 'Akun'}
              </span>
              <span className="hidden sm:inline text-slate-300" aria-hidden="true">
                |
              </span>
              <LogOut className="h-3.5 w-3.5 text-slate-500 shrink-0" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Sync Google</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
