import { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  ChevronRight,
  Clock,
  FlaskConical,
  Image as ImageIcon,
  Newspaper,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { getSportIcon, SportCoverImage } from '../components/SportVisual';
import { QuickImageModal } from '../components/QuickImageModal';
import { BADGE_DEFINITIONS, DEFAULT_MATERIALS, DEFAULT_NEWS, HERO_IMAGE } from '../data/seedData';

export function DashboardPage() {
  const {
    siteSettings,
    categories,
    materials,
    quizzes,
    news,
    extracurriculars,
    sportScience,
    profile,
    user,
    isGuruOrAdmin,
    setActiveNav,
    setSelectedMaterialId,
    setSelectedMaterialCategory,
    setSelectedNewsId,
    setSelectedQuizId,
    saveSiteSettings,
    upsertMaterial,
    upsertNews,
    openAiDrawer,
  } = useApp();

  const [imgEditTarget, setImgEditTarget] = useState<{
    title: string;
    subtitle?: string;
    initialUrl: string;
    defaultUrl?: string;
    sportTag?: string;
    onSave: (url: string) => Promise<void>;
  } | null>(null);

  const carouselRef = useRef<HTMLDivElement>(null);

  const scrollCarousel = (dir: 'left' | 'right') => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({ left: dir === 'left' ? -340 : 340, behavior: 'smooth' });
  };

  const quickCategories = categories.filter((c) => c.type === 'quick_access').slice(0, 10);
  const latestNews = news.slice(0, 4);
  const inspirationArticles = news.filter((n) => n.isInspiration);
  const inspirationLead = inspirationArticles[0] || news[1] || news[0];
  const progressPct =
    materials.length > 0
      ? Math.min(100, Math.round(((profile?.completedMaterialIds.length || 0) / materials.length) * 100))
      : 0;

  return (
    <div className="space-y-14 sm:space-y-16 animate-fade-up">
      {/* A. HERO SECTION — Editorial Athletic Composition */}
      <section className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        <div
          className="relative overflow-hidden rounded-[26px] text-white"
          style={{
            background: `linear-gradient(122deg, #142B4A 0%, ${siteSettings.primaryColor || '#1769FF'} 62%, #1E82FF 100%)`,
          }}
        >
          {/* Dynamic motion curves */}
          <svg
            viewBox="0 0 1200 500"
            className="absolute inset-0 w-full h-full pointer-events-none opacity-20"
            fill="none"
            aria-hidden="true"
          >
            <path d="M-80 420 Q 320 120 760 280 T 1300 80" stroke="#FFC83D" strokeWidth="4" />
            <path d="M-60 470 Q 360 190 800 340 T 1320 160" stroke="#FF8A26" strokeWidth="3" />
            <circle cx="980" cy="80" r="190" stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="8 8" />
          </svg>

          <div className="relative z-10 grid lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-7 sm:p-10 lg:p-14 flex flex-col justify-center">
              <div className="text-xs sm:text-sm font-medium text-[#FFC83D] mb-4 tracking-wide">
                {siteSettings.tagline || 'Bergerak Aktif, Belajar Cerdas, Raih Prestasi.'}
              </div>
              <h1 className="font-display font-extrabold text-[clamp(2rem,4vw,3.4rem)] leading-[1.08] tracking-tight text-balance mb-5">
                {siteSettings.heroHeadline}
              </h1>
              <p className="text-[15.5px] sm:text-base text-[#E2EEFF] leading-relaxed max-w-xl mb-8">
                {siteSettings.heroSubheadline}
              </p>
              <div className="flex flex-wrap items-center gap-3.5">
                <button
                  onClick={() => setActiveNav('materi')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#FF8A26] hover:bg-[#EB7712] text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  {siteSettings.heroCtaPrimary || 'Jelajahi Materi'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setActiveNav('kuis')}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-display font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap border border-white/25"
                >
                  <Trophy className="w-4 h-4 text-[#FFC83D]" />
                  {siteSettings.heroCtaSecondary || 'Mulai Kuis'}
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 min-h-[260px] sm:min-h-[340px] lg:min-h-[440px] relative">
              <SportCoverImage
                src={siteSettings.heroImageUrl || HERO_IMAGE}
                alt="Siswa SMP beraktivitas olahraga di lapangan sekolah"
                sportTag="PJOK SMP"
                className="w-full h-full lg:rounded-l-[42px]"
                imgClassName="w-full h-full object-cover"
              />
              <div
                className="absolute inset-0 lg:rounded-l-[42px] pointer-events-none"
                style={{
                  background: 'linear-gradient(180deg, rgba(20,43,74,0.05) 45%, rgba(20,43,74,0.68) 100%)',
                }}
              />
              {isGuruOrAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    setImgEditTarget({
                      title: 'Banner Hero Beranda',
                      subtitle: 'Gambar utama pada halaman depan PJOK Digital',
                      initialUrl: siteSettings.heroImageUrl || HERO_IMAGE,
                      defaultUrl: HERO_IMAGE,
                      sportTag: 'PJOK SMP',
                      onSave: async (url) => {
                        await saveSiteSettings({ ...siteSettings, heroImageUrl: url });
                      },
                    })
                  }
                  className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-xs font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                  title="Ganti gambar hero beranda"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#FFC83D]" />
                  Ganti Gambar Hero
                </button>
              )}
              <div className="absolute bottom-5 left-5 right-5 sm:left-8 sm:right-8 flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs text-[#FFC83D] font-medium mb-0.5">Ekosistem Belajar PJOK</div>
                  <div className="font-display font-bold text-base sm:text-lg text-white">
                    Play · Learn · Move · Achieve
                  </div>
                </div>
                <button
                  onClick={() => openAiDrawer({ mode: 'learning' })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-[#142B4A] text-xs font-semibold hover:bg-[#E9F4FF] transition-colors shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#1769FF]" />
                  Tanya AI
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* B. LEARNING STATISTICS — Sporty solid athletic KPI blocks */}
      <section className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            {
              label: 'Total Materi',
              sublabel: 'Modul PJOK',
              value: materials.length,
              icon: BookOpen,
              surface: 'linear-gradient(135deg, #1769FF 0%, #0E50CC 100%)',
              accentBar: '#FFC83D',
              shadow: '0 10px 24px -10px rgba(23, 105, 255, 0.5)',
              target: 'materi' as const,
            },
            {
              label: 'Total Kuis',
              sublabel: 'Evaluasi Interaktif',
              value: quizzes.length,
              icon: Trophy,
              surface: 'linear-gradient(135deg, #F07314 0%, #C95206 100%)',
              accentBar: '#FFE082',
              shadow: '0 10px 24px -10px rgba(224, 104, 14, 0.5)',
              target: 'kuis' as const,
            },
            {
              label: 'Berita & Inspirasi',
              sublabel: 'Portal Olahraga',
              value: news.length,
              icon: Newspaper,
              surface: 'linear-gradient(135deg, #E64865 0%, #C02B48 100%)',
              accentBar: '#FFC83D',
              shadow: '0 10px 24px -10px rgba(214, 59, 88, 0.48)',
              target: 'news' as const,
            },
            {
              label: 'Ekstrakurikuler',
              sublabel: 'Klub & Pembinaan',
              value: extracurriculars.length,
              icon: Users,
              surface: 'linear-gradient(135deg, #279B57 0%, #1B7440 100%)',
              accentBar: '#A8F0C4',
              shadow: '0 10px 24px -10px rgba(34, 139, 78, 0.48)',
              target: 'ekskul' as const,
            },
            {
              label: 'Modul Sport Science',
              sublabel: 'Lab Sains Olahraga',
              value: sportScience.length,
              icon: FlaskConical,
              surface: 'linear-gradient(135deg, #1B3A63 0%, #0E2038 100%)',
              accentBar: '#32C7C5',
              shadow: '0 10px 24px -10px rgba(20, 43, 74, 0.52)',
              target: 'science' as const,
            },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <button
                key={stat.label}
                onClick={() => setActiveNav(stat.target)}
                style={{ background: stat.surface, boxShadow: stat.shadow }}
                className="relative overflow-hidden rounded-[20px] p-5 text-left cursor-pointer group hover:-translate-y-1 transition-all duration-150 flex flex-col justify-between min-h-[158px]"
              >
                {/* Subtle diagonal speed-stripe court accent */}
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-4 -top-4 w-28 h-28 opacity-15"
                  viewBox="0 0 120 120"
                  fill="none"
                >
                  <path d="M20 0L120 100M48 0L120 72M0 28L92 120" stroke="white" strokeWidth="10" strokeLinecap="round" />
                  <circle cx="88" cy="34" r="18" stroke="white" strokeWidth="6" />
                </svg>

                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className="w-10 h-10 rounded-xl bg-white/20 border border-white/25 flex items-center justify-center text-white shrink-0">
                    <Icon className="w-5 h-5" />
                  </span>
                  <ChevronRight className="w-4.5 h-4.5 text-white/80 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                </div>

                <div className="relative z-10 mt-5">
                  <div className="font-display font-extrabold text-3xl sm:text-[38px] leading-none text-white tabular-nums tracking-tight">
                    <AnimatedCounter value={stat.value} />
                  </div>
                  <div className="text-sm font-bold text-white mt-2 leading-tight">
                    {stat.label}
                  </div>
                  <div className="text-[11px] font-medium text-white/80 mt-0.5">
                    {stat.sublabel}
                  </div>
                </div>

                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-1.5"
                  style={{ backgroundColor: stat.accentBar }}
                />
              </button>
            );
          })}
        </div>

        {/* Personal student learning progress bar */}
        <div className="mt-5 bg-white rounded-[20px] p-5 sm:p-6 border border-[#D4DFEE] shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-3 mb-2.5">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-6 rounded-sm bg-[#1769FF]" aria-hidden="true" />
                <div className="font-display font-extrabold text-base text-[#142B4A]">
                  {user ? `Progres Belajar ${profile?.displayName?.split(' ')[0]}` : 'Progres Belajar Anda'}
                </div>
              </div>
              <span className="text-sm font-display font-extrabold text-white bg-[#142B4A] px-2.5 py-1 rounded-lg tabular-nums">
                {progressPct}%
              </span>
            </div>
            <div className="h-3 bg-[#E5EEF9] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progressPct}%`,
                  background: 'linear-gradient(90deg, #1769FF 0%, #32C7C5 55%, #279B57 100%)',
                }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#4F6583] mt-3 tabular-nums">
              <span><strong className="text-[#142B4A]">{profile?.completedMaterialIds.length || 0}</strong> / {materials.length} materi selesai</span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-[#142B4A]">{profile?.quizCount || 0}</strong> kuis dikerjakan</span>
              <span aria-hidden="true">·</span>
              <span>Rata-rata skor <strong className="text-[#142B4A]">{profile?.avgScore || 0}</strong></span>
              <span aria-hidden="true">·</span>
              <span><strong className="text-[#1769FF]">{profile?.points || 0}</strong> poin</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            {BADGE_DEFINITIONS.filter((b) => profile?.badges.includes(b.id)).slice(0, 3).map((b) => (
              <div
                key={b.id}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#142B4A] bg-[#FFC83D]/30 border border-[#FFC83D]/50"
                title={b.description}
              >
                <Award className="w-3.5 h-3.5 text-[#B57200]" />
                {b.label}
              </div>
            ))}
            {(!profile || profile.badges.length === 0) && (
              <button
                onClick={() => setActiveNav('kuis')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#142B4A] text-white text-xs font-bold hover:bg-[#1E3D66] transition-colors cursor-pointer"
              >
                Raih Badge Pertama
                <ArrowRight className="w-3.5 h-3.5 text-[#FFC83D]" />
              </button>
            )}
          </div>
        </div>
      </section>

      {/* C. QUICK ACCESS CATEGORIES — Horizontal Scrollable Cards */}
      <section className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-[28px] text-[#142B4A] tracking-tight">
              Akses Cepat Cabang Olahraga
            </h2>
            <p className="text-sm text-[#647A96] mt-1">Pilih topik untuk langsung membaca materi terkait.</p>
          </div>
          <button
            onClick={() => {
              setSelectedMaterialCategory('Semua');
              setActiveNav('materi');
            }}
            className="text-sm font-semibold text-[#1769FF] hover:text-[#0E50CC] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lihat Semua
          </button>
        </div>

        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          {quickCategories.map((cat) => {
            const count = materials.filter(
              (m) => m.sportTag.toLowerCase() === cat.name.toLowerCase() || m.category.toLowerCase().includes(cat.name.toLowerCase()),
            ).length;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedMaterialCategory(cat.name);
                  setActiveNav('materi');
                }}
                className="min-w-[196px] max-w-[216px] shrink-0 bg-white rounded-[20px] p-5 border border-[#E2EAF5] hover:border-[#1769FF]/45 hover:-translate-y-0.5 transition-all text-left cursor-pointer group"
              >
                <span
                  className="w-11 h-11 rounded-2xl flex items-center justify-center text-white mb-4"
                  style={{ backgroundColor: cat.colorHex || '#1769FF' }}
                >
                  {getSportIcon(cat.iconKey, 'w-5 h-5')}
                </span>
                <div className="font-display font-bold text-[15px] text-[#142B4A] group-hover:text-[#1769FF] transition-colors">
                  {cat.name}
                </div>
                <p className="text-xs text-[#647A96] mt-1 line-clamp-2 leading-relaxed">
                  {cat.description}
                </p>
                <div className="text-xs font-medium text-[#4F6583] mt-3 tabular-nums">
                  {count > 0 ? `${count} materi tersedia` : 'Jelajahi topik'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* D. FEATURED LEARNING CAROUSEL */}
      <section className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-[28px] text-[#142B4A] tracking-tight">
              Explore Your Learning
            </h2>
            <p className="text-sm text-[#647A96] mt-1">
              Materi PJOK pilihan lengkap dengan tahapan teknik, aturan, dan panduan keselamatan.
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <button
              onClick={() => scrollCarousel('left')}
              className="w-9 h-9 rounded-xl border border-[#DCE6F4] bg-white hover:border-[#1769FF] flex items-center justify-center text-[#142B4A] transition-colors cursor-pointer"
              aria-label="Geser kiri"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => scrollCarousel('right')}
              className="w-9 h-9 rounded-xl border border-[#DCE6F4] bg-white hover:border-[#1769FF] flex items-center justify-center text-[#142B4A] transition-colors cursor-pointer"
              aria-label="Geser kanan"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="flex gap-5 overflow-x-auto no-scrollbar pb-2 snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {materials.slice(0, 8).map((mat) => (
            <article
              key={mat.id}
              onClick={() => {
                setActiveNav('materi');
                setSelectedMaterialId(mat.id);
              }}
              className="min-w-[290px] sm:min-w-[330px] max-w-[340px] snap-start shrink-0 bg-white rounded-[22px] border border-[#E2EAF5] overflow-hidden hover:border-[#1769FF]/45 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col group"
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
                      const def = DEFAULT_MATERIALS.find((d) => d.id === mat.id);
                      setImgEditTarget({
                        title: mat.title,
                        subtitle: `Materi · ${mat.category}`,
                        initialUrl: mat.thumbnailUrl || '',
                        defaultUrl: def?.thumbnailUrl,
                        sportTag: mat.sportTag,
                        onSave: async (url) => {
                          await upsertMaterial({ ...mat, thumbnailUrl: url });
                        },
                      });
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
                <div className="text-xs text-[#647A96] mb-2">
                  <span>{mat.category}</span>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span>{mat.grade}</span>
                </div>
                <h3 className="font-display font-bold text-[17px] text-[#142B4A] leading-snug mb-2 line-clamp-2 group-hover:text-[#1769FF] transition-colors">
                  {mat.title}
                </h3>
                <p className="text-sm text-[#4F6583] line-clamp-2 leading-relaxed mb-4 flex-1">
                  {mat.summary}
                </p>
                <div className="flex items-center justify-between pt-3 border-t border-[#EDF2F8]">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#647A96] tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    {mat.durationMinutes} menit
                  </span>
                  <span className="text-xs font-semibold text-[#1769FF] inline-flex items-center gap-1">
                    Baca Materi
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* E. SPORT INSPIRATION — Asymmetric Editorial Split */}
      {inspirationLead && (
        <section className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-[26px] border border-[#E2EAF5] overflow-hidden grid lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 min-h-[260px] lg:min-h-[360px] relative">
              <SportCoverImage
                src={inspirationLead.thumbnailUrl}
                alt={inspirationLead.title}
                sportTag="Inspirasi"
                className="w-full h-full"
              />
              {isGuruOrAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    const def = DEFAULT_NEWS.find((d) => d.id === inspirationLead.id);
                    setImgEditTarget({
                      title: inspirationLead.title,
                      subtitle: `Berita · ${inspirationLead.category}`,
                      initialUrl: inspirationLead.thumbnailUrl || '',
                      defaultUrl: def?.thumbnailUrl,
                      sportTag: inspirationLead.category,
                      onSave: async (url) => {
                        await upsertNews({ ...inspirationLead, thumbnailUrl: url });
                      },
                    });
                  }}
                  className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-xs font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                  title="Ganti gambar cerita inspiratif"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#FFC83D]" />
                  Ganti Gambar
                </button>
              )}
            </div>
            <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center bg-[#E9F4FF]/45">
              <div className="text-xs font-semibold text-[#FF8A26] mb-3 tracking-wide">
                Sport Inspiration · Nilai Sportivitas & Disiplin
              </div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#142B4A] leading-tight text-balance mb-4">
                {inspirationLead.title}
              </h2>
              <p className="text-[15px] text-[#4F6583] leading-relaxed mb-6">
                {inspirationLead.summary}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => {
                    setActiveNav('news');
                    setSelectedNewsId(inspirationLead.id);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#142B4A] text-white text-sm font-semibold hover:bg-[#1E3B63] transition-colors cursor-pointer"
                >
                  Baca Cerita Inspiratif
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setActiveNav('science')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[#DCE6F4] text-[#142B4A] text-sm font-semibold hover:border-[#1769FF] transition-colors cursor-pointer"
                >
                  Jelajahi Sport Science Lab
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* F. LATEST NEWS — Clean 4-Card Editorial Row */}
      <section className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display font-extrabold text-2xl sm:text-[28px] text-[#142B4A] tracking-tight">
              Berita & Informasi Olahraga Terbaru
            </h2>
            <p className="text-sm text-[#647A96] mt-1">Kabar kompetisi sekolah, prestasi pelajar, dan tips kebugaran.</p>
          </div>
          <button
            onClick={() => setActiveNav('news')}
            className="text-sm font-semibold text-[#1769FF] hover:text-[#0E50CC] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Semua Berita
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {latestNews.map((article) => (
            <article
              key={article.id}
              onClick={() => {
                setActiveNav('news');
                setSelectedNewsId(article.id);
              }}
              className="bg-white rounded-[20px] border border-[#E2EAF5] overflow-hidden hover:border-[#1769FF]/45 hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col group"
            >
              <div className="aspect-[16/10] w-full overflow-hidden relative">
                <SportCoverImage
                  src={article.thumbnailUrl}
                  alt={article.title}
                  sportTag={article.category}
                  className="w-full h-full"
                  imgClassName="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                {isGuruOrAdmin && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const def = DEFAULT_NEWS.find((d) => d.id === article.id);
                      setImgEditTarget({
                        title: article.title,
                        subtitle: `Berita · ${article.category}`,
                        initialUrl: article.thumbnailUrl || '',
                        defaultUrl: def?.thumbnailUrl,
                        sportTag: article.category,
                        onSave: async (url) => {
                          await upsertNews({ ...article, thumbnailUrl: url });
                        },
                      });
                    }}
                    className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-[10px] font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                    title="Ganti gambar berita"
                  >
                    <ImageIcon className="w-3 h-3 text-[#FFC83D]" />
                    Ganti
                  </button>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col">
                <div className="text-xs text-[#647A96] mb-1.5">
                  {article.category} · {article.readMinutes} mnt baca
                </div>
                <h3 className="font-display font-bold text-[15px] text-[#142B4A] leading-snug line-clamp-2 group-hover:text-[#1769FF] transition-colors flex-1">
                  {article.title}
                </h3>
                <div className="text-xs text-[#647A96] mt-3 pt-2.5 border-t border-[#EDF2F8]">
                  {article.authorName}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <QuickImageModal
        open={Boolean(imgEditTarget)}
        title={imgEditTarget?.title || ''}
        subtitle={imgEditTarget?.subtitle}
        initialUrl={imgEditTarget?.initialUrl || ''}
        defaultUrl={imgEditTarget?.defaultUrl}
        sportTag={imgEditTarget?.sportTag}
        onClose={() => setImgEditTarget(null)}
        onSave={async (url) => {
          if (imgEditTarget) await imgEditTarget.onSave(url);
        }}
      />
    </div>
  );
}
