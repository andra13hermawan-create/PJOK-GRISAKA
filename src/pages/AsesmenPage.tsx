import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Calendar,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  doesGradeMatch,
  formatDateTimeId,
  formatDuration,
  getAssessmentScheduleStatus,
  gradeAssessment,
  QUESTION_TYPE_LABELS,
} from '../lib/assessmentUtils';
import type {
  AssessmentAnswerValue,
  AssessmentItem,
  AssessmentQuestion,
  AssessmentSubmission,
} from '../types/pjok';

function shuffleArray<T>(list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isQuestionAnswered(q: AssessmentQuestion, val: AssessmentAnswerValue | undefined): boolean {
  if (val === undefined || val === null) return false;
  if (q.type === 'pg') return typeof val === 'string' && val.trim().length > 0;
  if (q.type === 'benar_salah') return typeof val === 'boolean';
  if (q.type === 'pg_kompleks') return Array.isArray(val) && val.length > 0;
  if (q.type === 'menjodohkan') {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
    const pairs = q.pairs || [];
    return pairs.length > 0 && pairs.every((p) => Boolean(val[p.id] && val[p.id].trim().length > 0));
  }
  return false;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AsesmenPage() {
  const {
    assessments,
    studentSession,
    availableStudentGrades,
    usingSeedFallback,
    verifyStudentLogin,
    logoutStudentSession,
    fetchStudentSubmission,
    submitAssessmentResult,
    pushToast,
  } = useApp();

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [selectedGrade, setSelectedGrade] = useState(availableStudentGrades[0] || 'VII-A');
  const [customGrade, setCustomGrade] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Submission status lookup per assessment for logged-in student
  const [submissionMap, setSubmissionMap] = useState<Record<string, AssessmentSubmission | null>>({});

  // Pre-exam modal state (instructions + token)
  const [pendingExam, setPendingExam] = useState<AssessmentItem | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [tokenError, setTokenError] = useState('');

  // Active exam state
  const [activeExam, setActiveExam] = useState<AssessmentItem | null>(null);
  const [examQuestions, setExamQuestions] = useState<AssessmentQuestion[]>([]);
  const [matchingOptionsMap, setMatchingOptionsMap] = useState<Record<string, string[]>>({});
  const [answers, setAnswers] = useState<Record<string, AssessmentAnswerValue>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [startedAtMs, setStartedAtMs] = useState(0);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const hasAutoSubmittedRef = useRef(false);

  // Completed result view
  const [resultView, setResultView] = useState<{
    assessment: AssessmentItem;
    submission: AssessmentSubmission;
  } | null>(null);

  useEffect(() => {
    if (availableStudentGrades.length > 0 && !availableStudentGrades.includes(selectedGrade) && selectedGrade !== '__custom__') {
      setSelectedGrade(availableStudentGrades[0]);
    }
  }, [availableStudentGrades, selectedGrade]);

  const eligibleAssessments = useMemo(() => {
    if (!studentSession) return [];
    return assessments.filter(
      (a) => a.status === 'published' && doesGradeMatch(studentSession.grade, a.targetGrades),
    );
  }, [assessments, studentSession]);

  // Check student's existing submissions for each eligible assessment
  useEffect(() => {
    if (!studentSession || eligibleAssessments.length === 0) return;
    let active = true;
    (async () => {
      const entries = await Promise.all(
        eligibleAssessments.map(async (a) => {
          const found = await fetchStudentSubmission(a.id, studentSession.studentId);
          return [a.id, found] as const;
        }),
      );
      if (!active) return;
      const next: Record<string, AssessmentSubmission | null> = {};
      entries.forEach(([id, sub]) => {
        next[id] = sub;
      });
      setSubmissionMap(next);
    })();
    return () => {
      active = false;
    };
  }, [studentSession, eligibleAssessments, fetchStudentSubmission]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const gradeToUse = selectedGrade === '__custom__' ? customGrade.trim() : selectedGrade;
    if (!identifier.trim() || !gradeToUse) {
      setLoginError('Masukkan NISN atau Nama Lengkap dan pilih Kelas Anda.');
      return;
    }
    setLoginLoading(true);
    try {
      const res = await verifyStudentLogin(identifier, gradeToUse);
      if (!res.ok) {
        setLoginError(res.message || 'Data murid tidak cocok.');
      } else {
        setIdentifier('');
        pushToast('success', `Selamat datang, ${res.session?.fullName}!`);
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const launchExam = (exam: AssessmentItem) => {
    const orderedQuestions = exam.shuffleQuestions ? shuffleArray(exam.questions) : [...exam.questions];
    const mMap: Record<string, string[]> = {};
    orderedQuestions.forEach((q) => {
      if (q.type === 'menjodohkan' && q.pairs) {
        mMap[q.id] = shuffleArray(q.pairs.map((p) => p.right));
      }
    });
    hasAutoSubmittedRef.current = false;
    setExamQuestions(orderedQuestions);
    setMatchingOptionsMap(mMap);
    setAnswers({});
    setCurrentIndex(0);
    setRemainingSeconds(Math.max(60, exam.durationMinutes * 60));
    setStartedAtMs(Date.now());
    setActiveExam(exam);
    setPendingExam(null);
    setTokenInput('');
    setTokenError('');
    setResultView(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmStart = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingExam) return;
    if (pendingExam.requireToken) {
      const expected = (pendingExam.token || '').trim().toUpperCase();
      const entered = tokenInput.trim().toUpperCase();
      if (!entered || entered !== expected) {
        setTokenError('Token asesmen tidak sesuai. Hubungi guru PJOK Anda.');
        return;
      }
    }
    const sched = getAssessmentScheduleStatus(pendingExam);
    if (sched !== 'open') {
      setTokenError(
        sched === 'upcoming'
          ? 'Asesmen belum memasuki jadwal mulai.'
          : 'Jadwal pengerjaan asesmen telah berakhir.',
      );
      return;
    }
    launchExam(pendingExam);
  };

  const finalizeSubmit = useCallback(async () => {
    if (!activeExam || !studentSession || submitting) return;
    setSubmitting(true);
    setConfirmSubmitOpen(false);
    try {
      const graded = gradeAssessment(activeExam, answers);
      const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtMs) / 1000));
      const submitted = await submitAssessmentResult({
        assessmentId: activeExam.id,
        assessmentTitle: activeExam.title,
        materialTopic: activeExam.materialTopic,
        studentId: studentSession.studentId,
        nisn: studentSession.nisn,
        studentName: studentSession.fullName,
        grade: studentSession.grade,
        answersJson: JSON.stringify(answers),
        earnedPoints: graded.earnedPoints,
        maxPoints: graded.maxPoints,
        score: graded.score,
        passed: graded.passed,
        correctQuestionCount: graded.correctQuestionCount,
        totalQuestions: graded.totalQuestions,
        durationSeconds,
        submittedAtIso: new Date().toISOString(),
      });
      setSubmissionMap((prev) => ({ ...prev, [activeExam.id]: submitted }));
      setResultView({ assessment: activeExam, submission: submitted });
      setActiveExam(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      pushToast('error', 'Terjadi kendala saat menyimpan jawaban. Coba kirim ulang.');
    } finally {
      setSubmitting(false);
    }
  }, [activeExam, studentSession, submitting, answers, startedAtMs, submitAssessmentResult, pushToast]);

  // Live exam countdown timer
  useEffect(() => {
    if (!activeExam) return;
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          if (!hasAutoSubmittedRef.current) {
            hasAutoSubmittedRef.current = true;
            void finalizeSubmit();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeExam, finalizeSubmit]);

  /* ============================================================
   * VIEW 1: STUDENT LOGIN SCREEN
   * ============================================================ */
  if (!studentSession) {
    return (
      <div className="max-w-[1120px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 animate-fade-up">
        <div className="grid lg:grid-cols-12 rounded-[28px] overflow-hidden border border-[#DCE6F4] bg-white shadow-sm">
          {/* Sporty solid athletic visual side */}
          <div
            className="lg:col-span-5 p-8 sm:p-10 text-white flex flex-col justify-between relative overflow-hidden"
            style={{ background: 'linear-gradient(150deg, #142B4A 0%, #1769FF 100%)' }}
          >
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -bottom-10 w-56 h-56 opacity-15"
              viewBox="0 0 180 180"
              fill="none"
            >
              <circle cx="90" cy="90" r="70" stroke="white" strokeWidth="14" />
              <path d="M20 90H160M90 20V160" stroke="white" strokeWidth="10" />
            </svg>

            <div className="relative z-10 space-y-5">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FFC83D]">
                <ClipboardCheck className="w-4 h-4" />
                Portal Asesmen Digital
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-4xl leading-tight">
                Masuk Peserta Asesmen PJOK
              </h1>
              <p className="text-sm text-[#D6E4F5] leading-relaxed">
                Gunakan <strong>NISN atau Nama Lengkap</strong> sesuai database sekolah serta pilih <strong>Kelas</strong> Anda untuk melihat dan mengerjakan asesmen terjadwal.
              </p>
            </div>

            <div className="relative z-10 mt-10 pt-6 border-t border-white/15 grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="font-display font-bold text-white text-sm">4 Tipe Soal</div>
                <div className="text-[#C6DAF2] mt-0.5">PG, PG Kompleks, Menjodohkan, Benar/Salah</div>
              </div>
              <div>
                <div className="font-display font-bold text-white text-sm">Token &amp; Timer</div>
                <div className="text-[#C6DAF2] mt-0.5">Terjadwal otomatis sesuai arahan guru</div>
              </div>
            </div>
          </div>

          {/* Login Form Side */}
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            <div className="max-w-md w-full mx-auto space-y-6">
              <div>
                <h2 className="font-display font-extrabold text-2xl text-[#142B4A]">Login Murid</h2>
                <p className="text-sm text-[#4F6583] mt-1">
                  Data login diverifikasi langsung dari Database Murid pada sistem sekolah.
                </p>
              </div>

              {loginError && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FFE9EE] border border-[#FF647C]/40 text-xs font-medium text-[#A6243B]">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-[#142B4A] mb-1.5">
                    NISN atau Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Contoh: 0123456701 atau Alya Rahma"
                    className="w-full px-4 py-3 rounded-xl border border-[#CEDBEE] text-sm text-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#1769FF]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#142B4A] mb-1.5">
                    Kelas
                  </label>
                  <select
                    value={selectedGrade}
                    onChange={(e) => setSelectedGrade(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-[#CEDBEE] text-sm text-[#142B4A] bg-white focus:outline-none focus:ring-2 focus:ring-[#1769FF]"
                  >
                    {availableStudentGrades.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                    <option value="__custom__">Ketik kelas lainnya…</option>
                  </select>
                </div>

                {selectedGrade === '__custom__' && (
                  <div>
                    <label className="block text-xs font-bold text-[#142B4A] mb-1.5">
                      Tulis Nama Kelas
                    </label>
                    <input
                      type="text"
                      required
                      value={customGrade}
                      onChange={(e) => setCustomGrade(e.target.value)}
                      placeholder="Contoh: VII-D"
                      className="w-full px-4 py-3 rounded-xl border border-[#CEDBEE] text-sm text-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#1769FF]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loginLoading}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-xl bg-[#FF8A26] hover:bg-[#E37212] text-white font-display font-bold text-sm transition-colors cursor-pointer disabled:opacity-60"
                >
                  <UserCheck className="w-4.5 h-4.5" />
                  {loginLoading ? 'Memverifikasi Data…' : 'Submit & Masuk Asesmen'}
                </button>
              </form>

              {usingSeedFallback && (
                <div className="p-3.5 rounded-xl bg-[#F5F8FC] border border-[#E2EAF5] text-xs text-[#4F6583] leading-relaxed">
                  <strong className="text-[#142B4A]">Mode Uji Coba:</strong> Anda dapat mencoba masuk dengan NISN{' '}
                  <span className="font-mono font-bold text-[#1769FF]">0123456701</span> (Alya Rahma, kelas{' '}
                  <strong>VII-A</strong>) · Token asesmen pertama:{' '}
                  <span className="font-mono font-bold text-[#142B4A]">PJOK26</span>.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ============================================================
   * VIEW 2: ACTIVE EXAM RUNNER
   * ============================================================ */
  if (activeExam) {
    const q = examQuestions[currentIndex];
    const answeredCount = examQuestions.filter((item) => isQuestionAnswered(item, answers[item.id])).length;
    const isUrgent = remainingSeconds <= 120;

    return (
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20 animate-fade-up">
        {/* Sticky compact exam header */}
        <div className="sticky top-16 z-20 bg-white/95 backdrop-blur-md border border-[#DCE6F4] rounded-2xl p-4 shadow-sm mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#1769FF] truncate">
              {activeExam.materialTopic} · {studentSession.fullName} ({studentSession.grade})
            </div>
            <h1 className="font-display font-extrabold text-base sm:text-lg text-[#142B4A] truncate">
              {activeExam.title}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="text-xs font-semibold text-[#4F6583] tabular-nums hidden sm:block">
              {answeredCount}/{examQuestions.length} terjawab
            </div>
            <div
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-display font-extrabold text-sm tabular-nums ${
                isUrgent ? 'bg-[#E64865] text-white' : 'bg-[#142B4A] text-white'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatTimer(remainingSeconds)}
            </div>
            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-[#279B57] hover:bg-[#1F8147] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
            >
              Kumpulkan
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Active Question Card */}
          <div className="lg:col-span-8 space-y-5">
            {q && (
              <div className="bg-white rounded-[24px] border border-[#DCE6F4] p-6 sm:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#EDF2F8]">
                  <div className="text-xs font-bold text-[#142B4A] tabular-nums">
                    Soal {currentIndex + 1} dari {examQuestions.length}
                    <span className="mx-2 text-[#C4D3E6]">·</span>
                    <span className="text-[#1769FF]">{QUESTION_TYPE_LABELS[q.type]}</span>
                  </div>
                  <div className="text-xs font-bold text-[#4F6583] tabular-nums">
                    Bobot {q.points} poin
                  </div>
                </div>

                <h2 className="font-display font-bold text-lg sm:text-xl text-[#142B4A] leading-relaxed">
                  {q.prompt}
                </h2>

                {/* TYPE 1: PILIHAN GANDA */}
                {q.type === 'pg' && (
                  <div className="space-y-2.5">
                    {(q.options || []).map((opt, idx) => {
                      const selected = answers[q.id] === opt;
                      const letter = String.fromCharCode(65 + idx);
                      return (
                        <button
                          key={`${q.id}-opt-${idx}`}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                          className={`w-full text-left flex items-center gap-3.5 p-4 rounded-xl border-2 transition-all cursor-pointer ${
                            selected
                              ? 'border-[#1769FF] bg-[#E9F4FF] text-[#142B4A]'
                              : 'border-[#E2EAF5] hover:border-[#1769FF]/40 bg-white text-[#142B4A]'
                          }`}
                        >
                          <span
                            className={`w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-xs shrink-0 ${
                              selected ? 'bg-[#1769FF] text-white' : 'bg-[#F0F4FA] text-[#4F6583]'
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="text-sm font-medium leading-snug">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* TYPE 2: PILIHAN GANDA KOMPLEKS */}
                {q.type === 'pg_kompleks' && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-[#4F6583]">
                      Pilih lebih dari satu jawaban yang benar.
                    </p>
                    {(q.options || []).map((opt, idx) => {
                      const currentList = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
                      const checked = currentList.includes(opt);
                      const toggleOpt = () => {
                        const next = checked
                          ? currentList.filter((item) => item !== opt)
                          : [...currentList, opt];
                        setAnswers((prev) => ({ ...prev, [q.id]: next }));
                      };
                      return (
                        <button
                          key={`${q.id}-chk-${idx}`}
                          type="button"
                          onClick={toggleOpt}
                          className={`w-full text-left flex items-center gap-3.5 p-4 rounded-xl border-2 transition-all cursor-pointer ${
                            checked
                              ? 'border-[#1769FF] bg-[#E9F4FF] text-[#142B4A]'
                              : 'border-[#E2EAF5] hover:border-[#1769FF]/40 bg-white text-[#142B4A]'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 ${
                              checked
                                ? 'border-[#1769FF] bg-[#1769FF] text-white'
                                : 'border-[#B8CBE4] bg-white'
                            }`}
                          >
                            {checked && <CheckCircle2 className="w-4 h-4" />}
                          </span>
                          <span className="text-sm font-medium leading-snug">{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* TYPE 3: MENJODOHKAN */}
                {q.type === 'menjodohkan' && (
                  <div className="space-y-3">
                    <p className="text-xs font-medium text-[#4F6583]">
                      Pasangkan setiap pernyataan di sisi kiri dengan pilihan jawaban paling tepat di sisi kanan.
                    </p>
                    {(q.pairs || []).map((pair, idx) => {
                      const currentMap =
                        answers[q.id] && typeof answers[q.id] === 'object' && !Array.isArray(answers[q.id])
                          ? (answers[q.id] as Record<string, string>)
                          : {};
                      const selectedRight = currentMap[pair.id] || '';
                      const choices = matchingOptionsMap[q.id] || (q.pairs || []).map((p) => p.right);

                      return (
                        <div
                          key={pair.id}
                          className="grid sm:grid-cols-12 gap-3 items-center p-4 rounded-xl bg-[#F5F8FC] border border-[#E2EAF5]"
                        >
                          <div className="sm:col-span-5 flex items-start gap-2.5">
                            <span className="w-6 h-6 rounded-md bg-[#142B4A] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                              {idx + 1}
                            </span>
                            <span className="text-sm font-semibold text-[#142B4A] leading-snug">
                              {pair.left}
                            </span>
                          </div>
                          <div className="sm:col-span-7">
                            <select
                              value={selectedRight}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAnswers((prev) => ({
                                  ...prev,
                                  [q.id]: { ...currentMap, [pair.id]: val },
                                }));
                              }}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-[#CEDBEE] bg-white text-sm text-[#142B4A] focus:outline-none focus:ring-2 focus:ring-[#1769FF]"
                            >
                              <option value="">— Pilih pasangan jawaban —</option>
                              {choices.map((c, cIdx) => (
                                <option key={`${pair.id}-c-${cIdx}`} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* TYPE 4: BENAR / SALAH */}
                {q.type === 'benar_salah' && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {[
                      { value: true, label: 'BENAR', desc: 'Pernyataan sesuai fakta / konsep PJOK', activeBg: 'border-[#279B57] bg-[#E9F7EF] text-[#145C32]' },
                      { value: false, label: 'SALAH', desc: 'Pernyataan tidak tepat', activeBg: 'border-[#D93B58] bg-[#FFE9EE] text-[#9E1F36]' },
                    ].map((opt) => {
                      const selected = answers[q.id] === opt.value;
                      return (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.value }))}
                          className={`p-5 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                            selected ? opt.activeBg : 'border-[#E2EAF5] hover:border-[#1769FF]/40 bg-white text-[#142B4A]'
                          }`}
                        >
                          <div className="flex items-center gap-2 font-display font-extrabold text-lg">
                            {opt.value ? <CheckCircle2 className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                            {opt.label}
                          </div>
                          <p className="text-xs opacity-80 mt-1">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Prev / Next Navigation */}
                <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#EDF2F8]">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#DCE6F4] text-sm font-semibold text-[#142B4A] hover:bg-[#F5F8FC] cursor-pointer disabled:opacity-40"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Sebelumnya
                  </button>
                  {currentIndex < examQuestions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIndex((i) => Math.min(examQuestions.length - 1, i + 1))}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1769FF] hover:bg-[#0E50CC] text-white text-sm font-semibold cursor-pointer"
                    >
                      Berikutnya
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmSubmitOpen(true)}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#279B57] hover:bg-[#1F8147] text-white text-sm font-bold cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Selesai &amp; Kumpulkan
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Question Navigator Sidebar */}
          <aside className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-[22px] border border-[#DCE6F4] p-5 space-y-4 sticky top-36">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-sm text-[#142B4A]">Navigasi Soal</h3>
                <span className="text-xs font-semibold text-[#647A96] tabular-nums">
                  {answeredCount}/{examQuestions.length}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {examQuestions.map((item, idx) => {
                  const done = isQuestionAnswered(item, answers[item.id]);
                  const active = idx === currentIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCurrentIndex(idx)}
                      className={`h-10 rounded-xl font-display font-bold text-xs tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#142B4A] text-white ring-2 ring-[#FFC83D]'
                          : done
                            ? 'bg-[#1769FF] text-white'
                            : 'bg-[#F0F4FA] text-[#4F6583] hover:bg-[#E1E9F6]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#647A96] pt-2 border-t border-[#EDF2F8]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1769FF]" /> Sudah dijawab
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#F0F4FA] border border-[#CEDBEE]" /> Belum dijawab
                </span>
              </div>
            </div>
          </aside>
        </div>

        {/* Confirm Submit Modal */}
        {confirmSubmitOpen && (
          <div className="fixed inset-0 z-50 bg-[#142B4A]/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display font-extrabold text-xl text-[#142B4A]">
                  Kumpulkan Asesmen?
                </h3>
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-[#F5F8FC] text-[#647A96] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-sm text-[#4F6583] leading-relaxed">
                Anda telah menjawab <strong className="text-[#142B4A]">{answeredCount}</strong> dari{' '}
                <strong className="text-[#142B4A]">{examQuestions.length}</strong> soal.
                {answeredCount < examQuestions.length && (
                  <span className="block mt-2 text-[#C02B48] font-semibold">
                    Masih ada {examQuestions.length - answeredCount} soal yang belum dijawab.
                  </span>
                )}
              </p>
              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmSubmitOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#DCE6F4] text-sm font-semibold text-[#142B4A] cursor-pointer"
                >
                  Periksa Lagi
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={finalizeSubmit}
                  className="px-5 py-2.5 rounded-xl bg-[#279B57] hover:bg-[#1F8147] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Menyimpan…' : 'Ya, Kumpulkan Sekarang'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ============================================================
   * VIEW 3: RESULT SUMMARY
   * ============================================================ */
  if (resultView) {
    const { assessment, submission } = resultView;
    const parsedAnswers: Record<string, AssessmentAnswerValue> = (() => {
      try {
        return JSON.parse(submission.answersJson || '{}') as Record<string, AssessmentAnswerValue>;
      } catch {
        return {};
      }
    })();
    const graded = gradeAssessment(assessment, parsedAnswers);

    return (
      <div className="max-w-[900px] mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6 animate-fade-up">
        <div
          className="rounded-[26px] p-8 sm:p-10 text-white text-center space-y-4"
          style={{
            background: submission.passed
              ? 'linear-gradient(135deg, #279B57 0%, #142B4A 100%)'
              : 'linear-gradient(135deg, #142B4A 0%, #E64865 100%)',
          }}
        >
          <div className="w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center mx-auto">
            <Award className="w-8 h-8 text-[#FFC83D]" />
          </div>
          <div className="text-xs font-semibold uppercase tracking-wider text-[#FFC83D]">
            Asesmen Selesai Dikumpulkan
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl">{assessment.title}</h1>
          <div className="text-sm text-[#D6E4F5]">
            {submission.studentName} · NISN {submission.nisn} · Kelas {submission.grade}
          </div>

          {assessment.showScoreToStudent ? (
            <div className="pt-4 flex flex-wrap items-center justify-center gap-6 tabular-nums">
              <div>
                <div className="font-display font-extrabold text-5xl text-white leading-none">
                  {submission.score}
                </div>
                <div className="text-xs text-white/80 mt-1">Nilai Akhir</div>
              </div>
              <div className="h-12 w-px bg-white/20 hidden sm:block" />
              <div className="text-left space-y-1 text-xs">
                <div>Status: <strong>{submission.passed ? 'TUNTAS (Lulus KKM)' : 'BELUM TUNTAS (Remedial)'}</strong></div>
                <div>Poin Diperoleh: <strong>{submission.earnedPoints} / {submission.maxPoints}</strong></div>
                <div>Soal Benar Penuh: <strong>{submission.correctQuestionCount} / {submission.totalQuestions}</strong></div>
                <div>Waktu Pengerjaan: <strong>{formatDuration(submission.durationSeconds)}</strong></div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-white/90 pt-2">
              Jawaban Anda telah tercatat dengan aman. Nilai akhir akan diumumkan oleh guru PJOK.
            </p>
          )}

          <div className="pt-5">
            <button
              type="button"
              onClick={() => setResultView(null)}
              className="px-6 py-3 rounded-xl bg-white text-[#142B4A] font-display font-bold text-sm hover:bg-[#E9F4FF] transition-colors cursor-pointer"
            >
              Kembali ke Daftar Asesmen
            </button>
          </div>
        </div>

        {assessment.allowReview && assessment.showScoreToStudent && (
          <div className="bg-white rounded-[22px] border border-[#DCE6F4] p-6 space-y-4">
            <h2 className="font-display font-bold text-lg text-[#142B4A]">Ringkasan &amp; Pembahasan</h2>
            <div className="divide-y divide-[#EDF2F8]">
              {assessment.questions.map((q, idx) => {
                const detail = graded.breakdown.find((b) => b.questionId === q.id);
                return (
                  <div key={q.id} className="py-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="text-sm font-bold text-[#142B4A]">
                        {idx + 1}. {q.prompt}
                      </div>
                      <span
                        className={`text-xs font-bold shrink-0 tabular-nums ${
                          detail?.isFullyCorrect ? 'text-[#228B4E]' : 'text-[#D93B58]'
                        }`}
                      >
                        {detail?.earned ?? 0}/{detail?.max ?? q.points} poin
                      </span>
                    </div>
                    <div className="text-xs text-[#647A96]">{QUESTION_TYPE_LABELS[q.type]}</div>
                    {q.explanation && (
                      <p className="text-xs text-[#4F6583] bg-[#F5F8FC] rounded-xl p-3 mt-1 leading-relaxed">
                        <strong>Pembahasan:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  }

  /* ============================================================
   * VIEW 4: AVAILABLE ASSESSMENTS LIST (AFTER STUDENT LOGIN)
   * ============================================================ */
  return (
    <div className="max-w-[1220px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8 animate-fade-up">
      {/* Logged-in student header bar */}
      <div
        className="rounded-[26px] p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-5"
        style={{ background: 'linear-gradient(135deg, #142B4A 0%, #1769FF 100%)' }}
      >
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FFC83D]">
            <ShieldCheck className="w-4 h-4" />
            Peserta Terverifikasi
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl">
            Halo, {studentSession.fullName}!
          </h1>
          <div className="text-sm text-[#D6E4F5] tabular-nums">
            NISN: <strong className="text-white">{studentSession.nisn}</strong> · Kelas:{' '}
            <strong className="text-white">{studentSession.grade}</strong>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            logoutStudentSession();
            setSubmissionMap({});
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Keluar / Ganti Murid
        </button>
      </div>

      {/* Assessment Cards Grid */}
      <div className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#142B4A]">
              Daftar Asesmen Tersedia
            </h2>
            <p className="text-sm text-[#4F6583] mt-0.5">
              Menampilkan asesmen aktif untuk kelas {studentSession.grade}.
            </p>
          </div>
          <div className="text-xs font-semibold text-[#647A96] tabular-nums">
            {eligibleAssessments.length} asesmen
          </div>
        </div>

        {eligibleAssessments.length === 0 ? (
          <div className="bg-white rounded-[22px] border border-[#DCE6F4] p-12 text-center space-y-2">
            <ClipboardCheck className="w-10 h-10 text-[#9BB2D0] mx-auto" />
            <div className="font-display font-bold text-lg text-[#142B4A]">
              Belum Ada Asesmen untuk Kelas {studentSession.grade}
            </div>
            <p className="text-sm text-[#647A96]">
              Silakan tunggu jadwal asesmen berikutnya dari guru PJOK Anda.
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {eligibleAssessments.map((a) => {
              const sched = getAssessmentScheduleStatus(a);
              const existingSub = submissionMap[a.id];
              const typeSummary = Array.from(
                new Set(a.questions.map((q) => QUESTION_TYPE_LABELS[q.type])),
              ).join(', ');

              return (
                <div
                  key={a.id}
                  className="bg-white rounded-[22px] border border-[#DCE6F4] p-6 flex flex-col justify-between gap-5 hover:border-[#1769FF]/45 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1769FF]">{a.materialTopic}</span>
                      <span
                        className={`text-xs font-bold ${
                          existingSub
                            ? 'text-[#228B4E]'
                            : sched === 'open'
                              ? 'text-[#1769FF]'
                              : sched === 'upcoming'
                                ? 'text-[#C95206]'
                                : 'text-[#647A96]'
                        }`}
                      >
                        {existingSub
                          ? 'Sudah Dikerjakan'
                          : sched === 'open'
                            ? 'Sedang Dibuka'
                            : sched === 'upcoming'
                              ? 'Terjadwal'
                              : 'Berakhir'}
                      </span>
                    </div>

                    <h3 className="font-display font-extrabold text-lg text-[#142B4A] leading-snug">
                      {a.title}
                    </h3>
                    {a.description && (
                      <p className="text-sm text-[#4F6583] leading-relaxed">{a.description}</p>
                    )}

                    <div className="grid sm:grid-cols-2 gap-2.5 pt-3 border-t border-[#EDF2F8] text-xs text-[#4F6583]">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-3.5 h-3.5 text-[#1769FF] shrink-0" />
                        <span className="truncate">{formatDateTimeId(a.startAt)}</span>
                      </div>
                      <div className="flex items-center gap-2 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#FF8A26] shrink-0" />
                        <span>{a.durationMinutes} menit · {a.questions.length} soal</span>
                      </div>
                      <div className="flex items-center gap-2 sm:col-span-2">
                        <KeyRound className="w-3.5 h-3.5 text-[#228B4E] shrink-0" />
                        <span>
                          {a.requireToken ? 'Memerlukan Token dari Guru' : 'Tanpa Token'} · {typeSummary}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#EDF2F8]">
                    {existingSub ? (
                      <>
                        <div className="text-xs font-semibold text-[#142B4A] tabular-nums">
                          {a.showScoreToStudent
                            ? `Nilai Anda: ${existingSub.score} (${existingSub.passed ? 'Tuntas' : 'Remedial'})`
                            : 'Jawaban sudah tercatat'}
                        </div>
                        <button
                          type="button"
                          onClick={() => setResultView({ assessment: a, submission: existingSub })}
                          className="px-4 py-2 rounded-xl bg-[#E9F4FF] hover:bg-[#D6EBFF] text-[#1769FF] text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          Lihat Hasil
                        </button>
                      </>
                    ) : (
                      <>
                        <div className="text-xs text-[#647A96] tabular-nums">KKM {a.passingScore}</div>
                        <button
                          type="button"
                          disabled={sched !== 'open'}
                          onClick={() => {
                            setPendingExam(a);
                            setTokenInput('');
                            setTokenError('');
                          }}
                          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#FF8A26] hover:bg-[#E37212] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap disabled:bg-[#DCE6F4] disabled:text-[#647A96] disabled:cursor-not-allowed"
                        >
                          {sched === 'open' ? 'Kerjakan Asesmen' : sched === 'upcoming' ? 'Belum Dimulai' : 'Waktu Habis'}
                          {sched === 'open' && <ArrowRight className="w-3.5 h-3.5" />}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Token & Instructions Modal */}
      {pendingExam && (
        <div className="fixed inset-0 z-50 bg-[#142B4A]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmStart}
            className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#1769FF]">{pendingExam.materialTopic}</div>
                <h3 className="font-display font-extrabold text-xl text-[#142B4A] mt-0.5">
                  {pendingExam.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPendingExam(null)}
                className="p-1.5 rounded-lg hover:bg-[#F5F8FC] text-[#647A96] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center bg-[#F5F8FC] rounded-2xl p-3.5 text-xs tabular-nums">
              <div>
                <div className="font-display font-extrabold text-base text-[#142B4A]">
                  {pendingExam.durationMinutes} mnt
                </div>
                <div className="text-[#647A96]">Durasi</div>
              </div>
              <div>
                <div className="font-display font-extrabold text-base text-[#142B4A]">
                  {pendingExam.questions.length}
                </div>
                <div className="text-[#647A96]">Jumlah Soal</div>
              </div>
              <div>
                <div className="font-display font-extrabold text-base text-[#142B4A]">
                  {pendingExam.passingScore}
                </div>
                <div className="text-[#647A96]">KKM</div>
              </div>
            </div>

            {pendingExam.instructions && (
              <div className="text-xs text-[#4F6583] whitespace-pre-line leading-relaxed bg-[#F9FBFE] border border-[#E2EAF5] rounded-xl p-3.5">
                {pendingExam.instructions}
              </div>
            )}

            {pendingExam.requireToken && (
              <div>
                <label className="block text-xs font-bold text-[#142B4A] mb-1.5">
                  Masukkan Token Asesmen
                </label>
                <input
                  type="text"
                  required
                  value={tokenInput}
                  onChange={(e) => {
                    setTokenInput(e.target.value.toUpperCase());
                    setTokenError('');
                  }}
                  placeholder="Contoh: PJOK26"
                  className="w-full px-4 py-3 rounded-xl border-2 border-[#CEDBEE] font-mono font-bold tracking-widest text-center text-base uppercase text-[#142B4A] focus:outline-none focus:border-[#1769FF]"
                />
              </div>
            )}

            {tokenError && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-[#FFE9EE] text-xs font-medium text-[#A6243B]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{tokenError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingExam(null)}
                className="px-4 py-2.5 rounded-xl border border-[#DCE6F4] text-sm font-semibold text-[#142B4A] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#1769FF] hover:bg-[#0E50CC] text-white text-sm font-bold cursor-pointer"
              >
                Mulai Kerjakan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
