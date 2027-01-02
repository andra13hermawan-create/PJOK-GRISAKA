import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Clock,
  Image as ImageIcon,
  Loader2,
  Share2,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEFAULT_NEWS } from '../data/seedData';
import { SportCoverImage } from '../components/SportVisual';
import { QuickImageModal } from '../components/QuickImageModal';
import { SafeRichText } from '../lib/safeContent';
import { generateNewsWithAi } from '../lib/aiClient';
import type { NewsArticle } from '../types/pjok';

const NEWS_CATEGORIES = [
  'Semua',
  'Berita Olahraga Nasional',
  'Berita Olahraga Internasional',
  'Prestasi Atlet',
  'Berita Pendidikan',
  'Kegiatan Sekolah',
  'Kompetisi Pelajar',
  'Kesehatan dan Kebugaran',
  'Informasi PJOK',
  'Inspirasi dan Motivasi',
];

export function NewsPage() {
  const {
    news,
    isGuruOrAdmin,
    selectedNewsId,
    setSelectedNewsId,
    upsertNews,
    pushToast,
  } = useApp();

  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiCat, setAiCat] = useState('Kegiatan Sekolah');
  const [aiLoading, setAiLoading] = useState(false);
  const [editingNewsImg, setEditingNewsImg] = useState<NewsArticle | null>(null);

  const selectedArticle = useMemo(
    () => news.find((n) => n.id === selectedNewsId) || null,
    [news, selectedNewsId],
  );

  const filteredNews = useMemo(
    () =>
      news.filter((n) =>
        categoryFilter === 'Semua' ? true : n.category.toLowerCase() === categoryFilter.toLowerCase(),
      ),
    [news, categoryFilter],
  );

  const heroArticle = news.find((n) => n.isHero) || news[0];
  const gridArticles = filteredNews.filter((n) => categoryFilter !== 'Semua' || n.id !== heroArticle?.id);

  const handleGenerateDraft = async () => {
    if (!aiTopic.trim()) return;
    setAiLoading(true);
    try {
      const draft = await generateNewsWithAi({ topic: aiTopic, category: aiCat });
      await upsertNews({
        title: draft.title,
        category: aiCat,
        summary: draft.summary,
        content: draft.content,
        readMinutes: draft.readMinutes || 3,
        isHero: false,
        isInspiration: aiCat === 'Inspirasi dan Motivasi',
        referenceSource: 'Draf AI PJOK Digital (Ditinjau Admin)',
        status: 'draft',
      });
      setAiModalOpen(false);
      setAiTopic('');
      pushToast('success', 'Draf berita AI tersimpan sebagai Draft di Admin CMS untuk diverifikasi.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Layanan AI belum tersedia.');
    } finally {
      setAiLoading(false);
    }
  };

  if (selectedArticle) {
    const related = news.filter((n) => n.id !== selectedArticle.id).slice(0, 3);
    const handleShare = async () => {
      try {
        await navigator.clipboard.writeText(`${selectedArticle.title} — PJOK Digital`);
        pushToast('success', 'Judul berita disalin untuk dibagikan.');
      } catch {
        pushToast('info', selectedArticle.title);
      }
    };

    return (
      <div className="max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
        <div className="flex items-center gap-2 text-xs text-[#647A96] mb-6 flex-wrap">
          <button
            onClick={() => setSelectedNewsId(null)}
            className="inline-flex items-center gap-1 hover:text-[#1769FF] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            News
          </button>
          <ChevronRight className="w-3.5 h-3.5" />
          <span>{selectedArticle.category}</span>
        </div>

        <article className="bg-white rounded-[26px] border border-[#E2EAF5] overflow-hidden">
          <div className="aspect-[16/8.5] w-full relative">
            <SportCoverImage
              src={selectedArticle.thumbnailUrl}
              alt={selectedArticle.title}
              sportTag={selectedArticle.category}
              className="w-full h-full"
            />
            {isGuruOrAdmin && (
              <button
                type="button"
                onClick={() => setEditingNewsImg(selectedArticle)}
                className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-xs font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                title="Ganti gambar berita"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#FFC83D]" />
                Ganti Gambar
              </button>
            )}
          </div>
          <div className="p-6 sm:p-10">
            <div className="text-xs text-[#647A96] mb-3">
              {selectedArticle.category} · {selectedArticle.authorName} · {selectedArticle.readMinutes} menit baca
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-[#142B4A] leading-tight text-balance mb-4">
              {selectedArticle.title}
            </h1>
            <p className="text-base text-[#4F6583] leading-relaxed pb-6 mb-6 border-b border-[#EDF2F8]">
              {selectedArticle.summary}
            </p>
            <SafeRichText content={selectedArticle.content} />
            <div className="mt-8 pt-6 border-t border-[#EDF2F8] flex flex-wrap items-center justify-between gap-4">
              <div className="text-xs text-[#647A96]">
                Sumber: {selectedArticle.referenceSource || 'Redaksi PJOK Digital'}
              </div>
              <button
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#DCE6F4] text-xs font-semibold text-[#142B4A] hover:border-[#1769FF] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                Bagikan Berita
              </button>
            </div>
          </div>
        </article>

        {/* Related News */}
        {related.length > 0 && (
          <div className="mt-10">
            <h2 className="font-display font-bold text-xl text-[#142B4A] mb-4">Berita Terkait</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              {related.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    setSelectedNewsId(item.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="bg-white rounded-2xl border border-[#E2EAF5] p-4 text-left hover:border-[#1769FF] transition-colors cursor-pointer"
                >
                  <div className="text-xs text-[#647A96] mb-1">{item.category}</div>
                  <div className="font-display font-bold text-sm text-[#142B4A] line-clamp-2">{item.title}</div>
                </button>
              ))}
            </div>
          </div>
        )}
        <QuickImageModal
          open={Boolean(editingNewsImg)}
          title={editingNewsImg?.title || ''}
          subtitle={editingNewsImg ? `Berita · ${editingNewsImg.category}` : undefined}
          initialUrl={editingNewsImg?.thumbnailUrl || ''}
          defaultUrl={
            editingNewsImg
              ? DEFAULT_NEWS.find((d) => d.id === editingNewsImg.id)?.thumbnailUrl
              : undefined
          }
          sportTag={editingNewsImg?.category}
          onClose={() => setEditingNewsImg(null)}
          onSave={async (url) => {
            if (editingNewsImg) {
              await upsertNews({ ...editingNewsImg, thumbnailUrl: url });
            }
          }}
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-up space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#FF647C] mb-1.5 tracking-wide">Portal Berita Olahraga SMP</div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-[#142B4A] tracking-tight">
            Sports News & Inspiration
          </h1>
        </div>
        {isGuruOrAdmin && (
          <button
            onClick={() => setAiModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#142B4A] text-white text-xs font-semibold hover:bg-[#1E3D66] transition-colors self-start sm:self-auto cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#FFC83D]" />
            AI News Assistant
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {NEWS_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              categoryFilter === cat
                ? 'bg-[#142B4A] text-white'
                : 'bg-white border border-[#E2EAF5] text-[#4F6583] hover:text-[#142B4A]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Hero Lead Story */}
      {categoryFilter === 'Semua' && heroArticle && (
        <article
          onClick={() => setSelectedNewsId(heroArticle.id)}
          className="bg-white rounded-[26px] border border-[#E2EAF5] overflow-hidden grid lg:grid-cols-12 items-stretch cursor-pointer group hover:border-[#1769FF]/45 transition-all"
        >
          <div className="lg:col-span-7 min-h-[260px] sm:min-h-[340px] relative">
            <SportCoverImage
              src={heroArticle.thumbnailUrl}
              alt={heroArticle.title}
              sportTag={heroArticle.category}
              className="w-full h-full"
              imgClassName="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
            {isGuruOrAdmin && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingNewsImg(heroArticle);
                }}
                className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-xs font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                title="Ganti gambar berita utama"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#FFC83D]" />
                Ganti Gambar
              </button>
            )}
          </div>
          <div className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-center">
            <div className="text-xs font-semibold text-[#FF8A26] mb-3">
              Berita Utama · {heroArticle.category}
            </div>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#142B4A] leading-tight text-balance mb-4 group-hover:text-[#1769FF] transition-colors">
              {heroArticle.title}
            </h2>
            <p className="text-sm sm:text-[15px] text-[#4F6583] leading-relaxed mb-6">
              {heroArticle.summary}
            </p>
            <div className="flex items-center justify-between pt-4 border-t border-[#EDF2F8]">
              <span className="text-xs text-[#647A96] inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {heroArticle.readMinutes} menit baca · {heroArticle.authorName}
              </span>
              <span className="text-xs font-semibold text-[#1769FF] inline-flex items-center gap-1">
                Baca Selengkapnya
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        </article>
      )}

      {/* Editorial Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {gridArticles.map((art) => (
          <article
            key={art.id}
            onClick={() => setSelectedNewsId(art.id)}
            className="bg-white rounded-[22px] border border-[#E2EAF5] overflow-hidden hover:border-[#1769FF]/45 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col group"
          >
            <div className="aspect-[16/10] w-full overflow-hidden relative">
              <SportCoverImage
                src={art.thumbnailUrl}
                alt={art.title}
                sportTag={art.category}
                className="w-full h-full"
                imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              {isGuruOrAdmin && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingNewsImg(art);
                  }}
                  className="absolute top-3 right-3 z-10 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-[11px] font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                  title="Ganti gambar berita"
                >
                  <ImageIcon className="w-3 h-3 text-[#FFC83D]" />
                  Ganti Gambar
                </button>
              )}
            </div>
            <div className="p-5 flex-1 flex flex-col">
              <div className="text-xs text-[#647A96] mb-2">
                {art.category} · {art.readMinutes} mnt baca
              </div>
              <h3 className="font-display font-bold text-[17px] text-[#142B4A] leading-snug mb-2 group-hover:text-[#1769FF] transition-colors">
                {art.title}
              </h3>
              <p className="text-sm text-[#4F6583] line-clamp-2 leading-relaxed mb-4 flex-1">
                {art.summary}
              </p>
              <div className="flex items-center justify-between pt-3 border-t border-[#EDF2F8] text-xs text-[#647A96]">
                <span>{art.authorName}</span>
                <span className="font-semibold text-[#1769FF]">Baca</span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* AI News Assistant Modal */}
      {aiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#142B4A]/45 flex items-center justify-center p-4"
          onClick={() => setAiModalOpen(false)}
        >
          <div
            className="max-w-lg w-full bg-white rounded-3xl p-6 sm:p-7 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-display font-extrabold text-xl text-[#142B4A]">AI News Assistant</h3>
            <p className="text-xs text-[#647A96]">
              Susun draf artikel berita otomatis untuk diverifikasi oleh administrator sebelum dipublikasikan.
            </p>
            <input
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder="Contoh: Persiapan tim atletik menghadapi O2SN tingkat kota"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
            />
            <select
              value={aiCat}
              onChange={(e) => setAiCat(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white"
            >
              {NEWS_CATEGORIES.filter((c) => c !== 'Semua').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setAiModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-[#DCE6F4] text-sm text-[#4F6583] cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleGenerateDraft}
                disabled={aiLoading || !aiTopic.trim()}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#1769FF] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Buat Draf Berita
              </button>
            </div>
          </div>
        </div>
      )}
      <QuickImageModal
        open={Boolean(editingNewsImg)}
        title={editingNewsImg?.title || ''}
        subtitle={editingNewsImg ? `Berita · ${editingNewsImg.category}` : undefined}
        initialUrl={editingNewsImg?.thumbnailUrl || ''}
        defaultUrl={
          editingNewsImg
            ? DEFAULT_NEWS.find((d) => d.id === editingNewsImg.id)?.thumbnailUrl
            : undefined
        }
        sportTag={editingNewsImg?.category}
        onClose={() => setEditingNewsImg(null)}
        onSave={async (url) => {
          if (editingNewsImg) {
            await upsertNews({ ...editingNewsImg, thumbnailUrl: url });
          }
        }}
      />
    </div>
  );
}
