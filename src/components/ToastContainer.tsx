import { CheckCircle2, Info, X, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastContainer() {
  const { toasts, removeToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-18 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none no-print">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-2xl border shadow-lg text-sm bg-white animate-badge-pop ${
            t.type === 'success'
              ? 'border-[#38B66B]/35 text-[#142B4A]'
              : t.type === 'error'
                ? 'border-[#FF647C]/40 text-[#142B4A]'
                : 'border-[#1769FF]/25 text-[#142B4A]'
          }`}
        >
          {t.type === 'success' ? (
            <CheckCircle2 className="w-4.5 h-4.5 text-[#38B66B] shrink-0 mt-0.5" />
          ) : t.type === 'error' ? (
            <AlertCircle className="w-4.5 h-4.5 text-[#FF647C] shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4.5 h-4.5 text-[#1769FF] shrink-0 mt-0.5" />
          )}
          <span className="flex-1 text-xs sm:text-[13px] leading-snug">{t.text}</span>
          <button
            onClick={() => removeToast(t.id)}
            className="text-[#8499B5] hover:text-[#142B4A] cursor-pointer"
            aria-label="Tutup notifikasi"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
