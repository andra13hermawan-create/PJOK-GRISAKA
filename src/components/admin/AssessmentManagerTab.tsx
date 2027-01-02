import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_GRADE_OPTIONS,
  downloadAssessmentQuestionTemplateExcel,
  downloadAssessmentQuestionTemplateWord,
  exportAssessmentQuestionsExcel,
  exportAssessmentResultsExcel,
  exportAssessmentResultsPdf,
  formatDateTimeId,
  formatDuration,
  formatQuestionKeySummary,
  generateAssessmentToken,
  getAssessmentScheduleStatus,
  parseAssessmentQuestionsFromFile,
  QUESTION_TYPE_LABELS,
  type ParsedQuestionRow,
} from '../../lib/assessmentUtils';
import type {
  AssessmentItem,
  AssessmentQuestion,
  AssessmentQuestionType,
  MatchingPair,
} from '../../types/pjok';

type SubTab = 'builder' | 'results';

function emptyQuestion(type: AssessmentQuestionType): AssessmentQuestion {
  const id = `aq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (type === 'pg') {
    return {
      id,
      type: 'pg',
      prompt: '',
      points: 10,
      options: ['', '', '', ''],
      correctOption: '',
      explanation: '',
    };
  }
  if (type === 'pg_kompleks') {
    return {
      id,
      type: 'pg_kompleks',
      prompt: '',
      points: 20,
      options: ['', '', '', ''],
      correctOptions: [],
      explanation: '',
    };
  }
  if (type === 'menjodohkan') {
    return {
      id,
      type: 'menjodohkan',
      prompt: '',
      points: 20,
      pairs: [
        { id: `p-${Date.now()}-1`, left: '', right: '' },
        { id: `p-${Date.now()}-2`, left: '', right: '' },
      ],
      explanation: '',
    };
  }
  return {
    id,
    type: 'benar_salah',
    prompt: '',
    points: 10,
    correctBoolean: true,
    explanation: '',
  };
}

export function AssessmentManagerTab() {
  const {
    assessments,
    assessmentSubmissions,
    students,
    materials,
    siteSettings,
    profile,
    upsertAssessment,
    deleteAssessment,
    deleteAssessmentSubmission,
    pushToast,
  } = useApp();

  const [subTab, setSubTab] = useState<SubTab>('builder');

  // Assessment editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [materialTopic, setMaterialTopic] = useState('');
  const [description, setDescription] = useState('');
  const [instructions, setInstructions] = useState('1. Bacalah soal dengan teliti.\n2. Perhatikan sisa waktu pengerjaan.\n3. Periksa kembali jawaban sebelum dikumpulkan.');
  const [targetGrades, setTargetGrades] = useState<string[]>(['Semua Kelas']);
  const [startAt, setStartAt] = useState('2026-12-29T07:00');
  const [endAt, setEndAt] = useState('2027-01-31T23:59');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [requireToken, setRequireToken] = useState(true);
  const [token, setToken] = useState(() => generateAssessmentToken());
  const [passingScore, setPassingScore] = useState(75);
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [showScoreToStudent, setShowScoreToStudent] = useState(true);
  const [allowReview, setAllowReview] = useState(true);
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);

  // Question draft composer
  const [draftQ, setDraftQ] = useState<AssessmentQuestion>(() => emptyQuestion('pg'));
  const [editingQIndex, setEditingQIndex] = useState<number | null>(null);

  // Import template soal & kunci state
  const questionFileInputRef = useRef<HTMLInputElement | null>(null);
  const [importingQuestions, setImportingQuestions] = useState(false);
  const [importPreviewRows, setImportPreviewRows] = useState<ParsedQuestionRow[] | null>(null);
  const [importFileName, setImportFileName] = useState('');

  // Results filters
  const [resGradeFilter, setResGradeFilter] = useState('Semua');
  const [resMaterialFilter, setResMaterialFilter] = useState('Semua');

  const gradeOptions = useMemo(() => {
    const fromStudents = students.map((s) => s.grade);
    return Array.from(new Set([...DEFAULT_GRADE_OPTIONS, ...fromStudents]));
  }, [students]);

  const materialSuggestions = useMemo(() => {
    const set = new Set<string>();
    materials.forEach((m) => set.add(m.sportTag || m.category));
    assessments.forEach((a) => set.add(a.materialTopic));
    return Array.from(set).filter(Boolean).sort();
  }, [materials, assessments]);

  const toggleTargetGrade = (g: string) => {
    if (g === 'Semua Kelas') {
      setTargetGrades(['Semua Kelas']);
      return;
    }
    const base = targetGrades.filter((x) => x !== 'Semua Kelas');
    if (base.includes(g)) {
      const next = base.filter((x) => x !== g);
      setTargetGrades(next.length > 0 ? next : ['Semua Kelas']);
    } else {
      setTargetGrades([...base, g]);
    }
  };

  const resetAssessmentForm = () => {
    setEditingId(null);
    setTitle('');
    setMaterialTopic('');
    setDescription('');
    setInstructions('1. Bacalah soal dengan teliti.\n2. Perhatikan sisa waktu pengerjaan.\n3. Periksa kembali jawaban sebelum dikumpulkan.');
    setTargetGrades(['Semua Kelas']);
    setStartAt('2026-12-29T07:00');
    setEndAt('2027-01-31T23:59');
    setDurationMinutes(30);
    setRequireToken(true);
    setToken(generateAssessmentToken());
    setPassingScore(75);
    setShuffleQuestions(false);
    setShowScoreToStudent(true);
    setAllowReview(true);
    setStatus('published');
    setQuestions([]);
    setDraftQ(emptyQuestion('pg'));
    setEditingQIndex(null);
    setImportPreviewRows(null);
    setImportFileName('');
  };

  const handleLoadAssessmentForEdit = (a: AssessmentItem) => {
    setEditingId(a.id);
    setTitle(a.title);
    setMaterialTopic(a.materialTopic);
    setDescription(a.description || '');
    setInstructions(a.instructions || '');
    setTargetGrades(a.targetGrades && a.targetGrades.length > 0 ? a.targetGrades : ['Semua Kelas']);
    setStartAt(a.startAt || '');
    setEndAt(a.endAt || '');
    setDurationMinutes(a.durationMinutes);
    setRequireToken(a.requireToken);
    setToken(a.token || '');
    setPassingScore(a.passingScore);
    setShuffleQuestions(a.shuffleQuestions);
    setShowScoreToStudent(a.showScoreToStudent);
    setAllowReview(a.allowReview);
    setStatus(a.status);
    setQuestions(a.questions.map((q) => ({ ...q })));
    setEditingQIndex(null);
    setSubTab('builder');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddOrUpdateQuestion = () => {
    if (!draftQ.prompt.trim()) {
      pushToast('error', 'Tuliskan teks pertanyaan / pernyataan soal terlebih dahulu.');
      return;
    }
    if (draftQ.type === 'pg') {
      const cleanOpts = (draftQ.options || []).map((o) => o.trim()).filter(Boolean);
      if (cleanOpts.length < 2) {
        pushToast('error', 'Pilihan Ganda membutuhkan minimal 2 opsi jawaban.');
        return;
      }
      if (!draftQ.correctOption || !cleanOpts.includes(draftQ.correctOption.trim())) {
        pushToast('error', 'Pilih satu kunci jawaban benar pada Pilihan Ganda.');
        return;
      }
      const finalQ: AssessmentQuestion = {
        ...draftQ,
        options: cleanOpts,
        correctOption: draftQ.correctOption.trim(),
        points: Math.max(1, Number(draftQ.points) || 10),
      };
      commitQuestion(finalQ);
    } else if (draftQ.type === 'pg_kompleks') {
      const cleanOpts = (draftQ.options || []).map((o) => o.trim()).filter(Boolean);
      const cleanCorrect = (draftQ.correctOptions || []).map((o) => o.trim()).filter((c) => cleanOpts.includes(c));
      if (cleanOpts.length < 3 || cleanCorrect.length < 1) {
        pushToast('error', 'PG Kompleks membutuhkan minimal 3 opsi dan minimal 1 kunci jawaban benar.');
        return;
      }
      commitQuestion({
        ...draftQ,
        options: cleanOpts,
        correctOptions: cleanCorrect,
        points: Math.max(1, Number(draftQ.points) || 20),
      });
    } else if (draftQ.type === 'menjodohkan') {
      const cleanPairs = (draftQ.pairs || []).filter((p) => p.left.trim() && p.right.trim());
      if (cleanPairs.length < 2) {
        pushToast('error', 'Soal Menjodohkan membutuhkan minimal 2 pasangan pernyataan ↔ jawaban.');
        return;
      }
      commitQuestion({
        ...draftQ,
        pairs: cleanPairs.map((p) => ({ ...p, left: p.left.trim(), right: p.right.trim() })),
        points: Math.max(1, Number(draftQ.points) || 20),
      });
    } else {
      commitQuestion({
        ...draftQ,
        correctBoolean: Boolean(draftQ.correctBoolean),
        points: Math.max(1, Number(draftQ.points) || 10),
      });
    }
  };

  const commitQuestion = (q: AssessmentQuestion) => {
    if (editingQIndex !== null) {
      setQuestions((prev) => prev.map((item, idx) => (idx === editingQIndex ? q : item)));
      setEditingQIndex(null);
      pushToast('success', 'Soal berhasil diperbarui.');
    } else {
      setQuestions((prev) => [...prev, q]);
      pushToast('success', 'Soal ditambahkan ke daftar asesmen.');
    }
    setDraftQ(emptyQuestion(q.type));
  };

  const handleQuestionFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportingQuestions(true);
    try {
      const parsed = await parseAssessmentQuestionsFromFile(file);
      if (parsed.length === 0) {
        pushToast('error', 'Tidak ditemukan baris soal pada file. Pastikan memakai template Excel/CSV yang benar.');
        setImportPreviewRows(null);
        return;
      }
      setImportFileName(file.name);
      setImportPreviewRows(parsed);
      const validCount = parsed.filter((r) => r.valid).length;
      pushToast('info', `Berhasil membaca ${parsed.length} baris (${validCount} soal valid siap diimpor).`);
    } catch {
      pushToast('error', 'Gagal membaca file soal. Gunakan format .xlsx, .xls, atau .csv sesuai template.');
    } finally {
      setImportingQuestions(false);
    }
  };

  const applyImportedQuestions = (mode: 'append' | 'replace') => {
    if (!importPreviewRows) return;
    const validQuestions = importPreviewRows.filter((r) => r.valid).map((r) => r.question);
    if (validQuestions.length === 0) {
      pushToast('error', 'Tidak ada soal valid untuk dimasukkan.');
      return;
    }
    const base = mode === 'replace' ? [] : questions;
    const available = Math.max(0, 100 - base.length);
    if (available === 0) {
      pushToast('error', 'Batas maksimal 100 soal per asesmen sudah tercapai.');
      return;
    }
    const accepted = validQuestions.slice(0, available);
    setQuestions([...base, ...accepted]);
    setImportPreviewRows(null);
    setImportFileName('');
    pushToast(
      'success',
      mode === 'replace'
        ? `${accepted.length} soal & kunci berhasil menggantikan daftar soal.`
        : `${accepted.length} soal & kunci berhasil ditambahkan ke daftar asesmen.`,
    );
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const handleSaveAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !materialTopic.trim()) {
      pushToast('error', 'Judul Asesmen dan Materi/Topik wajib diisi.');
      return;
    }
    if (questions.length === 0) {
      pushToast('error', 'Tambahkan minimal 1 soal terlebih dahulu sebelum menyimpan asesmen.');
      return;
    }
    if (requireToken && !token.trim()) {
      pushToast('error', 'Masukkan token asesmen atau matikan opsi Wajib Token.');
      return;
    }
    await upsertAssessment({
      id: editingId || undefined,
      title,
      materialTopic,
      description,
      instructions,
      targetGrades,
      startAt,
      endAt,
      durationMinutes,
      requireToken,
      token: requireToken ? token.trim().toUpperCase() : '',
      passingScore,
      shuffleQuestions,
      showScoreToStudent,
      allowReview,
      status,
      questions,
    });
    resetAssessmentForm();
  };

  const totalPoints = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);

  // Results computed stats
  const resultGrades = useMemo(
    () => Array.from(new Set(assessmentSubmissions.map((s) => s.grade))).sort(),
    [assessmentSubmissions],
  );
  const resultMaterials = useMemo(
    () => Array.from(new Set(assessmentSubmissions.map((s) => s.materialTopic))).sort(),
    [assessmentSubmissions],
  );
  const filteredResults = useMemo(
    () =>
      assessmentSubmissions
        .filter((s) => (resGradeFilter === 'Semua' ? true : s.grade === resGradeFilter))
        .filter((s) => (resMaterialFilter === 'Semua' ? true : s.materialTopic === resMaterialFilter)),
    [assessmentSubmissions, resGradeFilter, resMaterialFilter],
  );
  const resultStats = useMemo(() => {
    if (filteredResults.length === 0) return { count: 0, avg: 0, max: 0, passPct: 0 };
    const scores = filteredResults.map((r) => r.score);
    const passed = filteredResults.filter((r) => r.passed).length;
    return {
      count: filteredResults.length,
      avg: Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10,
      max: Math.max(...scores),
      passPct: Math.round((passed / filteredResults.length) * 100),
    };
  }, [filteredResults]);

  const handleCopyToken = (val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    pushToast('info', `Token ${val} disalin.`);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation switcher */}
      <div className="flex flex-wrap gap-2 bg-white border border-[#E2EAF5] p-2 rounded-2xl">
        <button
          type="button"
          onClick={() => setSubTab('builder')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            subTab === 'builder' ? 'bg-[#142B4A] text-white' : 'text-[#4F6583] hover:bg-[#F5F8FC]'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          Buat &amp; Jadwalkan Asesmen ({assessments.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('results')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
            subTab === 'results' ? 'bg-[#142B4A] text-white' : 'text-[#4F6583] hover:bg-[#F5F8FC]'
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          Hasil &amp; Download PDF/Excel ({assessmentSubmissions.length})
        </button>
      </div>

      {/* ========================================================
       * SUBTAB 1: BUILDER + SCHEDULE + TOKEN + DURATION
       * ======================================================== */}
      {subTab === 'builder' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveAssessment} className="space-y-6">
            {/* Section A: Identitas, Jadwal, Token & Durasi */}
            <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display font-extrabold text-lg text-[#142B4A]">
                  {editingId ? 'Edit Asesmen' : 'Buat & Jadwalkan Asesmen Baru'}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetAssessmentForm}
                    className="text-xs font-semibold text-[#647A96] hover:text-[#142B4A] cursor-pointer"
                  >
                    Buat Baru
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#142B4A] mb-1">Judul Asesmen *</label>
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Contoh: Asesmen Sumatif Bola Besar"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#142B4A] mb-1">
                    Materi / Topik (Dasar Rekap Per Materi) *
                  </label>
                  <input
                    required
                    list="material-topic-suggestions"
                    value={materialTopic}
                    onChange={(e) => setMaterialTopic(e.target.value)}
                    placeholder="Contoh: Sepak Bola & Bola Basket"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                  <datalist id="material-topic-suggestions">
                    {materialSuggestions.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Deskripsi singkat asesmen…"
                  className="px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                />
                <textarea
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Petunjuk pengerjaan untuk murid…"
                  className="px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                />
              </div>

              {/* Target Kelas */}
              <div>
                <label className="block text-xs font-bold text-[#142B4A] mb-2">
                  Target Kelas Peserta
                </label>
                <div className="flex flex-wrap gap-2">
                  {gradeOptions.map((g) => {
                    const active = targetGrades.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => toggleTargetGrade(g)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1769FF] text-white border-[#1769FF]'
                            : 'bg-white text-[#4F6583] border-[#DCE6F4] hover:border-[#1769FF]/50'
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Schedule + Duration + Token panel */}
              <div className="grid md:grid-cols-2 gap-4 bg-[#F5F8FC] border border-[#E2EAF5] rounded-2xl p-4">
                <div className="space-y-3">
                  <div className="text-xs font-extrabold text-[#142B4A] flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#1769FF]" />
                    Jadwal Asesmen
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#647A96] mb-1">Waktu Mulai</label>
                      <input
                        type="datetime-local"
                        value={startAt}
                        onChange={(e) => setStartAt(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#647A96] mb-1">Waktu Selesai</label>
                      <input
                        type="datetime-local"
                        value={endAt}
                        onChange={(e) => setEndAt(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#647A96] mb-1">Durasi (mnt)</label>
                      <input
                        type="number"
                        min={1}
                        max={240}
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(Number(e.target.value) || 30)}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#647A96] mb-1">KKM</label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={passingScore}
                        onChange={(e) => setPassingScore(Number(e.target.value) || 75)}
                        className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#647A96] mb-1">Status</label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as 'published' | 'draft')}
                        className="w-full px-2.5 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs"
                      >
                        <option value="published">Published</option>
                        <option value="draft">Draft</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="text-xs font-extrabold text-[#142B4A] flex items-center gap-1.5">
                    <KeyRound className="w-4 h-4 text-[#FF8A26]" />
                    Token &amp; Opsi Pengerjaan
                  </div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#142B4A] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requireToken}
                      onChange={(e) => setRequireToken(e.target.checked)}
                    />
                    Wajibkan Token untuk mulai mengerjakan
                  </label>
                  {requireToken && (
                    <div className="flex items-center gap-2">
                      <input
                        value={token}
                        onChange={(e) => setToken(e.target.value.toUpperCase().replace(/\s+/g, '').slice(0, 16))}
                        placeholder="TOKEN"
                        className="flex-1 px-3 py-2 rounded-xl border border-[#DCE6F4] bg-white font-mono font-bold tracking-widest text-sm uppercase text-[#142B4A]"
                      />
                      <button
                        type="button"
                        onClick={() => setToken(generateAssessmentToken())}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-[#FF8A26] hover:bg-[#E37212] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Acak
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopyToken(token)}
                        className="p-2 rounded-xl border border-[#DCE6F4] bg-white hover:bg-[#E9F4FF] text-[#142B4A] cursor-pointer"
                        title="Salin Token"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#142B4A] pt-1">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)} />
                      Acak Urutan Soal
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={showScoreToStudent} onChange={(e) => setShowScoreToStudent(e.target.checked)} />
                      Tampilkan Nilai
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={allowReview} onChange={(e) => setAllowReview(e.target.checked)} />
                      Tampilkan Pembahasan
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* Section B: Pengaturan Pembuat Soal (4 Bentuk Soal) */}
            <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-extrabold text-lg text-[#142B4A]">
                    Pembuat Soal Asesmen
                  </h3>
                  <p className="text-xs text-[#647A96]">
                    Mendukung Pilihan Ganda, Pilihan Ganda Kompleks, Menjodohkan, dan Benar/Salah.
                  </p>
                </div>
                <div className="text-xs font-bold text-[#142B4A] bg-[#E9F4FF] px-3 py-1.5 rounded-xl tabular-nums">
                  {questions.length} Soal · Total {totalPoints} Poin
                </div>
              </div>

              {/* Download Template & Upload Soal + Kunci Jawaban */}
              <div className="rounded-2xl border border-[#D4E4F7] bg-[#F3F8FF] p-4 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-extrabold text-[#142B4A] flex items-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4 text-[#1769FF]" />
                      Template &amp; Upload Soal Beserta Kunci Jawaban
                    </div>
                    <p className="text-[11px] text-[#4F6583] leading-relaxed">
                      Unduh template Excel (.xlsx) atau Word (.docx), lengkapi soal &amp; kunci jawaban (PG, PG Kompleks, Menjodohkan, Benar/Salah), lalu upload file Excel/CSV agar otomatis masuk ke daftar soal.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        downloadAssessmentQuestionTemplateExcel();
                        pushToast('success', 'Template soal Excel (.xlsx) berhasil diunduh.');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E9F7EF] hover:bg-[#D4F0E0] text-[#1D7A44] border border-[#BFE6CE] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Template Excel
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await downloadAssessmentQuestionTemplateWord(siteSettings.siteName || 'PJOK DIGITAL');
                          pushToast('success', 'Template soal Word (.docx) berhasil diunduh.');
                        } catch {
                          pushToast('error', 'Gagal membuat template Word.');
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#E9F4FF] text-[#1769FF] border border-[#C6DCF7] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Template Word
                    </button>
                    <input
                      ref={questionFileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleQuestionFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={importingQuestions}
                      onClick={() => questionFileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1769FF] hover:bg-[#0E50CC] text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {importingQuestions ? 'Membaca File…' : 'Upload Soal & Kunci'}
                    </button>
                  </div>
                </div>

                {/* Live Import Preview Table */}
                {importPreviewRows && (
                  <div className="bg-white rounded-2xl border border-[#C6DCF7] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#142B4A]">Pratinjau: {importFileName}</span>
                        <span className="font-bold text-[#1D7A44] bg-[#E9F7EF] px-2.5 py-0.5 rounded-lg tabular-nums">
                          {importPreviewRows.filter((r) => r.valid).length} Valid
                        </span>
                        {importPreviewRows.some((r) => !r.valid) && (
                          <span className="font-bold text-[#C02B48] bg-[#FFE9EE] px-2.5 py-0.5 rounded-lg tabular-nums">
                            {importPreviewRows.filter((r) => !r.valid).length} Bermasalah
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setImportPreviewRows(null);
                          setImportFileName('');
                        }}
                        className="p-1 rounded-lg hover:bg-[#F5F8FC] text-[#647A96] cursor-pointer"
                        title="Tutup pratinjau"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="overflow-x-auto max-h-72 overflow-y-auto border border-[#EDF2F8] rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#F5F8FC] sticky top-0">
                          <tr className="text-[#4F6583] font-bold">
                            <th className="py-2 px-3">Baris</th>
                            <th className="py-2 px-3">Tipe</th>
                            <th className="py-2 px-3">Pertanyaan</th>
                            <th className="py-2 px-3">Kunci Jawaban</th>
                            <th className="py-2 px-3 text-center">Poin</th>
                            <th className="py-2 px-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EDF2F8]">
                          {importPreviewRows.map((row) => (
                            <tr key={`${row.rowNumber}-${row.question.id}`} className={row.valid ? '' : 'bg-[#FFF5F7]'}>
                              <td className="py-2 px-3 tabular-nums text-[#647A96]">#{row.rowNumber}</td>
                              <td className="py-2 px-3 font-bold text-[#1769FF] whitespace-nowrap">
                                {row.valid ? QUESTION_TYPE_LABELS[row.question.type] : row.rawType}
                              </td>
                              <td className="py-2 px-3 text-[#142B4A] max-w-[260px]">
                                <div className="line-clamp-2 font-medium">{row.question.prompt || '-'}</div>
                              </td>
                              <td className="py-2 px-3 font-semibold text-[#1D7A44] max-w-[220px]">
                                <div className="line-clamp-2">{row.keySummary}</div>
                              </td>
                              <td className="py-2 px-3 text-center tabular-nums font-bold text-[#142B4A]">
                                {row.question.points}
                              </td>
                              <td className="py-2 px-3 whitespace-nowrap">
                                {row.valid ? (
                                  <span className="inline-flex items-center gap-1 text-[#1D7A44] font-bold">
                                    <CheckCircle2 className="w-3.5 h-3.5" /> Siap
                                  </span>
                                ) : (
                                  <span className="inline-flex items-start gap-1 text-[#C02B48] font-medium whitespace-normal max-w-[200px]">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {row.error}
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setImportPreviewRows(null);
                          setImportFileName('');
                        }}
                        className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs font-semibold text-[#4F6583] hover:text-[#142B4A] cursor-pointer"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={!importPreviewRows.some((r) => r.valid)}
                        onClick={() => applyImportedQuestions('replace')}
                        className="px-3.5 py-2 rounded-xl bg-[#FF8A26] hover:bg-[#E37212] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
                      >
                        Ganti Semua Soal
                      </button>
                      <button
                        type="button"
                        disabled={!importPreviewRows.some((r) => r.valid)}
                        onClick={() => applyImportedQuestions('append')}
                        className="px-4 py-2 rounded-xl bg-[#228B4E] hover:bg-[#1B7440] text-white text-xs font-bold cursor-pointer disabled:opacity-40"
                      >
                        Tambahkan {importPreviewRows.filter((r) => r.valid).length} Soal Valid
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Type selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(['pg', 'pg_kompleks', 'menjodohkan', 'benar_salah'] as AssessmentQuestionType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      if (editingQIndex !== null) {
                        setDraftQ({ ...emptyQuestion(t), id: draftQ.id, prompt: draftQ.prompt, points: draftQ.points });
                      } else {
                        setDraftQ(emptyQuestion(t));
                      }
                    }}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      draftQ.type === t
                        ? 'bg-[#1769FF] text-white border-[#1769FF]'
                        : 'bg-[#F5F8FC] text-[#4F6583] border-[#E2EAF5] hover:border-[#1769FF]/40'
                    }`}
                  >
                    {QUESTION_TYPE_LABELS[t]}
                  </button>
                ))}
              </div>

              {/* Active Question Draft Form */}
              <div className="bg-[#F8FAFD] border border-[#DCE6F4] rounded-2xl p-5 space-y-4">
                <div className="grid sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-9">
                    <label className="block text-xs font-bold text-[#142B4A] mb-1">
                      Pertanyaan / Pernyataan Soal
                    </label>
                    <textarea
                      rows={2}
                      value={draftQ.prompt}
                      onChange={(e) => setDraftQ({ ...draftQ, prompt: e.target.value })}
                      placeholder="Tulis pertanyaan atau instruksi soal…"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] bg-white text-sm"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-bold text-[#142B4A] mb-1">Bobot Poin</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={draftQ.points}
                      onChange={(e) => setDraftQ({ ...draftQ, points: Number(e.target.value) || 10 })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] bg-white text-sm font-bold tabular-nums"
                    />
                  </div>
                </div>

                {/* Form body: PG */}
                {draftQ.type === 'pg' && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#4F6583]">
                      Opsi Jawaban (pilih lingkaran pada kunci jawaban yang benar):
                    </div>
                    {(draftQ.options || []).map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="pg-correct"
                          checked={Boolean(opt.trim() && draftQ.correctOption === opt)}
                          onChange={() => setDraftQ({ ...draftQ, correctOption: opt })}
                          className="accent-[#228B4E] w-4 h-4 cursor-pointer"
                          title="Tandai sebagai kunci benar"
                        />
                        <span className="text-xs font-bold text-[#647A96] w-5">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <input
                          value={opt}
                          onChange={(e) => {
                            const val = e.target.value;
                            const nextOpts = [...(draftQ.options || [])];
                            const wasCorrect = draftQ.correctOption === nextOpts[idx];
                            nextOpts[idx] = val;
                            setDraftQ({
                              ...draftQ,
                              options: nextOpts,
                              correctOption: wasCorrect ? val : draftQ.correctOption,
                            });
                          }}
                          placeholder={`Opsi ${String.fromCharCode(65 + idx)}`}
                          className="flex-1 px-3 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs"
                        />
                        {(draftQ.options || []).length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextOpts = (draftQ.options || []).filter((_, i) => i !== idx);
                              setDraftQ({ ...draftQ, options: nextOpts });
                            }}
                            className="p-1.5 text-[#D93850] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {(draftQ.options || []).length < 6 && (
                      <button
                        type="button"
                        onClick={() => setDraftQ({ ...draftQ, options: [...(draftQ.options || []), ''] })}
                        className="text-xs font-bold text-[#1769FF] hover:underline cursor-pointer"
                      >
                        + Tambah Opsi
                      </button>
                    )}
                  </div>
                )}

                {/* Form body: PG Kompleks */}
                {draftQ.type === 'pg_kompleks' && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-[#4F6583]">
                      Opsi Jawaban (centang SEMUA kunci jawaban yang benar):
                    </div>
                    {(draftQ.options || []).map((opt, idx) => {
                      const isChecked = Boolean(opt.trim() && (draftQ.correctOptions || []).includes(opt));
                      return (
                        <div key={idx} className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              const current = draftQ.correctOptions || [];
                              const next = e.target.checked
                                ? Array.from(new Set([...current, opt]))
                                : current.filter((c) => c !== opt);
                              setDraftQ({ ...draftQ, correctOptions: next });
                            }}
                            className="accent-[#228B4E] w-4 h-4 cursor-pointer"
                          />
                          <span className="text-xs font-bold text-[#647A96] w-5">
                            {String.fromCharCode(65 + idx)}.
                          </span>
                          <input
                            value={opt}
                            onChange={(e) => {
                              const val = e.target.value;
                              const prevVal = (draftQ.options || [])[idx];
                              const nextOpts = [...(draftQ.options || [])];
                              nextOpts[idx] = val;
                              const nextCorrect = (draftQ.correctOptions || []).map((c) =>
                                c === prevVal ? val : c,
                              );
                              setDraftQ({ ...draftQ, options: nextOpts, correctOptions: nextCorrect });
                            }}
                            placeholder={`Opsi ${String.fromCharCode(65 + idx)}`}
                            className="flex-1 px-3 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs"
                          />
                          {(draftQ.options || []).length > 3 && (
                            <button
                              type="button"
                              onClick={() => {
                                const prevVal = (draftQ.options || [])[idx];
                                setDraftQ({
                                  ...draftQ,
                                  options: (draftQ.options || []).filter((_, i) => i !== idx),
                                  correctOptions: (draftQ.correctOptions || []).filter((c) => c !== prevVal),
                                });
                              }}
                              className="p-1.5 text-[#D93850] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {(draftQ.options || []).length < 6 && (
                      <button
                        type="button"
                        onClick={() => setDraftQ({ ...draftQ, options: [...(draftQ.options || []), ''] })}
                        className="text-xs font-bold text-[#1769FF] hover:underline cursor-pointer"
                      >
                        + Tambah Opsi
                      </button>
                    )}
                  </div>
                )}

                {/* Form body: Menjodohkan */}
                {draftQ.type === 'menjodohkan' && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold text-[#4F6583]">
                      Pasangan Pernyataan (Kolom Kiri) ↔ Jawaban Pasangan (Kolom Kanan):
                    </div>
                    {(draftQ.pairs || []).map((pair: MatchingPair, idx) => (
                      <div key={pair.id} className="grid sm:grid-cols-12 gap-2 items-center">
                        <input
                          value={pair.left}
                          onChange={(e) => {
                            const next = (draftQ.pairs || []).map((p, i) =>
                              i === idx ? { ...p, left: e.target.value } : p,
                            );
                            setDraftQ({ ...draftQ, pairs: next });
                          }}
                          placeholder={`Pernyataan ${idx + 1}`}
                          className="sm:col-span-5 px-3 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs"
                        />
                        <div className="sm:col-span-1 text-center text-xs font-bold text-[#647A96]">↔</div>
                        <input
                          value={pair.right}
                          onChange={(e) => {
                            const next = (draftQ.pairs || []).map((p, i) =>
                              i === idx ? { ...p, right: e.target.value } : p,
                            );
                            setDraftQ({ ...draftQ, pairs: next });
                          }}
                          placeholder={`Pasangan benar ${idx + 1}`}
                          className="sm:col-span-5 px-3 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs"
                        />
                        <div className="sm:col-span-1 text-right">
                          {(draftQ.pairs || []).length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraftQ({
                                  ...draftQ,
                                  pairs: (draftQ.pairs || []).filter((_, i) => i !== idx),
                                })
                              }
                              className="p-1.5 text-[#D93850] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {(draftQ.pairs || []).length < 8 && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftQ({
                            ...draftQ,
                            pairs: [
                              ...(draftQ.pairs || []),
                              { id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`, left: '', right: '' },
                            ],
                          })
                        }
                        className="text-xs font-bold text-[#1769FF] hover:underline cursor-pointer"
                      >
                        + Tambah Pasangan
                      </button>
                    )}
                  </div>
                )}

                {/* Form body: Benar / Salah */}
                {draftQ.type === 'benar_salah' && (
                  <div className="flex flex-wrap gap-3">
                    {[
                      { val: true, label: 'Kunci: BENAR' },
                      { val: false, label: 'Kunci: SALAH' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setDraftQ({ ...draftQ, correctBoolean: opt.val })}
                        className={`px-4 py-2.5 rounded-xl text-xs font-bold border-2 cursor-pointer ${
                          draftQ.correctBoolean === opt.val
                            ? opt.val
                              ? 'border-[#228B4E] bg-[#E9F7EF] text-[#145C32]'
                              : 'border-[#D93B58] bg-[#FFE9EE] text-[#9E1F36]'
                            : 'border-[#DCE6F4] bg-white text-[#4F6583]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                <input
                  value={draftQ.explanation || ''}
                  onChange={(e) => setDraftQ({ ...draftQ, explanation: e.target.value })}
                  placeholder="Pembahasan singkat (opsional, tampil jika Izinkan Pembahasan aktif)"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DCE6F4] bg-white text-xs"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddOrUpdateQuestion}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#142B4A] hover:bg-[#1D3B63] text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {editingQIndex !== null ? 'Perbarui Soal Ini' : 'Tambahkan ke Daftar Soal'}
                  </button>
                  {editingQIndex !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingQIndex(null);
                        setDraftQ(emptyQuestion('pg'));
                      }}
                      className="text-xs font-semibold text-[#647A96] cursor-pointer"
                    >
                      Batal
                    </button>
                  )}
                </div>
              </div>

              {/* Added Questions List */}
              {questions.length > 0 && (
                <div className="divide-y divide-[#EDF2F8] border border-[#E2EAF5] rounded-2xl overflow-hidden">
                  {questions.map((q, idx) => (
                    <div key={q.id} className="p-4 flex items-start justify-between gap-3 bg-white">
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-xs font-bold text-[#1769FF] tabular-nums">
                          No. {idx + 1} · {QUESTION_TYPE_LABELS[q.type]} · {q.points} poin
                        </div>
                        <div className="text-sm font-semibold text-[#142B4A]">{q.prompt}</div>
                        <div className="text-[11px] font-semibold text-[#1D7A44] line-clamp-1">
                          Kunci: {formatQuestionKeySummary(q)}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => moveQuestion(idx, -1)}
                          className="p-1.5 rounded-lg hover:bg-[#F5F8FC] text-[#4F6583] cursor-pointer"
                          title="Naikkan"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQuestion(idx, 1)}
                          className="p-1.5 rounded-lg hover:bg-[#F5F8FC] text-[#4F6583] cursor-pointer"
                          title="Turunkan"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDraftQ({ ...q });
                            setEditingQIndex(idx);
                          }}
                          className="p-1.5 rounded-lg hover:bg-[#E9F4FF] text-[#1769FF] cursor-pointer"
                          title="Edit soal"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer"
                          title="Hapus soal"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#228B4E] hover:bg-[#1B7440] text-white text-sm font-bold cursor-pointer"
              >
                <CheckCircle2 className="w-4.5 h-4.5" />
                {editingId ? 'Simpan Perubahan Asesmen' : 'Simpan & Publikasikan Asesmen'}
              </button>
            </div>
          </form>

          {/* Existing Assessments List */}
          <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4">
            <h3 className="font-display font-bold text-lg text-[#142B4A]">
              Daftar Asesmen Terjadwal ({assessments.length})
            </h3>
            {assessments.length === 0 ? (
              <p className="text-xs text-[#647A96]">Belum ada asesmen dibuat.</p>
            ) : (
              <div className="divide-y divide-[#EDF2F8]">
                {assessments.map((a) => {
                  const sched = getAssessmentScheduleStatus(a);
                  return (
                    <div key={a.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                          <span className="text-[#1769FF]">{a.materialTopic}</span>
                          <span className="text-[#C4D3E6]">·</span>
                          <span
                            className={
                              sched === 'open'
                                ? 'text-[#228B4E]'
                                : sched === 'upcoming'
                                  ? 'text-[#C95206]'
                                  : 'text-[#647A96]'
                            }
                          >
                            {sched === 'open' ? 'Dibuka' : sched === 'upcoming' ? 'Terjadwal' : sched === 'draft' ? 'Draft' : 'Berakhir'}
                          </span>
                        </div>
                        <div className="font-display font-bold text-sm text-[#142B4A]">{a.title}</div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#647A96] tabular-nums">
                          <span>Kelas: {a.targetGrades.join(', ')}</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {a.durationMinutes} mnt · {a.questions.length} soal
                          </span>
                          <span>{formatDateTimeId(a.startAt)}</span>
                          {a.requireToken && (
                            <button
                              type="button"
                              onClick={() => handleCopyToken(a.token)}
                              className="inline-flex items-center gap-1 font-mono font-bold text-[#142B4A] hover:text-[#1769FF] cursor-pointer"
                              title="Klik untuk salin token"
                            >
                              <KeyRound className="w-3 h-3" /> {a.token}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            exportAssessmentQuestionsExcel(a);
                            pushToast('success', `Soal & kunci "${a.title}" diunduh ke Excel.`);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E9F7EF] hover:bg-[#D4F0E0] text-[#1D7A44] text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          title="Download soal & kunci jawaban (.xlsx)"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Soal &amp; Kunci
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLoadAssessmentForEdit(a)}
                          className="p-2 rounded-lg hover:bg-[#E9F4FF] text-[#1769FF] cursor-pointer"
                          title="Edit asesmen"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAssessment(a.id)}
                          className="p-2 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer"
                          title="Hapus asesmen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================
       * SUBTAB 2: HASIL ASESMEN & DOWNLOAD PDF / EXCEL
       * ======================================================== */}
      {subTab === 'results' && (
        <div className="space-y-6">
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl p-5 text-white bg-[#1769FF]">
              <div className="text-xs text-white/85 font-medium">Total Peserta</div>
              <div className="font-display font-extrabold text-3xl mt-1 tabular-nums">{resultStats.count}</div>
            </div>
            <div className="rounded-2xl p-5 text-white bg-[#142B4A]">
              <div className="text-xs text-white/85 font-medium">Rata-rata Nilai</div>
              <div className="font-display font-extrabold text-3xl mt-1 tabular-nums">{resultStats.avg}</div>
            </div>
            <div className="rounded-2xl p-5 text-white bg-[#228B4E]">
              <div className="text-xs text-white/85 font-medium">Nilai Tertinggi</div>
              <div className="font-display font-extrabold text-3xl mt-1 tabular-nums">{resultStats.max}</div>
            </div>
            <div className="rounded-2xl p-5 text-white bg-[#E0680E]">
              <div className="text-xs text-white/85 font-medium">Ketuntasan KKM</div>
              <div className="font-display font-extrabold text-3xl mt-1 tabular-nums">{resultStats.passPct}%</div>
            </div>
          </div>

          {/* Export PDF & Excel Bar */}
          <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="font-display font-bold text-base text-[#142B4A]">
                Unduh Laporan Presisi (Otomatis Per Kelas &amp; Per Materi)
              </h2>
              <p className="text-xs text-[#647A96]">
                File PDF membuat halaman otomatis per kelas dan per materi lengkap dengan ringkasan &amp; kolom tanda tangan. File Excel membuat sheet terpisah otomatis.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                disabled={filteredResults.length === 0}
                onClick={() => {
                  exportAssessmentResultsPdf({
                    submissions: filteredResults,
                    schoolName: siteSettings.schoolName || 'SMP Negeri Digital',
                    siteName: siteSettings.siteName || 'PJOK DIGITAL',
                    teacherName: profile?.displayName || 'Tim Guru PJOK',
                  });
                  pushToast('success', 'Laporan PDF per kelas & per materi berhasil diunduh.');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D93B58] hover:bg-[#BC2B46] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-40"
              >
                <FileText className="w-4 h-4" />
                Download PDF
              </button>
              <button
                type="button"
                disabled={filteredResults.length === 0}
                onClick={() => {
                  exportAssessmentResultsExcel({
                    submissions: filteredResults,
                    schoolName: siteSettings.schoolName || 'SMP Negeri Digital',
                  });
                  pushToast('success', 'Rekap Excel per kelas & per materi berhasil diunduh.');
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#228B4E] hover:bg-[#1B7440] text-white text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-40"
              >
                <Download className="w-4 h-4" />
                Download Excel
              </button>
            </div>
          </div>

          {/* Filter & Table */}
          <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={resGradeFilter}
                onChange={(e) => setResGradeFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-xs font-semibold bg-white text-[#142B4A]"
              >
                <option value="Semua">Semua Kelas</option>
                {resultGrades.map((g) => (
                  <option key={g} value={g}>
                    Kelas {g}
                  </option>
                ))}
              </select>
              <select
                value={resMaterialFilter}
                onChange={(e) => setResMaterialFilter(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-xs font-semibold bg-white text-[#142B4A]"
              >
                <option value="Semua">Semua Materi</option>
                {resultMaterials.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2EAF5] text-xs font-bold text-[#647A96] uppercase tracking-wide">
                    <th className="py-2.5 pr-3">NISN</th>
                    <th className="py-2.5 px-3">Nama Murid</th>
                    <th className="py-2.5 px-3">Kelas</th>
                    <th className="py-2.5 px-3">Materi</th>
                    <th className="py-2.5 px-3">Asesmen</th>
                    <th className="py-2.5 px-3 text-center">Nilai</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Durasi</th>
                    <th className="py-2.5 pl-3 text-right">Reset</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F8]">
                  {filteredResults.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-xs text-[#647A96]">
                        Belum ada hasil asesmen yang masuk.
                      </td>
                    </tr>
                  ) : (
                    filteredResults.map((s) => (
                      <tr key={s.id} className="hover:bg-[#F8FAFD]">
                        <td className="py-3 pr-3 font-mono text-xs text-[#4F6583]">{s.nisn}</td>
                        <td className="py-3 px-3 font-semibold text-[#142B4A]">{s.studentName}</td>
                        <td className="py-3 px-3 text-xs font-bold text-[#1769FF]">{s.grade}</td>
                        <td className="py-3 px-3 text-xs text-[#4F6583]">{s.materialTopic}</td>
                        <td className="py-3 px-3 text-xs text-[#142B4A]">{s.assessmentTitle}</td>
                        <td className="py-3 px-3 text-center font-display font-extrabold text-[#142B4A] tabular-nums">
                          {s.score}
                        </td>
                        <td className="py-3 px-3 text-xs font-bold">
                          <span className={s.passed ? 'text-[#228B4E]' : 'text-[#C02B48]'}>
                            {s.passed ? 'Tuntas' : 'Remedial'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs text-[#647A96] tabular-nums">
                          {formatDuration(s.durationSeconds)}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => deleteAssessmentSubmission(s.id)}
                            className="p-1.5 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer"
                            title="Hapus hasil agar murid dapat mengulang"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
