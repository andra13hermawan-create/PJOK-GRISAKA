import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message || 'Terjadi kendala yang tidak terduga.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed.operationType && parsed.path) {
        readable = `Akses ditolak pada ${parsed.path} (${parsed.operationType}). Pastikan Anda sudah masuk dengan akun yang memiliki izin.`;
      }
    } catch {
      // plain text error
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F8FC] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 border border-[#DCE6F4] text-center shadow-sm">
            <div className="w-12 h-12 rounded-2xl bg-[#FF647C]/10 text-[#FF647C] flex items-center justify-center mx-auto mb-4">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="font-display font-bold text-xl text-[#142B4A] mb-2">
              Halaman Mengalami Kendala
            </h2>
            <p className="text-sm text-[#4F6583] mb-6 leading-relaxed">{this.state.message}</p>
            <button
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1769FF] text-white text-sm font-semibold hover:bg-[#0E50CC] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Muat Ulang Tampilan
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
