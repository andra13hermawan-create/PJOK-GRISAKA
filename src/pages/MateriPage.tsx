import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Clock,
  Download,
  Image as ImageIcon,
  Loader2,
  Printer,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEFAULT_MATERIALS, MATERIAL_CATEGORIES } from '../data/seedData';
import { SportCoverImage } from '../components/SportVisual';
import { QuickImageModal } from '../components/QuickImageModal';
import { SafeRichText } from '../lib/safeContent';
import { safeUrl } from '../lib/firebase';
import { summarizeMaterialWithAi, type AiSummaryResult } from '../lib/aiClient';
import type { MaterialItem } from '../types/pjok';

export function MateriPage() {
  const {
    materials,
    profile,
    isGuruOrAdmin,
    selectedMaterialId,
    setSelectedMaterialId,
    selectedMaterialCategory,
    setSelectedMaterialCategory,
    toggleBookmark,
    toggleCompleteMaterial,
    upsertMaterial,
    openAiDrawer,
    pushToast,
  } = useApp();

  const [searchText, setSearchText] = useState('');
  const [gradeFilter, setGradeFilter] = useState('Semua');
  const [semesterFilter, setSemesterFilter] = useState('Semua');
  const [difficultyFilter, setDifficultyFilter] = useState('Semua');
  const [aiSummary, setAiSummary] = useState<AiSummaryResult | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [editingMaterialImg, setEditingMaterialImg] = useState<MaterialItem | null>(null);

  const selectedMaterial = useMemo(
    () => materials.find((m) => m.id === selectedMaterialId) || null,
    [materials, selectedMaterialId],
  );

  const filteredMaterials = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return materials.filter((m) => {
      if (selectedMaterialCategory !== 'Semua') {
        const matchCat =
          m.category.toLowerCase() === selectedMaterialCategory.toLowerCase() ||
          m.sportTag.toLowerCase().includes(selectedMaterialCategory.toLowerCase()) ||
          m.title.toLowerCase().includes(selectedMaterialCategory.toLowerCase());
        if (!matchCat) return false;
      }
      if (gradeFilter !== 'Semua' && m.grade !== gradeFilter && m.grade !== 'Semua Kelas') return false;
      if (semesterFilter !== 'Semua' && m.semester !== semesterFilter && m.semester !== 'Keduanya') return false;
      if (difficultyFilter !== 'Semua' && m.difficulty !== difficultyFilter) return false;
      if (q) {
        const hay = `${m.title} ${m.summary} ${m.category} ${m.sportTag} ${m.coreContent}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [materials, searchText, selectedMaterialCategory, gradeFilter, semesterFilter, difficultyFilter]);

  if (selectedMaterial) {
    const currentIdx = materials.findIndex((m) => m.id === selectedMaterial.id);
    const prevMat = currentIdx > 0 ? materials[currentIdx - 1] : null;
    const nextMat = currentIdx >= 0 && currentIdx < materials.length - 1 ? materials[currentIdx + 1] : null;
    const isBookmarked = profile?.bookmarkedMaterialIds.includes(selectedMaterial.id) || false;
    const isCompleted = profile?.completedMaterialIds.includes(selectedMaterial.id) || false;
    const videoLink = safeUrl(selectedMaterial.videoUrl);

    const handleDownload = () => {
      const content = [
        selectedMaterial.title,
        `${selectedMaterial.category} | ${selectedMaterial.grade} | ${selectedMaterial.durationMinutes} menit`,
        '',
        'Ringkasan:',
        selectedMaterial.summary,
        '',
        'Tujuan Pembelajaran:',
        ...selectedMaterial.learningObjectives.map((o, i) => `${i + 1}. ${o}`),
        '',
        'Tahapan Pelaksanaan:',
        ...selectedMaterial.executionSteps.map((s, i) => `${i + 1}. ${s}`),
        '',
        'Keselamatan:',
        selectedMaterial.safetyTips,
        '',
        'Manfaat:',
        selectedMaterial.benefits,
      ].join('\n');
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${selectedMaterial.id}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      pushToast('success', 'Ringkasan materi berhasil diunduh.');
    };

    const handleShare = async () => {
      const shareText = `${selectedMaterial.title} — PJOK Digital`;
      try {
        await navigator.clipboard.writeText(`${shareText} (${window.location.href})`);
        pushToast('success', 'Tautan materi disalin ke clipboard.');
      } catch {
        pushToast('info', shareText);
      }
    };

    const handleAiSummarize = async () => {
      setSummaryLoading(true);
      try {
        const res = await summarizeMaterialWithAi(
          selectedMaterial.title,
          `${selectedMaterial.summary}\n${selectedMaterial.coreContent}\n${selectedMaterial.techniqueExplanation}`,
        );
        setAiSummary(res);
      } catch {
        // Fallback clearly labeled local summary if Gemini key is not active
        setAiSummary({
          summary: `[Ringkasan Otomatis Lokal] ${selectedMaterial.summary}`,
          keyPoints: selectedMaterial.learningObjectives.slice(0, 3),
          practiceTip: selectedMaterial.executionSteps[0] || 'Mulai dengan pemanasan 5 menit sebelum berlatih.',
          reflectionQuestion: selectedMaterial.reflection,
        });
        pushToast('info', 'Koneksi AI langsung belum aktif; menampilkan ringkasan lokal dari materi.');
      } finally {
        setSummaryLoading(false);
      }
    };

    return (
      <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#647A96] mb-6 flex-wrap">
          <button
            onClick={() => {
              setSelectedMaterialId(null);
              setAiSummary(null);
            }}
            className="inline-flex items-center gap-1 hover:text-[#1769FF] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Materi PJOK
          </button>
          <ChevronRight className="w-3.5 h-3.5" />
          <span>{selectedMaterial.category}</span>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#142B4A] font-medium truncate max-w-[260px]">{selectedMaterial.title}</span>
        </div>

        {/* Hero Card */}
        <div className="bg-white rounded-[26px] border border-[#E2EAF5] overflow-hidden mb-8">
          <div className="aspect-[16/8] sm:aspect-[16/6.5] w-full relative">
            <SportCoverImage
              src={selectedMaterial.thumbnailUrl}
              alt={selectedMaterial.title}
              sportTag={selectedMaterial.sportTag}
              className="w-full h-full"
            />
            {isGuruOrAdmin && (
              <button
                type="button"
                onClick={() => setEditingMaterialImg(selectedMaterial)}
                className="no-print absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-xs font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                title="Ganti gambar materi ini"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#FFC83D]" />
                Ganti Gambar
              </button>
            )}
          </div>
          <div className="p-6 sm:p-8">
            <div className="text-xs text-[#647A96] mb-2">
              {selectedMaterial.category} · {selectedMaterial.grade} · Semester {selectedMaterial.semester} ·{' '}
              {selectedMaterial.curriculum} · {selectedMaterial.difficulty} · {selectedMaterial.durationMinutes} menit
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#142B4A] leading-tight text-balance mb-3">
              {selectedMaterial.title}
            </h1>
            <p className="text-[15.5px] text-[#4F6583] leading-relaxed mb-6">{selectedMaterial.summary}</p>

            {/* Action bar */}
            <div className="flex flex-wrap items-center gap-2.5 pt-5 border-t border-[#EDF2F8] no-print">
              <button
                onClick={() => toggleCompleteMaterial(selectedMaterial.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  isCompleted
                    ? 'bg-[#38B66B] text-white'
                    : 'bg-[#1769FF] text-white hover:bg-[#0E50CC]'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {isCompleted ? 'Sudah Dipelajari' : 'Tandai Selesai'}
              </button>
              <button
                onClick={() => toggleBookmark(selectedMaterial.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  isBookmarked
                    ? 'border-[#FFC83D] bg-[#FFC83D]/15 text-[#142B4A]'
                    : 'border-[#DCE6F4] text-[#4F6583] hover:text-[#142B4A]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                {isBookmarked ? 'Tersimpan' : 'Bookmark'}
              </button>
              <button
                onClick={() =>
                  openAiDrawer({
                    mode: 'material',
                    contextTitle: selectedMaterial.title,
                    context: `${selectedMaterial.summary}\n${selectedMaterial.coreContent}\n${selectedMaterial.techniqueExplanation}`,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E9F4FF] text-[#1769FF] text-xs font-semibold hover:bg-[#D6EBFF] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Tanya AI Tentang Materi
              </button>
              <button
                onClick={handleAiSummarize}
                disabled={summaryLoading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-xs font-semibold text-[#142B4A] hover:bg-[#F5F8FC] transition-colors cursor-pointer"
              >
                {summaryLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[#FF8A26]" />}
                Rangkum AI
              </button>
              {selectedMaterial.allowDownload && (
                <button
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-xs font-medium text-[#4F6583] hover:text-[#142B4A] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh
                </button>
              )}
              <button
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-xs font-medium text-[#4F6583] hover:text-[#142B4A] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak
              </button>
              <button
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-xs font-medium text-[#4F6583] hover:text-[#142B4A] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                Bagikan
              </button>
            </div>
          </div>
        </div>

        {/* AI Summary Card if generated */}
        {aiSummary && (
          <div className="bg-[#E9F4FF]/80 rounded-[22px] border border-[#1769FF]/20 p-6 mb-8 animate-fade-up">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="font-display font-bold text-base text-[#142B4A] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#1769FF]" />
                Rangkuman Cepat Belajar
              </div>
              <button onClick={() => setAiSummary(null)} className="text-xs text-[#647A96] hover:text-[#142B4A] cursor-pointer">
                Tutup
              </button>
            </div>
            <p className="text-sm text-[#142B4A] leading-relaxed mb-3">{aiSummary.summary}</p>
            <ul className="list-disc pl-5 text-sm text-[#2B4263] space-y-1 mb-3">
              {aiSummary.keyPoints.map((pt, i) => (
                <li key={i}>{pt}</li>
              ))}
            </ul>
            <p className="text-xs text-[#4F6583]">
              <strong>Tips latihan:</strong> {aiSummary.practiceTip}
            </p>
            <p className="text-xs text-[#4F6583] mt-1">
              <strong>Refleksi:</strong> {aiSummary.reflectionQuestion}
            </p>
          </div>
        )}

        {/* Structured Lesson Sections */}
        <div className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <section className="bg-white rounded-[22px] border border-[#E2EAF5] p-6">
              <h2 className="font-display font-bold text-lg text-[#142B4A] mb-3">Tujuan Pembelajaran</h2>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#2B4263] leading-relaxed">
                {selectedMaterial.learningObjectives.map((obj, i) => (
                  <li key={i}>{obj}</li>
                ))}
              </ul>
            </section>
            <section className="bg-white rounded-[22px] border border-[#E2EAF5] p-6">
              <h2 className="font-display font-bold text-lg text-[#142B4A] mb-3">Capaian Pembelajaran</h2>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#2B4263] leading-relaxed">
                {selectedMaterial.competencies.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </section>
          </div>

          <section className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 sm:p-8">
            <h2 className="font-display font-bold text-xl text-[#142B4A] mb-3">Materi Inti</h2>
            <SafeRichText content={selectedMaterial.coreContent} />
            {selectedMaterial.basicConcepts && (
              <div className="mt-6 pt-5 border-t border-[#EDF2F8]">
                <h3 className="font-display font-bold text-lg text-[#142B4A] mb-2">Konsep Dasar</h3>
                <p className="text-[15px] text-[#2B4263] leading-relaxed">{selectedMaterial.basicConcepts}</p>
              </div>
            )}
            {selectedMaterial.techniqueExplanation && (
              <div className="mt-6 pt-5 border-t border-[#EDF2F8]">
                <h3 className="font-display font-bold text-lg text-[#142B4A] mb-2">Penjelasan Teknik</h3>
                <SafeRichText content={selectedMaterial.techniqueExplanation} />
              </div>
            )}
          </section>

          <div className="grid md:grid-cols-2 gap-6">
            <section className="bg-white rounded-[22px] border border-[#E2EAF5] p-6">
              <h2 className="font-display font-bold text-lg text-[#142B4A] mb-3">Tahapan Pelaksanaan</h2>
              <ol className="space-y-2.5 text-sm text-[#2B4263]">
                {selectedMaterial.executionSteps.map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="w-6 h-6 rounded-lg bg-[#1769FF]/10 text-[#1769FF] font-display font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </section>
            <section className="bg-white rounded-[22px] border border-[#E2EAF5] p-6">
              <h2 className="font-display font-bold text-lg text-[#142B4A] mb-3">Kesalahan Umum</h2>
              <ul className="list-disc pl-5 space-y-2 text-sm text-[#2B4263] leading-relaxed">
                {selectedMaterial.commonMistakes.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </section>
          </div>

          <section className="grid md:grid-cols-2 gap-6">
            <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6">
              <h2 className="font-display font-bold text-lg text-[#142B4A] mb-2.5">Peraturan Permainan</h2>
              <p className="text-sm text-[#2B4263] leading-relaxed">{selectedMaterial.gameRules}</p>
            </div>
            <div className="bg-[#38B66B]/8 rounded-[22px] border border-[#38B66B]/25 p-6">
              <h2 className="font-display font-bold text-lg text-[#142B4A] flex items-center gap-2 mb-2.5">
                <ShieldCheck className="w-5 h-5 text-[#38B66B]" />
                Keselamatan & Pencegahan Cedera
              </h2>
              <p className="text-sm text-[#2B4263] leading-relaxed">{selectedMaterial.safetyTips}</p>
            </div>
          </section>

          {videoLink && (
            <section className="bg-white rounded-[22px] border border-[#E2EAF5] p-6">
              <h2 className="font-display font-bold text-lg text-[#142B4A] mb-2">Video Pembelajaran</h2>
              <a
                href={videoLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#1769FF] hover:underline"
              >
                Buka Video Referensi
                <ArrowRight className="w-4 h-4" />
              </a>
            </section>
          )}

          <section className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 sm:p-8 space-y-5">
            <div>
              <h2 className="font-display font-bold text-lg text-[#142B4A] mb-2">Manfaat Aktivitas</h2>
              <p className="text-sm text-[#2B4263] leading-relaxed">{selectedMaterial.benefits}</p>
            </div>
            <div className="pt-4 border-t border-[#EDF2F8]">
              <h2 className="font-display font-bold text-lg text-[#142B4A] mb-2">Refleksi Pembelajaran</h2>
              <p className="text-sm italic text-[#142B4A] bg-[#E9F4FF]/60 p-4 rounded-xl leading-relaxed">
                {selectedMaterial.reflection}
              </p>
            </div>
            <div className="pt-4 border-t border-[#EDF2F8]">
              <h2 className="font-display font-bold text-sm text-[#647A96] mb-2">Referensi</h2>
              <ul className="list-disc pl-5 text-xs text-[#647A96] space-y-1">
                {selectedMaterial.references.map((ref, i) => (
                  <li key={i}>{ref}</li>
                ))}
              </ul>
            </div>
          </section>

          {/* Prev / Next navigation */}
          <div className="grid sm:grid-cols-2 gap-4 pt-2 no-print">
            {prevMat ? (
              <button
                onClick={() => {
                  setSelectedMaterialId(prevMat.id);
                  setAiSummary(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="p-4 rounded-2xl bg-white border border-[#E2EAF5] hover:border-[#1769FF] text-left transition-colors cursor-pointer"
              >
                <div className="text-xs text-[#647A96] flex items-center gap-1 mb-1">
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Materi Sebelumnya
                </div>
                <div className="font-display font-bold text-sm text-[#142B4A] line-clamp-1">{prevMat.title}</div>
              </button>
            ) : (
              <div />
            )}
            {nextMat && (
              <button
                onClick={() => {
                  setSelectedMaterialId(nextMat.id);
                  setAiSummary(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="p-4 rounded-2xl bg-white border border-[#E2EAF5] hover:border-[#1769FF] text-right transition-colors cursor-pointer"
              >
                <div className="text-xs text-[#647A96] flex items-center justify-end gap-1 mb-1">
                  Materi Berikutnya
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
                <div className="font-display font-bold text-sm text-[#142B4A] line-clamp-1">{nextMat.title}</div>
              </button>
            )}
          </div>
        </div>
        <QuickImageModal
          open={Boolean(editingMaterialImg)}
          title={editingMaterialImg?.title || ''}
          subtitle={editingMaterialImg ? `Materi · ${editingMaterialImg.category}` : undefined}
          initialUrl={editingMaterialImg?.thumbnailUrl || ''}
          defaultUrl={
            editingMaterialImg
              ? DEFAULT_MATERIALS.find((d) => d.id === editingMaterialImg.id)?.thumbnailUrl
              : undefined
          }
          sportTag={editingMaterialImg?.sportTag}
          onClose={() => setEditingMaterialImg(null)}
          onSave={async (url) => {
            if (editingMaterialImg) {
              await upsertMaterial({ ...editingMaterialImg, thumbnailUrl: url });
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-up space-y-8">
      {/* Header */}
      <div className="bg-white rounded-[26px] border border-[#E2EAF5] p-7 sm:p-9">
        <div className="text-xs font-semibold text-[#1769FF] mb-2 tracking-wide">Pusat Pembelajaran PJOK SMP</div>
        <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#142B4A] tracking-tight text-balance mb-3">
          Explore Your Knowledge
        </h1>
        <p className="text-sm sm:text-base text-[#4F6583] max-w-2xl mb-6 leading-relaxed">
          Pelajari teknik dasar olahraga, peraturan permainan, keselamatan berlatih, serta pola hidup sehat dengan struktur lengkap dan ramah siswa SMP.
        </p>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4.5 h-4.5 text-[#8499B5] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Cari judul atau isi materi…"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#DCE6F4] text-sm text-[#142B4A] placeholder:text-[#8499B5] focus:outline-none focus:border-[#1769FF]"
            />
          </div>
          <select
            value={gradeFilter}
            onChange={(e) => setGradeFilter(e.target.value)}
            className="md:col-span-2.5 px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm text-[#142B4A] bg-white focus:outline-none focus:border-[#1769FF]"
          >
            <option value="Semua">Semua Kelas</option>
            <option value="Kelas VII">Kelas VII</option>
            <option value="Kelas VIII">Kelas VIII</option>
            <option value="Kelas IX">Kelas IX</option>
          </select>
          <select
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="md:col-span-2 px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm text-[#142B4A] bg-white focus:outline-none focus:border-[#1769FF]"
          >
            <option value="Semua">Semua Semester</option>
            <option value="Ganjil">Ganjil</option>
            <option value="Genap">Genap</option>
          </select>
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="md:col-span-2.5 px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm text-[#142B4A] bg-white focus:outline-none focus:border-[#1769FF]"
          >
            <option value="Semua">Semua Tingkat</option>
            <option value="Pemula">Pemula</option>
            <option value="Menengah">Menengah</option>
            <option value="Lanjutan">Lanjutan</option>
          </select>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 mt-4 overflow-x-auto no-scrollbar pb-1">
          {['Semua', ...MATERIAL_CATEGORIES].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedMaterialCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedMaterialCategory === cat
                  ? 'bg-[#1769FF] text-white'
                  : 'bg-[#F5F8FC] text-[#4F6583] hover:text-[#142B4A] hover:bg-[#E9F4FF]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {filteredMaterials.length === 0 ? (
        <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-12 text-center">
          <p className="font-display font-bold text-lg text-[#142B4A] mb-2">Materi tidak ditemukan</p>
          <p className="text-sm text-[#647A96] mb-5">Coba ubah kata kunci atau reset filter yang sedang aktif.</p>
          <button
            onClick={() => {
              setSearchText('');
              setSelectedMaterialCategory('Semua');
              setGradeFilter('Semua');
              setSemesterFilter('Semua');
              setDifficultyFilter('Semua');
            }}
            className="px-4 py-2 rounded-xl bg-[#1769FF] text-white text-sm font-semibold cursor-pointer"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMaterials.map((mat) => {
            const done = profile?.completedMaterialIds.includes(mat.id);
            const saved = profile?.bookmarkedMaterialIds.includes(mat.id);
            return (
              <article
                key={mat.id}
                onClick={() => {
                  setSelectedMaterialId(mat.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="bg-white rounded-[22px] border border-[#E2EAF5] overflow-hidden hover:border-[#1769FF]/45 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col group"
              >
                <div className="aspect-[16/10] w-full overflow-hidden relative">
                  <SportCoverImage
                    src={mat.thumbnailUrl}
                    alt={mat.title}
                    sportTag={mat.sportTag}
                    className="w-full h-full"
                    imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  {isGuruOrAdmin && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingMaterialImg(mat);
                      }}
                      className="absolute top-3 right-3 z-10 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-[11px] font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                      title="Ganti gambar materi"
                    >
                      <ImageIcon className="w-3 h-3 text-[#FFC83D]" />
                      Ganti Gambar
                    </button>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="text-xs text-[#647A96] mb-2 flex items-center justify-between gap-2">
                    <span className="truncate">
                      {mat.category} · {mat.grade}
                    </span>
                    {done && (
                      <span className="text-[#38B66B] font-semibold inline-flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Selesai
                      </span>
                    )}
                  </div>
                  <h2 className="font-display font-bold text-[17px] text-[#142B4A] leading-snug mb-2 group-hover:text-[#1769FF] transition-colors">
                    {mat.title}
                  </h2>
                  <p className="text-sm text-[#4F6583] line-clamp-2 leading-relaxed mb-4 flex-1">
                    {mat.summary}
                  </p>
                  <div className="flex items-center justify-between pt-3 border-t border-[#EDF2F8] text-xs">
                    <span className="text-[#647A96] inline-flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      {mat.durationMinutes} mnt · {mat.difficulty}
                    </span>
                    <div className="flex items-center gap-2">
                      {saved && <Bookmark className="w-3.5 h-3.5 text-[#FFC83D] fill-[#FFC83D]" />}
                      <span className="font-semibold text-[#1769FF] inline-flex items-center gap-1">
                        Lihat Materi
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <QuickImageModal
        open={Boolean(editingMaterialImg)}
        title={editingMaterialImg?.title || ''}
        subtitle={editingMaterialImg ? `Materi · ${editingMaterialImg.category}` : undefined}
        initialUrl={editingMaterialImg?.thumbnailUrl || ''}
        defaultUrl={
          editingMaterialImg
            ? DEFAULT_MATERIALS.find((d) => d.id === editingMaterialImg.id)?.thumbnailUrl
            : undefined
        }
        sportTag={editingMaterialImg?.sportTag}
        onClose={() => setEditingMaterialImg(null)}
        onSave={async (url) => {
          if (editingMaterialImg) {
            await upsertMaterial({ ...editingMaterialImg, thumbnailUrl: url });
          }
        }}
      />
    </div>
  );
}
