import {AlertTriangle, RefreshCw} from 'lucide-react';
import {Component, type ErrorInfo, type ReactNode} from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan yang tidak terduga.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught application error:', error, info);
  }

  handleReload = () => {
    this.setState({hasError: false, message: ''});
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let friendlyDetail = 'Silakan muat ulang halaman atau coba masuk ulang.';
    try {
      const parsed = JSON.parse(this.state.message) as {error?: string; operationType?: string};
      if (parsed.error && parsed.error.toLowerCase().includes('permission')) {
        friendlyDetail = 'Akses ke database ditolak. Pastikan Anda masuk dengan akun Google yang terverifikasi.';
      } else if (parsed.error) {
        friendlyDetail = parsed.error;
      }
    } catch {
      if (this.state.message) {
        friendlyDetail = this.state.message;
      }
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Terjadi Gangguan Aplikasi
          </h2>
          <p className="mt-2 text-sm text-slate-600">{friendlyDetail}</p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Muat Ulang Halaman</span>
          </button>
        </div>
      </div>
    );
  }
}
