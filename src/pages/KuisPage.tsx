import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  Sparkles,
  Timer,
  Trophy,
  XCircle,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { useApp } from '../context/AppContext';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { BADGE_DEFINITIONS } from '../data/seedData';
import { generateQuizWithAi, normalizeGeneratedQuestions } from '../lib/aiClient';
import type { QuizItem } from '../types/pjok';

const QUIZ_CATEGORIES = [
  'Semua',
  'Sepak Bola',
  'Bola Voli',
  'Bola Basket',
  'Bulu Tangkis',
  'Atletik',
  'Senam',
  'Bela Diri',
  'Kebugaran Jasmani',
  'Kesehatan',
  'Sport Science',
];

export function KuisPage() {
  const {
    quizzes,
    profile,
    leaderboard,
    siteSettings,
    isGuruOrAdmin,
    selectedQuizId,
    setSelectedQuizId,
    recordQuizAttempt,
    upsertQuiz,
    setActiveNav,
    setSelectedMaterialId,
    pushToast,
  } = useApp();

  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [activeQuiz, setActiveQuiz] = useState<QuizItem | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [result, setResult] = useState<{
    quiz: QuizItem;
    score: number;
    correctCount: number;
    wrongCount: number;
    durationSeconds: number;
    newBadgeLabels: string[];
  } | null>(null);

  // Teacher AI Quiz Generator state
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiGrade, setAiGrade] = useState('Kelas VIII');
  const [aiCount, setAiCount] = useState(5);
  const [aiDifficulty, setAiDifficulty] = useState('Sedang');
  const [aiObjective, setAiObjective] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiDraftQuiz, setAiDraftQuiz] = useState<{
    title: string;
    description: string;
    questions: QuizItem['questions'];
  } | null>(null);

  useEffect(() => {
    if (selectedQuizId) {
      const found = quizzes.find((q) => q.id === selectedQuizId);
      if (found) startQuiz(found);
      setSelectedQuizId(null);
    }
  }, [selectedQuizId, quizzes, setSelectedQuizId]);

  useEffect(() => {
    if (!activeQuiz || result) return;
    const interval = setInterval(() => {
      setElapsedSeconds((e) => e + 1);
      if (activeQuiz.enableTimer) {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            finalizeQuiz(activeQuiz, answers, elapsedSeconds + 1);
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeQuiz, result, answers]);

  const startQuiz = (quiz: QuizItem) => {
    setActiveQuiz(quiz);
    setCurrentIndex(0);
    setAnswers({});
    setElapsedSeconds(0);
    setSecondsLeft((quiz.timeLimitMinutes || 5) * 60);
    setConfirmFinish(false);
    setResult(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const finalizeQuiz = async (quiz: QuizItem, currentAnswers: Record<string, string>, duration: number) => {
    let correct = 0;
    quiz.questions.forEach((q) => {
      const userAns = (currentAnswers[q.id] || '').trim().toLowerCase();
      const target = q.correctAnswer.trim().toLowerCase();
      if (userAns && userAns === target) correct += 1;
    });
    const score = Math.round((correct / Math.max(1, quiz.questions.length)) * 100);
    const wrong = quiz.questions.length - correct;
    setConfirmFinish(false);

    if (score >= 80) {
      try {
        confetti({ particleCount: 75, spread: 68, origin: { y: 0.6 } });
      } catch {
        // ignore if canvas blocked
      }
    }

    const newBadgeLabels = await recordQuizAttempt({
      quiz,
      correctCount: correct,
      score,
      durationSeconds: duration,
    });

    setResult({
      quiz,
      score,
      correctCount: correct,
      wrongCount: wrong,
      durationSeconds: duration,
      newBadgeLabels,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredQuizzes = useMemo(
    () =>
      quizzes.filter((q) =>
        categoryFilter === 'Semua'
          ? true
          : q.category.toLowerCase() === categoryFilter.toLowerCase(),
      ),
    [quizzes, categoryFilter],
  );

  const handleGenerateAiQuiz = async () => {
    if (!aiTopic.trim()) return;
    setAiLoading(true);
    try {
      const draft = await generateQuizWithAi({
        topic: aiTopic,
        grade: aiGrade,
        count: aiCount,
        difficulty: aiDifficulty,
        objective: aiObjective,
        questionTypes: ['multiple_choice', 'true_false', 'case_based'],
      });
      setAiDraftQuiz({
        title: draft.title || `Kuis ${aiTopic}`,
        description: draft.description || `Latihan interaktif ${aiTopic} untuk ${aiGrade}.`,
        questions: normalizeGeneratedQuestions(draft.questions),
      });
      pushToast('success', 'Draf kuis berhasil dibuat AI! Silakan tinjau sebelum menyimpan.');
    } catch (err) {
      pushToast(
        'error',
        err instanceof Error ? err.message : 'Layanan AI belum tersedia. Periksa konfigurasi Gemini API.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveAiDraft = async () => {
    if (!aiDraftQuiz) return;
    await upsertQuiz({
      title: aiDraftQuiz.title,
      description: aiDraftQuiz.description,
      category: aiTopic.split(' ')[0] || 'Kebugaran Jasmani',
      grade: aiGrade as QuizItem['grade'],
      difficulty: aiDifficulty as QuizItem['difficulty'],
      timeLimitMinutes: Math.max(4, aiDraftQuiz.questions.length * 1),
      enableTimer: true,
      instructions: 'Draf kuis dihasilkan AI dan telah ditinjau oleh guru PJOK.',
      questions: aiDraftQuiz.questions,
      status: 'published',
    });
    setAiDraftQuiz(null);
    setAiModalOpen(false);
    setAiTopic('');
  };

  // --- RESULT SCREEN ---
  if (result) {
    const chartData = [
      { name: 'Benar', value: result.correctCount, color: '#38B66B' },
      { name: 'Salah / Kosong', value: result.wrongCount, color: '#FF647C' },
    ];
    return (
      <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up space-y-6">
        <div className="bg-white rounded-[26px] border border-[#E2EAF5] p-7 sm:p-10 text-center sm:text-left grid sm:grid-cols-12 gap-8 items-center">
          <div className="sm:col-span-5 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={chartData} dataKey="value" innerRadius={54} outerRadius={80} paddingAngle={3}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="sm:col-span-7 space-y-3">
            <div className="text-xs font-semibold text-[#1769FF] uppercase tracking-wider">Hasil Kuis</div>
            <h1 className="font-display font-extrabold text-3xl text-[#142B4A]">{result.quiz.title}</h1>
            <div className="flex flex-wrap items-baseline gap-4 justify-center sm:justify-start">
              <span className="font-display font-extrabold text-5xl text-[#1769FF] tabular-nums">
                {result.score}
              </span>
              <span className="text-sm text-[#647A96] tabular-nums">
                {result.correctCount} benar · {result.wrongCount} salah · {result.durationSeconds} dtk
              </span>
            </div>
            {result.newBadgeLabels.length > 0 && (
              <div className="flex flex-wrap gap-2 justify-center sm:justify-start pt-1">
                {result.newBadgeLabels.map((lbl) => (
                  <span
                    key={lbl}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FFC83D]/25 text-[#142B4A] text-xs font-semibold animate-badge-pop"
                  >
                    <Award className="w-3.5 h-3.5 text-[#D98A00]" />
                    Badge Baru: {lbl}
                  </span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-3 pt-3 justify-center sm:justify-start">
              <button
                onClick={() => startQuiz(result.quiz)}
                className="px-5 py-2.5 rounded-xl bg-[#1769FF] text-white text-sm font-semibold hover:bg-[#0E50CC] transition-colors cursor-pointer"
              >
                Ulangi Kuis
              </button>
              {result.quiz.recommendedMaterialId && (
                <button
                  onClick={() => {
                    setActiveNav('materi');
                    setSelectedMaterialId(result.quiz.recommendedMaterialId || null);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-[#E9F4FF] text-[#1769FF] text-sm font-semibold hover:bg-[#D6EBFF] transition-colors cursor-pointer"
                >
                  Pelajari Materi Terkait
                </button>
              )}
              <button
                onClick={() => {
                  setActiveQuiz(null);
                  setResult(null);
                }}
                className="px-5 py-2.5 rounded-xl border border-[#DCE6F4] text-[#4F6583] text-sm font-semibold hover:text-[#142B4A] cursor-pointer"
              >
                Kembali ke Daftar Kuis
              </button>
            </div>
          </div>
        </div>

        {/* Review */}
        <div className="space-y-4">
          <h2 className="font-display font-bold text-xl text-[#142B4A]">Pembahasan Jawaban</h2>
          {result.quiz.questions.map((q, idx) => {
            const userAns = (answers[q.id] || '').trim();
            const isCorrect = userAns.toLowerCase() === q.correctAnswer.trim().toLowerCase();
            return (
              <div key={q.id} className="bg-white rounded-[20px] border border-[#E2EAF5] p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-semibold text-[#142B4A]">
                    <span className="text-[#647A96] mr-1.5 tabular-nums">{idx + 1}.</span>
                    {q.prompt}
                  </div>
                  {isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#38B66B] shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      Benar
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#D93850] shrink-0">
                      <XCircle className="w-4 h-4" />
                      Salah
                    </span>
                  )}
                </div>
                <div className="text-xs text-[#4F6583] space-y-1">
                  <div>
                    Jawaban kamu: <strong>{userAns || '(Belum dijawab)'}</strong>
                  </div>
                  <div>
                    Kunci jawaban: <strong className="text-[#38B66B]">{q.correctAnswer}</strong>
                  </div>
                  <p className="text-[#647A96] pt-1 leading-relaxed">{q.explanation}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // --- ACTIVE QUIZ RUNNER ---
  if (activeQuiz) {
    const q = activeQuiz.questions[currentIndex];
    const progress = ((currentIndex + 1) / activeQuiz.questions.length) * 100;
    const minLeft = Math.floor(secondsLeft / 60);
    const secLeft = secondsLeft % 60;

    return (
      <div className="max-w-[880px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up space-y-6">
        <div className="flex items-center justify-between gap-4">
          <button
            onClick={() => setActiveQuiz(null)}
            className="inline-flex items-center gap-1.5 text-sm text-[#647A96] hover:text-[#142B4A] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Keluar
          </button>
          <div className="font-display font-bold text-sm text-[#142B4A] truncate">{activeQuiz.title}</div>
          {activeQuiz.enableTimer && (
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums ${
                secondsLeft < 60 ? 'bg-[#FF647C]/15 text-[#D93850]' : 'bg-[#E9F4FF] text-[#1769FF]'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              {String(minLeft).padStart(2, '0')}:{String(secLeft).padStart(2, '0')}
            </div>
          )}
        </div>

        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-[#647A96] tabular-nums">
            <span>
              Soal {currentIndex + 1} dari {activeQuiz.questions.length}
            </span>
            <span>{Object.keys(answers).length} terjawab</span>
          </div>
          <div className="h-2.5 bg-[#E9F4FF] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1769FF] rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Question Card */}
        <div className="bg-white rounded-[26px] border border-[#E2EAF5] p-6 sm:p-8 space-y-6">
          <div className="text-xs text-[#647A96]">
            {q.type === 'true_false'
              ? 'Benar atau Salah'
              : q.type === 'short_answer'
                ? 'Jawaban Singkat'
                : q.type === 'case_based'
                  ? 'Soal Berbasis Kasus'
                  : q.type === 'image_id'
                    ? 'Identifikasi Teknik'
                    : q.type === 'matching'
                      ? 'Menjodohkan Konsep'
                      : 'Pilihan Ganda'}{' '}
            · {q.difficulty}
          </div>

          <h2 className="font-display font-bold text-xl sm:text-2xl text-[#142B4A] leading-snug">
            {q.prompt}
          </h2>

          {q.visualCue && (
            <div className="bg-[#E9F4FF] rounded-2xl p-4 text-xs font-medium text-[#142B4A]">
              Petunjuk Visual: {q.visualCue}
            </div>
          )}

          {q.type === 'short_answer' ? (
            <input
              type="text"
              value={answers[q.id] || ''}
              onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
              placeholder="Ketik jawaban singkat kamu di sini…"
              className="w-full px-4 py-3.5 rounded-2xl border-2 border-[#DCE6F4] focus:border-[#1769FF] text-base text-[#142B4A] focus:outline-none"
            />
          ) : (
            <div className="space-y-3">
              {q.options.map((opt) => {
                const selected = answers[q.id] === opt;
                return (
                  <button
                    key={opt}
                    onClick={() => setAnswers({ ...answers, [q.id]: opt })}
                    className={`w-full text-left px-5 py-3.5 rounded-2xl border-2 text-sm sm:text-[15px] font-medium transition-all cursor-pointer ${
                      selected
                        ? 'border-[#1769FF] bg-[#E9F4FF] text-[#142B4A]'
                        : 'border-[#E2EAF5] bg-white hover:border-[#1769FF]/45 text-[#2B4263]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#EDF2F8]">
            <button
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              disabled={currentIndex === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#DCE6F4] text-sm font-semibold text-[#4F6583] disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Sebelumnya
            </button>

            {currentIndex < activeQuiz.questions.length - 1 ? (
              <button
                onClick={() => setCurrentIndex((i) => i + 1)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1769FF] text-white text-sm font-semibold hover:bg-[#0E50CC] transition-colors cursor-pointer"
              >
                Berikutnya
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => setConfirmFinish(true)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#FF8A26] text-white text-sm font-semibold hover:bg-[#E87615] transition-colors cursor-pointer"
              >
                Selesai & Nilai
              </button>
            )}
          </div>
        </div>

        {/* Question number navigator */}
        <div className="flex flex-wrap gap-2">
          {activeQuiz.questions.map((item, idx) => {
            const answered = Boolean(answers[item.id]);
            const isCur = idx === currentIndex;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentIndex(idx)}
                className={`w-9 h-9 rounded-xl text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                  isCur
                    ? 'bg-[#1769FF] text-white'
                    : answered
                      ? 'bg-[#38B66B]/20 text-[#1E7E45]'
                      : 'bg-white border border-[#DCE6F4] text-[#647A96]'
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {confirmFinish && (
          <div className="fixed inset-0 z-50 bg-[#142B4A]/45 flex items-center justify-center p-4">
            <div className="max-w-sm w-full bg-white rounded-3xl p-6 space-y-4 shadow-2xl animate-badge-pop">
              <h3 className="font-display font-bold text-lg text-[#142B4A]">Selesaikan Kuis Sekarang?</h3>
              <p className="text-sm text-[#4F6583]">
                Kamu telah menjawab {Object.keys(answers).length} dari {activeQuiz.questions.length} soal.
              </p>
              <div className="flex gap-2.5 justify-end">
                <button
                  onClick={() => setConfirmFinish(false)}
                  className="px-4 py-2 rounded-xl border border-[#DCE6F4] text-sm font-semibold text-[#4F6583] cursor-pointer"
                >
                  Tinjau Lagi
                </button>
                <button
                  onClick={() => finalizeQuiz(activeQuiz, answers, elapsedSeconds)}
                  className="px-4 py-2 rounded-xl bg-[#FF8A26] text-white text-sm font-semibold hover:bg-[#E87615] cursor-pointer"
                >
                  Ya, Akhiri Kuis
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- QUIZ DASHBOARD ---
  return (
    <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-up space-y-8">
      {/* Banner */}
      <div
        className="rounded-[26px] p-7 sm:p-10 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6"
        style={{
          background: 'linear-gradient(125deg, #FF8A26 0%, #FF647C 55%, #1769FF 120%)',
        }}
      >
        <div className="max-w-xl">
          <div className="text-xs font-semibold text-[#FFEBA3] mb-2">Kuis Gamifikasi PJOK</div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight mb-3">
            Challenge Yourself!
          </h1>
          <p className="text-sm sm:text-base text-white/90 leading-relaxed">
            Uji pemahamanmu lewat beragam tipe soal interaktif, kumpulkan poin belajar, dan raih badge pencapaian olahraga!
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          {isGuruOrAdmin && (
            <button
              onClick={() => setAiModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-[#142B4A] text-sm font-bold hover:bg-[#E9F4FF] transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#1769FF]" />
              AI Quiz Generator
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Kuis Tersedia', value: quizzes.length },
          { label: 'Kuis Diselesaikan', value: profile?.quizCount || 0 },
          { label: 'Skor Terbaik', value: profile?.bestScore || 0 },
          { label: 'Poin Belajar', value: profile?.points || 0 },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-[20px] p-5 border border-[#E2EAF5]">
            <div className="font-display font-extrabold text-3xl text-[#142B4A]">
              <AnimatedCounter value={s.value} />
            </div>
            <div className="text-xs text-[#647A96] mt-1">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {QUIZ_CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setCategoryFilter(cat)}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              categoryFilter === cat
                ? 'bg-[#1769FF] text-white'
                : 'bg-white border border-[#E2EAF5] text-[#4F6583] hover:text-[#142B4A]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Quiz List */}
        <div className="lg:col-span-8 grid sm:grid-cols-2 gap-5">
          {filteredQuizzes.map((qz) => (
            <div
              key={qz.id}
              className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 flex flex-col hover:border-[#1769FF]/45 transition-all"
            >
              <div className="text-xs text-[#647A96] mb-2">
                {qz.category} · {qz.grade} · {qz.difficulty}
              </div>
              <h2 className="font-display font-bold text-lg text-[#142B4A] mb-2 leading-snug">{qz.title}</h2>
              <p className="text-sm text-[#4F6583] line-clamp-2 mb-5 flex-1 leading-relaxed">{qz.description}</p>
              <div className="flex items-center justify-between pt-4 border-t border-[#EDF2F8]">
                <span className="text-xs text-[#647A96] inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="w-3.5 h-3.5" />
                  {qz.questions.length} soal{qz.enableTimer ? ` · ${qz.timeLimitMinutes} mnt` : ''}
                </span>
                <button
                  onClick={() => startQuiz(qz)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF8A26] hover:bg-[#E87615] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Mulai
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Gamification Sidebar: Badges & Positive Leaderboard */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6">
            <h3 className="font-display font-bold text-base text-[#142B4A] mb-4 flex items-center gap-2">
              <Award className="w-4.5 h-4.5 text-[#FFC83D]" />
              Achievement Badges
            </h3>
            <div className="space-y-2.5">
              {BADGE_DEFINITIONS.map((b) => {
                const unlocked = profile?.badges.includes(b.id);
                return (
                  <div
                    key={b.id}
                    className={`flex items-center gap-3 p-2.5 rounded-xl ${
                      unlocked ? 'bg-[#FFC83D]/15' : 'bg-[#F5F8FC] opacity-70'
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: unlocked ? b.colorHex : '#9BB2D0' }}
                    >
                      <Trophy className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#142B4A]">{b.label}</div>
                      <div className="text-[11px] text-[#647A96] truncate">{b.description}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {siteSettings.showLeaderboard && (
            <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6">
              <h3 className="font-display font-bold text-base text-[#142B4A] mb-1">Papan Apresiasi Kelas</h3>
              <p className="text-xs text-[#647A96] mb-4">Apresiasi semangat belajar aktif minggu ini.</p>
              <div className="space-y-2.5">
                {leaderboard.slice(0, 6).map((entry, idx) => (
                  <div
                    key={entry.uid}
                    className="flex items-center justify-between gap-3 py-2 border-b border-[#EDF2F8] last:border-0"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 text-xs font-display font-bold text-[#1769FF] tabular-nums">
                        {idx + 1}.
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#142B4A] truncate">{entry.displayName}</div>
                        <div className="text-[11px] text-[#647A96]">{entry.grade || 'SMP'}</div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-[#142B4A] tabular-nums shrink-0">
                      {entry.points} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Teacher AI Quiz Generator Modal */}
      {aiModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#142B4A]/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setAiModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl bg-white rounded-3xl border border-[#DCE6F4] p-6 sm:p-8 max-h-[88vh] overflow-y-auto shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div>
              <h3 className="font-display font-extrabold text-xl text-[#142B4A]">AI Quiz Generator (Guru)</h3>
              <p className="text-xs text-[#647A96] mt-1">
                Buat draf soal otomatis berbasis Gemini AI, tinjau hasilnya, lalu publikasikan ke siswa.
              </p>
            </div>

            {!aiDraftQuiz ? (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Topik Materi</label>
                  <input
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                    placeholder="Contoh: Passing atas bola voli"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div className="grid sm:grid-cols-3 gap-3">
                  <select
                    value={aiGrade}
                    onChange={(e) => setAiGrade(e.target.value)}
                    className="px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white"
                  >
                    <option value="Kelas VII">Kelas VII</option>
                    <option value="Kelas VIII">Kelas VIII</option>
                    <option value="Kelas IX">Kelas IX</option>
                  </select>
                  <select
                    value={aiDifficulty}
                    onChange={(e) => setAiDifficulty(e.target.value)}
                    className="px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white"
                  >
                    <option value="Mudah">Mudah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Menantang">Menantang</option>
                  </select>
                  <input
                    type="number"
                    min={2}
                    max={10}
                    value={aiCount}
                    onChange={(e) => setAiCount(Number(e.target.value))}
                    className="px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Tujuan Pembelajaran</label>
                  <textarea
                    rows={2}
                    value={aiObjective}
                    onChange={(e) => setAiObjective(e.target.value)}
                    placeholder="Opsional: fokuskan pada teknik dasar dan keselamatan…"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setAiModalOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#DCE6F4] text-sm text-[#4F6583] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    onClick={handleGenerateAiQuiz}
                    disabled={aiLoading || !aiTopic.trim()}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-[#1769FF] text-white text-sm font-semibold disabled:opacity-50 cursor-pointer"
                  >
                    {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    Buat Draf Soal
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <input
                  value={aiDraftQuiz.title}
                  onChange={(e) => setAiDraftQuiz({ ...aiDraftQuiz, title: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DCE6F4] font-display font-bold text-[#142B4A]"
                />
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {aiDraftQuiz.questions.map((q, idx) => (
                    <div key={q.id} className="p-3.5 rounded-xl bg-[#F5F8FC] border border-[#E2EAF5] text-xs space-y-1">
                      <div className="font-semibold text-[#142B4A]">
                        {idx + 1}. {q.prompt}
                      </div>
                      <div className="text-[#38B66B] font-medium">Kunci: {q.correctAnswer}</div>
                      <div className="text-[#647A96]">{q.explanation}</div>
                    </div>
                  ))}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setAiDraftQuiz(null)}
                    className="px-4 py-2 rounded-xl border border-[#DCE6F4] text-sm text-[#4F6583] cursor-pointer"
                  >
                    Ulangi
                  </button>
                  <button
                    onClick={handleSaveAiDraft}
                    className="px-5 py-2 rounded-xl bg-[#38B66B] text-white text-sm font-semibold cursor-pointer"
                  >
                    Simpan & Publikasikan
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
