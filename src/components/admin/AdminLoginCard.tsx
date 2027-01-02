import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function AdminLoginCard() {
  const { adminAuthStatus, refreshAdminAuthStatus, setupAdminAccount, loginAsAdmin } = useApp();

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    refreshAdminAuthStatus();
  }, [refreshAdminAuthStatus]);

  useEffect(() => {
    if (adminAuthStatus?.hintUsername) {
      setUsername(adminAuthStatus.hintUsername);
    }
  }, [adminAuthStatus?.hintUsername]);

  const isSetup = Boolean(adminAuthStatus?.needsSetup);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }
    if (isSetup) {
      if (password.length < 6) {
        setError('Password minimal 6 karakter.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Konfirmasi password belum cocok.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isSetup) {
        await setupAdminAccount(username.trim(), password);
      } else {
        await loginAsAdmin(username.trim(), password);
      }
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses login admin.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14 sm:py-20 animate-fade-up">
      <div className="bg-white rounded-[26px] border border-[#DCE6F4] shadow-xl overflow-hidden">
        <div className="bg-[#142B4A] px-7 py-6 text-white">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-[#1769FF] flex items-center justify-center shrink-0">
              {isSetup ? <KeyRound className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
            </span>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FFC83D]">
                {isSetup ? 'Konfigurasi Awal' : 'Portal Pengelola'}
              </div>
              <h1 className="font-display font-extrabold text-xl leading-tight">
                {isSetup ? 'Buat Akun Admin Pertama' : 'Login Admin CMS'}
              </h1>
            </div>
          </div>
          <p className="text-xs text-[#C5D6EC] mt-3 leading-relaxed">
            {isSetup
              ? 'Buat username dan password khusus untuk mengelola konten PJOK Digital tanpa login Google. Password dapat diubah kapan saja di dalam Admin CMS.'
              : 'Masuk menggunakan akun admin khusus (bukan akun Google) untuk mengelola materi, kuis, asesmen, berita, dan gambar.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-[#FF647C]/10 border border-[#FF647C]/30 text-xs font-medium text-[#B8253C]">
              {error}
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">Username Admin</label>
            <div className="relative">
              <User className="w-4 h-4 text-[#8499B5] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="contoh: admin"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm text-[#142B4A] focus:outline-none focus:border-[#1769FF]"
                required
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">
              {isSetup ? 'Buat Password Baru (min. 6 karakter)' : 'Password'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8499B5] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSetup ? 'Minimal 6 karakter' : 'Masukkan password admin'}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#DCE6F4] text-sm text-[#142B4A] focus:outline-none focus:border-[#1769FF]"
                required
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="p-1.5 text-[#8499B5] hover:text-[#142B4A] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label={showPass ? 'Sembunyikan password' : 'Lihat password'}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {isSetup && (
            <div>
              <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">
                Ulangi Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8499B5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang password"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm text-[#142B4A] focus:outline-none focus:border-[#1769FF]"
                  required
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || adminAuthStatus === null}
            className="w-full py-3 rounded-xl bg-[#1769FF] hover:bg-[#0E50CC] disabled:opacity-60 text-white font-display font-bold text-sm transition-colors cursor-pointer"
          >
            {submitting
              ? 'Memproses…'
              : isSetup
                ? 'Simpan & Masuk ke Admin CMS'
                : 'Masuk ke Admin CMS'}
          </button>

          {adminAuthStatus?.envManaged && (
            <p className="text-[11px] text-[#647A96] text-center leading-relaxed pt-1">
              Kredensial admin dikelola dari variabel server <code>ADMIN_PASSWORD</code>.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
