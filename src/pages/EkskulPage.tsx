import React, { useState } from 'react';
import { Award, Calendar, CheckCircle2, Image as ImageIcon, MapPin, UserCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEFAULT_EXTRACURRICULARS, EKSKUL_BANNER_IMAGE } from '../data/seedData';
import { SportCoverImage } from '../components/SportVisual';
import { QuickImageModal } from '../components/QuickImageModal';
import type { ExtracurricularItem } from '../types/pjok';

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Menunggu', color: 'text-[#C27800] bg-[#FFC83D]/20' },
  verifying: { label: 'Dalam Verifikasi', color: 'text-[#1769FF] bg-[#E9F4FF]' },
  accepted: { label: 'Diterima', color: 'text-[#1E7E45] bg-[#38B66B]/18' },
  rejected: { label: 'Ditolak', color: 'text-[#D93850] bg-[#FF647C]/15' },
};

export function EkskulPage() {
  const {
    extracurriculars,
    registrations,
    user,
    profile,
    isGuruOrAdmin,
    upsertExtracurricular,
    submitRegistration,
    loginWithGoogle,
    pushToast,
  } = useApp();
  const [selectedClub, setSelectedClub] = useState<ExtracurricularItem | null>(null);
  const [editingClubImg, setEditingClubImg] = useState<ExtracurricularItem | null>(null);

  const [studentName, setStudentName] = useState(profile?.displayName === 'Tamu' ? '' : profile?.displayName || '');
  const [grade, setGrade] = useState(profile?.grade || 'Kelas VIII');
  const [nis, setNis] = useState('');
  const [clubId, setClubId] = useState(extracurriculars[0]?.id || '');
  const [parentContact, setParentContact] = useState('');
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      await loginWithGoogle();
      return;
    }
    if (!studentName.trim() || !consent || !clubId) {
      pushToast('error', 'Lengkapi nama siswa, pilihan ekskul, dan persetujuan orang tua.');
      return;
    }
    const chosen = extracurriculars.find((c) => c.id === clubId);
    setSubmitting(true);
    try {
      await submitRegistration({
        studentName,
        grade,
        nis,
        extracurricularId: clubId,
        extracurricularName: chosen?.name || 'Ekstrakurikuler',
        parentContact,
        parentConsent: consent,
      });
      setNis('');
      setParentContact('');
      setConsent(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-up space-y-12">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-[26px] min-h-[290px] sm:min-h-[340px] flex items-end text-white">
        <SportCoverImage
          src={EKSKUL_BANNER_IMAGE}
          alt="Atlet pelajar ekstrakurikuler olahraga sekolah"
          sportTag="Ekstrakurikuler"
          className="absolute inset-0 w-full h-full"
        />
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(90deg, rgba(20,43,74,0.88) 0%, rgba(20,43,74,0.58) 55%, rgba(20,43,74,0.2) 100%)',
          }}
        />
        <div className="relative z-10 p-7 sm:p-12 max-w-2xl">
          <div className="text-xs font-semibold text-[#FFC83D] mb-2">Find Your Passion, Build Your Talent!</div>
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl leading-tight tracking-tight mb-3">
            Discover Your Sports Talent
          </h1>
          <p className="text-sm sm:text-base text-[#E2EEFF] leading-relaxed">
            Kembangkan potensi, bangun karakter, tingkatkan keterampilan, dan raih prestasi melalui kegiatan ekstrakurikuler olahraga.
          </p>
        </div>
      </section>

      {/* Clubs Directory */}
      <section>
        <div className="mb-6">
          <h2 className="font-display font-extrabold text-2xl text-[#142B4A]">Cabang Ekstrakurikuler Olahraga</h2>
          <p className="text-sm text-[#647A96] mt-1">Pilih klub untuk melihat jadwal latihan, pembina, program mingguan, dan prestasi.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {extracurriculars.map((club) => (
            <article
              key={club.id}
              onClick={() => setSelectedClub(club)}
              className="bg-white rounded-[22px] border border-[#E2EAF5] overflow-hidden hover:border-[#38B66B]/60 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col group"
            >
              <div className="aspect-[16/10] w-full overflow-hidden relative">
                <SportCoverImage
                  src={club.thumbnailUrl}
                  alt={club.name}
                  sportTag={club.name}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                {isGuruOrAdmin && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingClubImg(club);
                    }}
                    className="absolute top-3 right-3 z-10 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-[11px] font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                    title="Ganti gambar ekstrakurikuler"
                  >
                    <ImageIcon className="w-3 h-3 text-[#FFC83D]" />
                    Ganti Gambar
                  </button>
                )}
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                  <span className="text-[#647A96]">{club.category}</span>
                  <span className={`font-semibold ${club.isOpen ? 'text-[#38B66B]' : 'text-[#647A96]'}`}>
                    {club.isOpen ? 'Pendaftaran Dibuka' : 'Ditutup'}
                  </span>
                </div>
                <h3 className="font-display font-bold text-lg text-[#142B4A] mb-2">{club.name}</h3>
                <p className="text-sm text-[#4F6583] line-clamp-2 mb-4 flex-1 leading-relaxed">{club.description}</p>
                <div className="space-y-1.5 pt-3 border-t border-[#EDF2F8] text-xs text-[#4F6583]">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[#1769FF] shrink-0" />
                    <span className="truncate">{club.schedule}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[#FF8A26] shrink-0" />
                    <span className="truncate">{club.location}</span>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Registration Form + Status Queue */}
      <section className="grid lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-[26px] border border-[#E2EAF5] p-6 sm:p-8 space-y-5"
        >
          <div>
            <h2 className="font-display font-extrabold text-2xl text-[#142B4A]">
              Formulir Pendaftaran Ekstrakurikuler
            </h2>
            <p className="text-xs sm:text-sm text-[#647A96] mt-1">
              Data siswa dilindungi dan hanya dapat diakses oleh pembina/guru PJOK yang berwenang.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">Nama Lengkap Siswa *</label>
              <input
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Nama lengkap sesuai absen"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm focus:outline-none focus:border-[#1769FF]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">Kelas *</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white focus:outline-none focus:border-[#1769FF]"
              >
                <option value="Kelas VII">Kelas VII</option>
                <option value="Kelas VIII">Kelas VIII</option>
                <option value="Kelas IX">Kelas IX</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">NIS (Opsional)</label>
              <input
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                placeholder="Nomor Induk Siswa"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm tabular-nums focus:outline-none focus:border-[#1769FF]"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">Pilih Ekstrakurikuler *</label>
              <select
                value={clubId}
                onChange={(e) => setClubId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white focus:outline-none focus:border-[#1769FF]"
              >
                {extracurriculars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-[#142B4A] block mb-1.5">
              Kontak Orang Tua / Wali (Opsional)
            </label>
            <input
              value={parentContact}
              onChange={(e) => setParentContact(e.target.value)}
              placeholder="Nomor telepon / WhatsApp orang tua"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm focus:outline-none focus:border-[#1769FF]"
            />
          </div>

          <label className="flex items-start gap-3 text-xs text-[#4F6583] cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#1769FF]"
            />
            <span>
              Saya menyatakan mengikuti kegiatan dengan sungguh-sungguh, menjaga keselamatan bersama, dan telah mendapat persetujuan orang tua/wali.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-xl bg-[#38B66B] hover:bg-[#2DA05B] text-white font-display font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {!user ? 'Masuk untuk Mendaftar' : submitting ? 'Mengirim…' : 'Kirim Pendaftaran'}
          </button>
        </form>

        {/* Registration Status Panel */}
        <div className="lg:col-span-5 bg-white rounded-[26px] border border-[#E2EAF5] p-6 sm:p-8">
          <h3 className="font-display font-bold text-lg text-[#142B4A] mb-2">Status Pendaftaran Saya</h3>
          <p className="text-xs text-[#647A96] mb-5">
            {user
              ? 'Pantau status verifikasi pendaftaran ekstrakurikuler yang telah kamu ajukan.'
              : 'Masuk dengan akun Google untuk melihat riwayat status pendaftaranmu.'}
          </p>
          {registrations.length === 0 ? (
            <div className="bg-[#F5F8FC] rounded-2xl p-6 text-center text-xs text-[#647A96]">
              Belum ada pendaftaran ekstrakurikuler tercatat.
            </div>
          ) : (
            <div className="space-y-3">
              {registrations.map((reg) => {
                const st = STATUS_LABELS[reg.status] || STATUS_LABELS.pending;
                return (
                  <div key={reg.id} className="p-4 rounded-2xl border border-[#E2EAF5] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-[#142B4A]">
                        {reg.extracurricularName}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-lg text-[11px] font-semibold ${st.color}`}>
                        {st.label}
                      </span>
                    </div>
                    <div className="text-xs text-[#647A96]">
                      {reg.studentName} · {reg.grade}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Club Detail Modal */}
      {selectedClub && (
        <div
          className="fixed inset-0 z-50 bg-[#142B4A]/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedClub(null)}
        >
          <div
            className="max-w-2xl w-full bg-white rounded-3xl border border-[#DCE6F4] max-h-[88vh] overflow-y-auto shadow-2xl animate-badge-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[16/7] w-full relative">
              <SportCoverImage
                src={selectedClub.thumbnailUrl}
                alt={selectedClub.name}
                sportTag={selectedClub.name}
                className="w-full h-full"
              />
              {isGuruOrAdmin && (
                <button
                  type="button"
                  onClick={() => setEditingClubImg(selectedClub)}
                  className="absolute top-4 left-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-xs font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                  title="Ganti gambar ekstrakurikuler"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#FFC83D]" />
                  Ganti Gambar
                </button>
              )}
              <button
                onClick={() => setSelectedClub(null)}
                className="absolute top-4 right-4 w-9 h-9 rounded-xl bg-white/90 text-[#142B4A] flex items-center justify-center cursor-pointer"
                aria-label="Tutup"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>
            <div className="p-6 sm:p-8 space-y-5">
              <div>
                <div className="text-xs text-[#647A96] mb-1">{selectedClub.category}</div>
                <h3 className="font-display font-extrabold text-2xl text-[#142B4A]">{selectedClub.name}</h3>
                <p className="text-sm text-[#4F6583] mt-2 leading-relaxed">{selectedClub.description}</p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4 text-xs bg-[#F5F8FC] rounded-2xl p-4">
                <div className="flex items-center gap-2 text-[#142B4A]">
                  <UserCheck className="w-4 h-4 text-[#1769FF]" />
                  Pembina: <strong>{selectedClub.advisorName}</strong>
                </div>
                <div className="flex items-center gap-2 text-[#142B4A]">
                  <CheckCircle2 className="w-4 h-4 text-[#38B66B]" />
                  Pelatih: <strong>{selectedClub.coachName}</strong>
                </div>
                <div className="flex items-center gap-2 text-[#142B4A]">
                  <Calendar className="w-4 h-4 text-[#FF8A26]" />
                  {selectedClub.schedule}
                </div>
                <div className="flex items-center gap-2 text-[#142B4A]">
                  <MapPin className="w-4 h-4 text-[#FF647C]" />
                  {selectedClub.location}
                </div>
              </div>
              <div>
                <h4 className="font-display font-bold text-sm text-[#142B4A] mb-2">Program Latihan Mingguan</h4>
                <pre className="whitespace-pre-wrap font-sans text-xs text-[#2B4263] leading-relaxed bg-[#E9F4FF]/55 p-4 rounded-2xl">
                  {selectedClub.trainingProgram}
                </pre>
              </div>
              {selectedClub.achievements.length > 0 && (
                <div>
                  <h4 className="font-display font-bold text-sm text-[#142B4A] mb-2 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#FFC83D]" />
                    Prestasi
                  </h4>
                  <ul className="list-disc pl-5 text-xs text-[#2B4263] space-y-1">
                    {selectedClub.achievements.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                </div>
              )}
              <button
                onClick={() => {
                  setClubId(selectedClub.id);
                  setSelectedClub(null);
                  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
                }}
                className="w-full py-3 rounded-xl bg-[#38B66B] text-white font-display font-semibold text-sm hover:bg-[#2DA05B] cursor-pointer"
              >
                Daftar ke {selectedClub.name}
              </button>
            </div>
          </div>
        </div>
      )}
      <QuickImageModal
        open={Boolean(editingClubImg)}
        title={editingClubImg?.name || ''}
        subtitle={editingClubImg ? `Ekstrakurikuler · ${editingClubImg.category}` : undefined}
        initialUrl={editingClubImg?.thumbnailUrl || ''}
        defaultUrl={
          editingClubImg
            ? DEFAULT_EXTRACURRICULARS.find((d) => d.id === editingClubImg.id)?.thumbnailUrl
            : undefined
        }
        sportTag={editingClubImg?.name}
        onClose={() => setEditingClubImg(null)}
        onSave={async (url) => {
          if (editingClubImg) {
            await upsertExtracurricular({ ...editingClubImg, thumbnailUrl: url });
            setSelectedClub((prev) =>
              prev && prev.id === editingClubImg.id ? { ...prev, thumbnailUrl: url } : prev,
            );
          }
        }}
      />
    </div>
  );
}
