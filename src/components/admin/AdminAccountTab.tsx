import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export function AdminAccountTab() {
  const { adminUsername, adminAuthStatus, isCustomAdmin, changeAdminCredentials, logoutAdmin } = useApp();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState(adminUsername || 'admin');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!currentPassword) {
      setError('Masukkan password saat ini untuk verifikasi.');
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }
    if (newPassword && newPassword !== confirmPassword) {
      setError('Konfirmasi password baru belum cocok.');
      return;
    }

    setSaving(true);
    try {
      const msg = await changeAdminCredentials({
        currentPassword,
        newUsername: newUsername.trim(),
        newPassword: newPassword || undefined,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(msg);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui akun admin.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-[24px] border border-[#E2EAF5] p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-[#1769FF]/10 text-[#1769FF] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </span>
            <div>
              <h2 className="font-display font-bold text-xl text-[#142B4A]">
                Akun & Password Admin
              </h2>
              <p className="text-xs text-[#647A96] mt-0.5">
                Login admin tidak menggunakan Google. Ubah username atau password secara berkala untuk keamanan.
              </p>
            </div>
          </div>
          {isCustomAdmin && (
            <button
              type="button"
              onClick={logoutAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#FF647C]/30 bg-[#FF647C]/10 hover:bg-[#FF647C]/20 text-[#B8253C] text-xs font-semibold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar Akun Admin
            </button>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-4 bg-[#F5F8FC] rounded-2xl p-4 border border-[#E2EAF5] text-xs">
          <div>
            <div className="text-[#647A96]">Username Aktif</div>
            <div className="font-display font-bold text-sm text-[#142B4A] mt-0.5">
              {adminUsername || 'admin'}
            </div>
          </div>
          <div>
            <div className="text-[#647A96]">Metode Penyimpanan</div>
            <div className="font-semibold text-[#142B4A] mt-0.5">
              {adminAuthStatus?.envManaged
                ? 'Variabel Server (ADMIN_PASSWORD)'
                : 'Terenkripsi di Server (scrypt hash)'}
            </div>
          </div>
        </div>

        {adminAuthStatus?.envManaged ? (
          <div className="rounded-2xl bg-[#FFC83D]/15 border border-[#FFC83D]/35 p-4 text-xs text-[#142B4A] leading-relaxed">
            Saat ini password admin dikendalikan oleh variabel environment <code>ADMIN_PASSWORD</code> di server.
            Untuk mengubahnya, perbarui nilai <code>ADMIN_PASSWORD</code> (dan opsional <code>ADMIN_USERNAME</code>) pada panel <strong>Settings &gt; Secrets</strong>.
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4 max-w-lg">
            {error && (
              <div className="px-3.5 py-2.5 rounded-xl bg-[#FF647C]/10 border border-[#FF647C]/30 text-xs font-medium text-[#B8253C]">
                {error}
              </div>
            )}
            {success && (
              <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#38B66B]/15 border border-[#38B66B]/30 text-xs font-semibold text-[#1E7E45]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {success}
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">
                Username Baru
              </label>
              <input
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm focus:outline-none focus:border-[#1769FF]"
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">
                Password Saat Ini *
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Wajib diisi untuk menyimpan perubahan"
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#DCE6F4] text-sm focus:outline-none focus:border-[#1769FF]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="p-1.5 text-[#8499B5] hover:text-[#142B4A] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                  aria-label="Lihat atau sembunyikan password"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">
                  Password Baru (opsional)
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 karakter"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm focus:outline-none focus:border-[#1769FF]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">
                  Ulangi Password Baru
                </label>
                <input
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm focus:outline-none focus:border-[#1769FF]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1769FF] hover:bg-[#0E50CC] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {saving ? 'Menyimpan…' : 'Simpan Perubahan Akun'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
