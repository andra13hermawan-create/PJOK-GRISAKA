import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { ImageFieldEditor } from './admin/ImageFieldEditor';

interface QuickImageModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  initialUrl: string;
  defaultUrl?: string;
  sportTag?: string;
  onClose: () => void;
  onSave: (url: string) => Promise<void> | void;
}

export function QuickImageModal({
  open,
  title,
  subtitle,
  initialUrl,
  defaultUrl,
  sportTag = 'PJOK',
  onClose,
  onSave,
}: QuickImageModalProps) {
  const [url, setUrl] = useState(initialUrl);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setUrl(initialUrl || '');
    }
  }, [open, initialUrl]);

  if (!open) return null;

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(url);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#142B4A]/55 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-[26px] bg-white border border-[#DCE6F4] shadow-2xl overflow-hidden animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[#EDF2F8] bg-[#F8FBFF]">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#1769FF]">
              Edit Gambar
            </div>
            <h3 className="font-display font-extrabold text-lg text-[#142B4A] truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-[#647A96] mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-[#E9F4FF] text-[#647A96] hover:text-[#142B4A] cursor-pointer shrink-0"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5">
          <ImageFieldEditor
            label="Pilih atau Upload Foto Baru"
            helperText="Perubahan hanya memperbarui gambar untuk judul ini tanpa memengaruhi materi atau data lainnya."
            value={url}
            onChange={setUrl}
            defaultUrl={defaultUrl}
            sportTag={sportTag}
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-[#EDF2F8] bg-[#F8FBFF]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-[#DCE6F4] bg-white text-xs font-semibold text-[#4F6583] hover:text-[#142B4A] cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1769FF] hover:bg-[#0E50CC] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Menyimpan…' : 'Simpan Gambar'}
          </button>
        </div>
      </div>
    </div>
  );
}
