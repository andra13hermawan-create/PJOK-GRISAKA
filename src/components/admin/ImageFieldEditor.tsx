import React, { useRef, useState } from 'react';
import {
  Check,
  Image as ImageIcon,
  Link2,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { PJOK_IMAGE_PRESETS } from '../../data/seedData';
import { MAX_IMAGE_URL_LENGTH, safeImageUrl } from '../../lib/firebase';
import { SportCoverImage } from '../SportVisual';

interface ImageFieldEditorProps {
  label: string;
  helperText?: string;
  value: string;
  onChange: (value: string) => void;
  defaultUrl?: string;
  sportTag?: string;
  aspectClassName?: string;
  compact?: boolean;
}

const ALLOWED_UPLOAD_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

async function compressImageToDataUrl(file: File): Promise<string> {
  if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
    throw new Error('Format file harus JPG, PNG, atau WebP.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal 10 MB sebelum dikompresi.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('File gambar tidak dapat dibaca.'));
      el.src = objectUrl;
    });

    const maxWidths = [960, 800, 640];
    const qualities = [0.76, 0.66, 0.56];

    for (let i = 0; i < maxWidths.length; i += 1) {
      const maxWidth = maxWidths[i];
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Browser tidak mendukung kompresi gambar.');

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const dataUrl = canvas.toDataURL('image/jpeg', qualities[i]);
      if (dataUrl.length <= MAX_IMAGE_URL_LENGTH) {
        return dataUrl;
      }
    }

    throw new Error('Ukuran hasil kompresi masih terlalu besar. Gunakan foto yang lebih ringan.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ImageFieldEditor({
  label,
  helperText,
  value,
  onChange,
  defaultUrl,
  sportTag = 'PJOK',
  aspectClassName = 'aspect-[16/9]',
  compact = false,
}: ImageFieldEditorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showPresets, setShowPresets] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isDataUpload = value.startsWith('data:image/');
  const isInvalidExternal = Boolean(value.trim()) && !safeImageUrl(value);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      onChange(compressed);
      setShowPresets(false);
      setShowUrlInput(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses gambar.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#DCE6F4] bg-[#F8FBFF] p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <label className="text-xs font-bold text-[#142B4A] block">{label}</label>
          {helperText && (
            <p className="text-[11px] text-[#647A96] mt-0.5">{helperText}</p>
          )}
        </div>
        {isDataUpload && (
          <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#38B66B]/15 text-[#1D7A44]">
            Foto Terupload ({Math.round((value.length * 0.75) / 1024)} KB)
          </span>
        )}
      </div>

      <div className={`grid gap-3 ${compact ? 'sm:grid-cols-[160px_1fr]' : 'md:grid-cols-[260px_1fr]'} items-start`}>
        {/* Live Preview */}
        <div className={`relative rounded-xl overflow-hidden border border-[#D4E1F2] bg-[#E9F4FF] ${aspectClassName}`}>
          <SportCoverImage
            src={value}
            alt={`Pratinjau ${label}`}
            sportTag={sportTag}
            className="w-full h-full"
          />
        </div>

        {/* Action Controls */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#1769FF] hover:bg-[#0E50CC] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Mengompresi…' : 'Upload Foto'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowPresets((prev) => !prev);
                setShowUrlInput(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                showPresets
                  ? 'bg-[#142B4A] text-white border-[#142B4A]'
                  : 'bg-white text-[#142B4A] border-[#D4E1F2] hover:border-[#1769FF]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Pilih Galeri ({PJOK_IMAGE_PRESETS.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setShowUrlInput((prev) => !prev);
                setShowPresets(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                showUrlInput
                  ? 'bg-[#142B4A] text-white border-[#142B4A]'
                  : 'bg-white text-[#142B4A] border-[#D4E1F2] hover:border-[#1769FF]'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              Link URL
            </button>
            {defaultUrl && value !== defaultUrl && (
              <button
                type="button"
                onClick={() => {
                  onChange(defaultUrl);
                  setErrorMsg(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#D4E1F2] bg-white hover:bg-[#FFF4E8] hover:border-[#FF8A26] text-[#142B4A] text-xs font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Default
              </button>
            )}
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setErrorMsg(null);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#FFD6DD] bg-white hover:bg-[#FFF0F3] text-[#D93850] text-xs font-semibold transition-colors cursor-pointer"
                title="Hapus gambar"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <p className="text-[11px] text-[#647A96] leading-relaxed">
            Upload otomatis dikompresi (JPG/PNG/WebP) agar ringan &amp; cepat dimuat di semua perangkat, atau pilih dari galeri olahraga siap pakai.
          </p>

          {errorMsg && (
            <div className="rounded-xl bg-[#FF647C]/10 border border-[#FF647C]/30 px-3 py-2 text-[11px] font-medium text-[#B82840]">
              {errorMsg}
            </div>
          )}

          {isInvalidExternal && (
            <div className="rounded-xl bg-[#FFC83D]/20 border border-[#FFC83D]/50 px-3 py-2 text-[11px] font-medium text-[#7A5400]">
              Link tidak valid atau tidak didukung. Gunakan URL https://, path /src/assets/…, atau Upload Foto.
            </div>
          )}

          {showUrlInput && (
            <div className="space-y-1.5 pt-1">
              <input
                type="text"
                value={isDataUpload ? '' : value}
                onChange={(e) => {
                  setErrorMsg(null);
                  onChange(e.target.value);
                }}
                placeholder="https://contoh.com/gambar-olahraga.jpg"
                className="w-full px-3.5 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs text-[#142B4A]"
              />
              {isDataUpload && (
                <p className="text-[10px] text-[#647A96]">
                  Saat ini menggunakan foto upload. Menempel link baru akan menggantinya.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Preset Gallery Grid */}
      {showPresets && (
        <div className="pt-2 border-t border-[#E2EAF5]">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {PJOK_IMAGE_PRESETS.map((preset) => {
              const selected = value === preset.url;
              return (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => {
                    onChange(preset.url);
                    setErrorMsg(null);
                  }}
                  className={`group relative rounded-xl overflow-hidden border-2 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-[#1769FF] ring-2 ring-[#1769FF]/25'
                      : 'border-transparent hover:border-[#1769FF]/50'
                  }`}
                >
                  <div className="aspect-[16/10] bg-[#E9F4FF]">
                    <img
                      src={preset.url}
                      alt={preset.label}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="bg-white px-2 py-1.5">
                    <div className="text-[10px] font-bold text-[#142B4A] truncate">
                      {preset.label}
                    </div>
                    <div className="text-[9px] text-[#647A96] truncate">
                      {preset.category}
                    </div>
                  </div>
                  {selected && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#1769FF] text-white flex items-center justify-center shadow">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
