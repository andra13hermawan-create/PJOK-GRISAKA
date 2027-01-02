import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, FlaskConical, Newspaper, Search, Trophy, Users, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

type SearchScope = 'all' | 'materi' | 'kuis' | 'news' | 'ekskul' | 'science';

export function GlobalSearchModal() {
  const {
    searchOpen,
    setSearchOpen,
    materials,
    quizzes,
    news,
    extracurriculars,
    sportScience,
    setActiveNav,
    setSelectedMaterialId,
    setSelectedNewsId,
    setSelectedQuizId,
    openAiDrawer,
  } = useApp();

  const [queryText, setQueryText] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');

  const results = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    const list: Array<{
      id: string;
      type: Exclude<SearchScope, 'all'>;
      typeLabel: string;
      title: string;
      meta: string;
    }> = [];

    if (scope === 'all' || scope === 'materi') {
      materials
        .filter((m) => !q || `${m.title} ${m.summary} ${m.category} ${m.sportTag}`.toLowerCase().includes(q))
        .slice(0, 6)
        .forEach((m) =>
          list.push({
            id: m.id,
            type: 'materi',
            typeLabel: 'Materi',
            title: m.title,
            meta: `${m.category} · ${m.grade}`,
          }),
        );
    }

    if (scope === 'all' || scope === 'kuis') {
      quizzes
        .filter((qz) => !q || `${qz.title} ${qz.description} ${qz.category}`.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((qz) =>
          list.push({
            id: qz.id,
            type: 'kuis',
            typeLabel: 'Kuis',
            title: qz.title,
            meta: `${qz.category} · ${qz.questions.length} soal`,
          }),
        );
    }

    if (scope === 'all' || scope === 'news') {
      news
        .filter((n) => !q || `${n.title} ${n.summary} ${n.category}`.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((n) =>
          list.push({
            id: n.id,
            type: 'news',
            typeLabel: 'News',
            title: n.title,
            meta: `${n.category} · ${n.readMinutes} mnt baca`,
          }),
        );
    }

    if (scope === 'all' || scope === 'ekskul') {
      extracurriculars
        .filter((e) => !q || `${e.name} ${e.description} ${e.category}`.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((e) =>
          list.push({
            id: e.id,
            type: 'ekskul',
            typeLabel: 'Ekstrakurikuler',
            title: e.name,
            meta: e.schedule,
          }),
        );
    }

    if (scope === 'all' || scope === 'science') {
      sportScience
        .filter((s) => !q || `${s.title} ${s.summary} ${s.category}`.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((s) =>
          list.push({
            id: s.id,
            type: 'science',
            typeLabel: 'Sport Science',
            title: s.title,
            meta: s.summary,
          }),
        );
    }

    return list;
  }, [queryText, scope, materials, quizzes, news, extracurriculars, sportScience]);

  if (!searchOpen) return null;

  const handleSelect = (item: (typeof results)[number]) => {
    setSearchOpen(false);
    setQueryText('');
    if (item.type === 'materi') {
      setActiveNav('materi');
      setSelectedMaterialId(item.id);
    } else if (item.type === 'kuis') {
      setActiveNav('kuis');
      setSelectedQuizId(item.id);
    } else if (item.type === 'news') {
      setActiveNav('news');
      setSelectedNewsId(item.id);
    } else if (item.type === 'ekskul') {
      setActiveNav('ekskul');
    } else {
      setActiveNav('science');
    }
  };

  const getIcon = (type: Exclude<SearchScope, 'all'>) => {
    switch (type) {
      case 'materi':
        return <BookOpen className="w-4 h-4 text-[#1769FF]" />;
      case 'kuis':
        return <Trophy className="w-4 h-4 text-[#FF8A26]" />;
      case 'news':
        return <Newspaper className="w-4 h-4 text-[#FF647C]" />;
      case 'ekskul':
        return <Users className="w-4 h-4 text-[#38B66B]" />;
      default:
        return <FlaskConical className="w-4 h-4 text-[#32C7C5]" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142B4A]/45 backdrop-blur-sm flex items-start justify-center p-4 pt-16 sm:pt-24"
      onClick={() => setSearchOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-3xl border border-[#DCE6F4] shadow-2xl overflow-hidden animate-badge-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#E2EAF5]">
          <Search className="w-5 h-5 text-[#1769FF] shrink-0" />
          <input
            autoFocus
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Cari materi, teknik olahraga, kuis, berita, atau Sport Science…"
            className="flex-1 text-sm sm:text-base text-[#142B4A] placeholder:text-[#8499B5] focus:outline-none"
          />
          <button
            onClick={() => setSearchOpen(false)}
            className="w-8 h-8 rounded-lg hover:bg-[#F5F8FC] flex items-center justify-center text-[#647A96] cursor-pointer"
            aria-label="Tutup pencarian"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 px-5 py-3 overflow-x-auto no-scrollbar border-b border-[#EDF2F8] bg-[#F5F8FC]/60">
          {(
            [
              ['all', 'Semua'],
              ['materi', 'Materi'],
              ['kuis', 'Kuis'],
              ['news', 'News'],
              ['ekskul', 'Ekskul'],
              ['science', 'Sport Science'],
            ] as Array<[SearchScope, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setScope(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                scope === id
                  ? 'bg-[#1769FF] text-white'
                  : 'text-[#4F6583] hover:bg-white hover:text-[#142B4A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="max-h-[360px] overflow-y-auto p-3 space-y-1">
          {results.length === 0 ? (
            <div className="text-center py-10 px-4">
              <p className="text-sm text-[#4F6583] mb-3">
                Tidak ada hasil untuk &ldquo;{queryText}&rdquo;.
              </p>
              <button
                onClick={() => {
                  const asked = queryText;
                  setSearchOpen(false);
                  openAiDrawer({ mode: 'learning', prefill: asked });
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E9F4FF] text-[#1769FF] text-xs font-semibold hover:bg-[#D6EBFF] transition-colors cursor-pointer"
              >
                Tanyakan ke Asisten AI
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            results.map((item) => (
              <button
                key={`${item.type}-${item.id}`}
                onClick={() => handleSelect(item)}
                className="w-full flex items-center gap-3.5 p-3 rounded-2xl hover:bg-[#F5F8FC] text-left transition-colors cursor-pointer group"
              >
                <span className="w-9 h-9 rounded-xl bg-[#E9F4FF]/70 flex items-center justify-center shrink-0">
                  {getIcon(item.type)}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-[#647A96]">{item.typeLabel}</div>
                  <div className="text-sm font-semibold text-[#142B4A] truncate group-hover:text-[#1769FF] transition-colors">
                    {item.title}
                  </div>
                  <div className="text-xs text-[#647A96] truncate">{item.meta}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#9BB2D0] group-hover:text-[#1769FF] shrink-0" />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
