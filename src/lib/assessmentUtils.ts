import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type {
  AssessmentAnswerValue,
  AssessmentItem,
  AssessmentQuestion,
  AssessmentQuestionType,
  AssessmentSubmission,
  MatchingPair,
  StudentRecord,
} from '../types/pjok';

export interface ParsedStudentRow {
  nisn: string;
  fullName: string;
  grade: string;
  gender: 'L' | 'P';
  status: 'aktif' | 'nonaktif';
  valid: boolean;
  error?: string;
}

export interface QuestionGradeResult {
  questionId: string;
  earned: number;
  max: number;
  isFullyCorrect: boolean;
}

export interface AssessmentGradeSummary {
  earnedPoints: number;
  maxPoints: number;
  score: number;
  passed: boolean;
  correctQuestionCount: number;
  totalQuestions: number;
  breakdown: QuestionGradeResult[];
}

export const QUESTION_TYPE_LABELS: Record<AssessmentQuestion['type'], string> = {
  pg: 'Pilihan Ganda',
  pg_kompleks: 'PG Kompleks',
  menjodohkan: 'Menjodohkan',
  benar_salah: 'Benar / Salah',
};

export const DEFAULT_GRADE_OPTIONS = [
  'Semua Kelas',
  'Kelas VII',
  'Kelas VIII',
  'Kelas IX',
  'VII-A',
  'VII-B',
  'VII-C',
  'VIII-A',
  'VIII-B',
  'VIII-C',
  'IX-A',
  'IX-B',
  'IX-C',
];

export function generateAssessmentToken(length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function normalizeGradeLabel(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function doesGradeMatch(studentGrade: string, targetGrades: string[]): boolean {
  const g = studentGrade.trim().toLowerCase();
  if (!targetGrades || targetGrades.length === 0) return true;
  return targetGrades.some((t) => {
    const target = t.trim().toLowerCase();
    if (target === 'semua kelas' || target === 'semua') return true;
    if (target === g) return true;
    // Allow matching "VII-A" with "Kelas VII" or "VII"
    if (target === 'kelas ix' && (g.startsWith('ix') || g.startsWith('9') || g.startsWith('kelas ix') || g.startsWith('kelas 9'))) return true;
    if (target === 'kelas viii' && (g.startsWith('viii') || g.startsWith('8') || g.startsWith('kelas viii') || g.startsWith('kelas 8'))) return true;
    if (
      target === 'kelas vii' &&
      !g.startsWith('viii') &&
      !g.startsWith('kelas viii') &&
      (g.startsWith('vii') || g.startsWith('7') || g.startsWith('kelas vii') || g.startsWith('kelas 7'))
    ) {
      return true;
    }
    return false;
  });
}

export type AssessmentScheduleStatus = 'draft' | 'upcoming' | 'open' | 'closed';

export function getAssessmentScheduleStatus(a: AssessmentItem, nowMs = Date.now()): AssessmentScheduleStatus {
  if (a.status === 'draft') return 'draft';
  const startMs = a.startAt ? new Date(a.startAt).getTime() : NaN;
  const endMs = a.endAt ? new Date(a.endAt).getTime() : NaN;
  if (!Number.isNaN(startMs) && nowMs < startMs) return 'upcoming';
  if (!Number.isNaN(endMs) && nowMs > endMs) return 'closed';
  return 'open';
}

export function formatDateTimeId(value: string | undefined): string {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}m ${String(s).padStart(2, '0')}d`;
}

export function gradeAssessment(
  assessment: AssessmentItem,
  answers: Record<string, AssessmentAnswerValue>
): AssessmentGradeSummary {
  const breakdown: QuestionGradeResult[] = [];
  let earnedPoints = 0;
  let maxPoints = 0;
  let correctQuestionCount = 0;

  for (const q of assessment.questions) {
    const qMax = Math.max(1, Number(q.points) || 1);
    maxPoints += qMax;
    const ans = answers[q.id];
    let earned = 0;
    let isFullyCorrect = false;

    if (q.type === 'pg') {
      if (typeof ans === 'string' && q.correctOption && ans.trim() === q.correctOption.trim()) {
        earned = qMax;
        isFullyCorrect = true;
      }
    } else if (q.type === 'benar_salah') {
      if (typeof ans === 'boolean' && typeof q.correctBoolean === 'boolean' && ans === q.correctBoolean) {
        earned = qMax;
        isFullyCorrect = true;
      }
    } else if (q.type === 'pg_kompleks') {
      const correctSet = new Set((q.correctOptions || []).map((x) => x.trim()));
      const selectedArr = Array.isArray(ans) ? ans.map((x) => x.trim()) : [];
      const selectedSet = new Set(selectedArr);
      if (correctSet.size > 0 && selectedSet.size > 0) {
        let tp = 0;
        let fp = 0;
        selectedSet.forEach((v) => {
          if (correctSet.has(v)) tp += 1;
          else fp += 1;
        });
        const ratio = Math.max(0, Math.min(1, (tp - fp) / correctSet.size));
        earned = Math.round(ratio * qMax * 100) / 100;
        isFullyCorrect = tp === correctSet.size && fp === 0;
      }
    } else if (q.type === 'menjodohkan') {
      const pairs = q.pairs || [];
      if (pairs.length > 0 && ans && typeof ans === 'object' && !Array.isArray(ans)) {
        const map = ans as Record<string, string>;
        let matched = 0;
        for (const p of pairs) {
          if ((map[p.id] || '').trim() === p.right.trim()) {
            matched += 1;
          }
        }
        earned = Math.round((matched / pairs.length) * qMax * 100) / 100;
        isFullyCorrect = matched === pairs.length;
      }
    }

    earnedPoints += earned;
    if (isFullyCorrect) correctQuestionCount += 1;
    breakdown.push({ questionId: q.id, earned, max: qMax, isFullyCorrect });
  }

  earnedPoints = Math.round(earnedPoints * 100) / 100;
  const score = maxPoints > 0 ? Math.min(100, Math.round((earnedPoints / maxPoints) * 100)) : 0;
  const passed = score >= (assessment.passingScore ?? 75);

  return {
    earnedPoints,
    maxPoints,
    score,
    passed,
    correctQuestionCount,
    totalQuestions: assessment.questions.length,
    breakdown,
  };
}

/* ============================================================
 * TEMPLATE & IMPORT DATABASE MURID (.xlsx / .csv)
 * ============================================================ */
export function downloadStudentTemplateExcel() {
  const wb = XLSX.utils.book_new();
  const sampleRows = [
    { NISN: '0123456789', 'Nama Lengkap': 'Andi Pratama', Kelas: 'VII-A', 'Jenis Kelamin': 'L', Status: 'aktif' },
    { NISN: '0123456790', 'Nama Lengkap': 'Siti Rahmawati', Kelas: 'VII-A', 'Jenis Kelamin': 'P', Status: 'aktif' },
    { NISN: '0123456791', 'Nama Lengkap': 'Budi Santoso', Kelas: 'VIII-A', 'Jenis Kelamin': 'L', Status: 'aktif' },
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [{ wch: 18 }, { wch: 30 }, { wch: 14 }, { wch: 15 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Murid');

  const guide = [
    { Kolom: 'NISN', Wajib: 'Wajib', Keterangan: 'Nomor Induk Siswa Nasional unik (hanya angka/huruf tanpa spasi).', Contoh: '0123456789' },
    { Kolom: 'Nama Lengkap', Wajib: 'Wajib', Keterangan: 'Nama lengkap sesuai absen sekolah.', Contoh: 'Andi Pratama' },
    { Kolom: 'Kelas', Wajib: 'Wajib', Keterangan: 'Rombel kelas siswa (mis. VII-A, VII-B, VIII-A, IX-C).', Contoh: 'VII-A' },
    { Kolom: 'Jenis Kelamin', Wajib: 'Opsional', Keterangan: 'Isi L (Laki-laki) atau P (Perempuan). Default: L.', Contoh: 'L' },
    { Kolom: 'Status', Wajib: 'Opsional', Keterangan: 'Isi aktif atau nonaktif. Murid nonaktif tidak bisa login asesmen.', Contoh: 'aktif' },
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guide);
  wsGuide['!cols'] = [{ wch: 18 }, { wch: 10 }, { wch: 56 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Import');

  XLSX.writeFile(wb, `template-database-murid-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportStudentsExcel(students: StudentRecord[]) {
  const wb = XLSX.utils.book_new();
  const rows = [...students]
    .sort((a, b) => a.grade.localeCompare(b.grade) || a.fullName.localeCompare(b.fullName))
    .map((s, idx) => ({
      No: idx + 1,
      NISN: s.nisn,
      'Nama Lengkap': s.fullName,
      Kelas: s.grade,
      'Jenis Kelamin': s.gender,
      Status: s.status,
    }));
  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [{ wch: 6 }, { wch: 18 }, { wch: 30 }, { wch: 14 }, { wch: 15 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Database Murid');
  XLSX.writeFile(wb, `database-murid-pjok-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function pickColumn(row: Record<string, unknown>, candidates: string[]): string {
  const normalizedKeys = Object.keys(row);
  for (const cand of candidates) {
    const found = normalizedKeys.find((k) => k.trim().toLowerCase() === cand.toLowerCase());
    if (found && row[found] !== undefined && row[found] !== null) {
      return String(row[found]).trim();
    }
  }
  return '';
}

export async function parseStudentsFromFile(file: File): Promise<ParsedStudentRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const seenNisn = new Set<string>();
  return rawRows
    .map((row): ParsedStudentRow => {
      const nisn = pickColumn(row, ['nisn', 'nis', 'id', 'nomor induk']).replace(/\s+/g, '');
      const fullName = pickColumn(row, ['nama lengkap', 'nama', 'name', 'full name', 'nama murid', 'nama siswa']);
      const grade = normalizeGradeLabel(pickColumn(row, ['kelas', 'rombel', 'grade', 'class']));
      const rawGender = pickColumn(row, ['jenis kelamin', 'jk', 'gender', 'l/p']).toUpperCase();
      const gender: 'L' | 'P' = rawGender.startsWith('P') || rawGender === 'W' || rawGender === 'FEMALE' ? 'P' : 'L';
      const rawStatus = pickColumn(row, ['status', 'aktif']).toLowerCase();
      const status: 'aktif' | 'nonaktif' = rawStatus.includes('non') || rawStatus === 'tidak' ? 'nonaktif' : 'aktif';

      let error: string | undefined;
      if (!nisn) error = 'NISN kosong';
      else if (seenNisn.has(nisn.toLowerCase())) error = 'NISN duplikat di file';
      else if (fullName.length < 2) error = 'Nama terlalu pendek';
      else if (!grade) error = 'Kelas kosong';

      if (nisn) seenNisn.add(nisn.toLowerCase());

      return {
        nisn: nisn.slice(0, 40),
        fullName: fullName.slice(0, 120),
        grade: grade.slice(0, 40),
        gender,
        status,
        valid: !error,
        error,
      };
    })
    .filter((r) => r.nisn || r.fullName || r.grade);
}

/* ============================================================
 * REPORT HELPERS (AUTO PER KELAS & PER MATERI)
 * ============================================================ */
function safeSheetName(raw: string, usedNames: Set<string>): string {
  const cleaned = raw.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim() || 'Sheet';
  let candidate = cleaned.slice(0, 31);
  let i = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = ` (${i})`;
    candidate = `${cleaned.slice(0, 31 - suffix.length)}${suffix}`;
    i += 1;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function groupBy<T>(items: T[], keyFn: (item: T) => string): Array<[string, T[]]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = keyFn(item) || 'Lainnya';
    const arr = map.get(k);
    if (arr) arr.push(item);
    else map.set(k, [item]);
  }
  return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
}

function computeStats(rows: AssessmentSubmission[]) {
  if (rows.length === 0) {
    return { count: 0, avg: 0, max: 0, min: 0, passed: 0, failed: 0, passPct: 0 };
  }
  const scores = rows.map((r) => r.score);
  const sum = scores.reduce((acc, s) => acc + s, 0);
  const passed = rows.filter((r) => r.passed).length;
  return {
    count: rows.length,
    avg: Math.round((sum / rows.length) * 10) / 10,
    max: Math.max(...scores),
    min: Math.min(...scores),
    passed,
    failed: rows.length - passed,
    passPct: Math.round((passed / rows.length) * 100),
  };
}

export function exportAssessmentResultsExcel(params: {
  submissions: AssessmentSubmission[];
  schoolName: string;
}) {
  const { submissions } = params;
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();
  const stamp = new Date().toISOString().slice(0, 10);

  const byGrade = groupBy(submissions, (s) => s.grade);
  const byMaterial = groupBy(submissions, (s) => s.materialTopic);

  // Sheet 1: Ringkasan Per Kelas & Per Materi
  const summaryRows: Array<Record<string, string | number>> = [];
  byGrade.forEach(([grade, rows]) => {
    const st = computeStats(rows);
    summaryRows.push({
      Pengelompokan: 'Per Kelas',
      Kategori: grade,
      'Jumlah Peserta': st.count,
      'Rata-rata': st.avg,
      'Nilai Tertinggi': st.max,
      'Nilai Terendah': st.min,
      Tuntas: st.passed,
      'Belum Tuntas': st.failed,
      '% Ketuntasan': `${st.passPct}%`,
    });
  });
  byMaterial.forEach(([topic, rows]) => {
    const st = computeStats(rows);
    summaryRows.push({
      Pengelompokan: 'Per Materi',
      Kategori: topic,
      'Jumlah Peserta': st.count,
      'Rata-rata': st.avg,
      'Nilai Tertinggi': st.max,
      'Nilai Terendah': st.min,
      Tuntas: st.passed,
      'Belum Tuntas': st.failed,
      '% Ketuntasan': `${st.passPct}%`,
    });
  });
  const wsSummary = XLSX.utils.json_to_sheet(
    summaryRows.length > 0
      ? summaryRows
      : [{ Info: 'Belum ada data hasil asesmen untuk diekspor.' }]
  );
  wsSummary['!cols'] = [{ wch: 16 }, { wch: 28 }, { wch: 15 }, { wch: 12 }, { wch: 15 }, { wch: 15 }, { wch: 10 }, { wch: 14 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, safeSheetName('Ringkasan', usedNames));

  // Sheet: Semua Data
  const allRows = [...submissions]
    .sort((a, b) => a.grade.localeCompare(b.grade) || a.materialTopic.localeCompare(b.materialTopic) || a.studentName.localeCompare(b.studentName))
    .map((s, idx) => ({
      No: idx + 1,
      NISN: s.nisn,
      'Nama Murid': s.studentName,
      Kelas: s.grade,
      Materi: s.materialTopic,
      'Judul Asesmen': s.assessmentTitle,
      'Benar / Total': `${s.correctQuestionCount}/${s.totalQuestions}`,
      Poin: `${s.earnedPoints}/${s.maxPoints}`,
      Nilai: s.score,
      Keterangan: s.passed ? 'Tuntas' : 'Belum Tuntas',
      Durasi: formatDuration(s.durationSeconds),
      'Waktu Kumpul': formatDateTimeId(s.submittedAtIso),
    }));
  const wsAll = XLSX.utils.json_to_sheet(allRows);
  wsAll['!cols'] = [{ wch: 5 }, { wch: 16 }, { wch: 26 }, { wch: 12 }, { wch: 24 }, { wch: 28 }, { wch: 13 }, { wch: 12 }, { wch: 8 }, { wch: 14 }, { wch: 11 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsAll, safeSheetName('Semua Hasil', usedNames));

  // Auto sheets Per Kelas
  byGrade.forEach(([grade, rows]) => {
    const data = [...rows]
      .sort((a, b) => a.studentName.localeCompare(b.studentName) || a.materialTopic.localeCompare(b.materialTopic))
      .map((s, idx) => ({
        No: idx + 1,
        NISN: s.nisn,
        'Nama Murid': s.studentName,
        Materi: s.materialTopic,
        'Judul Asesmen': s.assessmentTitle,
        'Poin': `${s.earnedPoints}/${s.maxPoints}`,
        Nilai: s.score,
        Keterangan: s.passed ? 'Tuntas' : 'Belum Tuntas',
        Durasi: formatDuration(s.durationSeconds),
        'Waktu Kumpul': formatDateTimeId(s.submittedAtIso),
      }));
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [{ wch: 5 }, { wch: 16 }, { wch: 26 }, { wch: 24 }, { wch: 28 }, { wch: 12 }, { wch: 8 }, { wch: 14 }, { wch: 11 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName(`Kelas ${grade}`, usedNames));
  });

  // Auto sheets Per Materi
  byMaterial.forEach(([topic, rows]) => {
    const data = [...rows]
      .sort((a, b) => a.grade.localeCompare(b.grade) || a.studentName.localeCompare(b.studentName))
      .map((s, idx) => ({
        No: idx + 1,
        NISN: s.nisn,
        'Nama Murid': s.studentName,
        Kelas: s.grade,
        'Judul Asesmen': s.assessmentTitle,
        'Poin': `${s.earnedPoints}/${s.maxPoints}`,
        Nilai: s.score,
        Keterangan: s.passed ? 'Tuntas' : 'Belum Tuntas',
        Durasi: formatDuration(s.durationSeconds),
        'Waktu Kumpul': formatDateTimeId(s.submittedAtIso),
      }));
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [{ wch: 5 }, { wch: 16 }, { wch: 26 }, { wch: 12 }, { wch: 28 }, { wch: 12 }, { wch: 8 }, { wch: 14 }, { wch: 11 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName(`MTR ${topic}`, usedNames));
  });

  XLSX.writeFile(wb, `hasil-asesmen-pjok-${stamp}.xlsx`);
}

export function exportAssessmentResultsPdf(params: {
  submissions: AssessmentSubmission[];
  schoolName: string;
  siteName: string;
  teacherName: string;
}) {
  const { submissions, schoolName, siteName, teacherName } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const stamp = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const drawHeader = (title: string, subtitle: string) => {
    doc.setFillColor(20, 43, 74); // #142B4A
    doc.rect(0, 0, pageWidth, 26, 'F');
    doc.setFillColor(255, 200, 61); // #FFC83D accent strip
    doc.rect(0, 26, pageWidth, 2, 'F');

    doc.setTextColor(255, 200, 61);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`${siteName.toUpperCase()}  ·  ${schoolName.toUpperCase()}`, marginX, 9.5);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(title, marginX, 17);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(214, 228, 245);
    doc.text(subtitle, marginX, 22.5);
  };

  const globalStats = computeStats(submissions);
  const byGrade = groupBy(submissions, (s) => s.grade);
  const byMaterial = groupBy(submissions, (s) => s.materialTopic);

  // Page 1: Ringkasan Eksekutif (Per Kelas & Per Materi)
  drawHeader(
    'Laporan Rekap Hasil Asesmen PJOK',
    `Dicetak pada ${stamp}  ·  Rekap otomatis per kelas dan per materi`
  );

  // KPI summary boxes
  const kpis = [
    { label: 'Total Peserta', value: String(globalStats.count), color: [23, 105, 255] as [number, number, number] },
    { label: 'Rata-rata Nilai', value: String(globalStats.avg), color: [20, 43, 74] as [number, number, number] },
    { label: 'Nilai Tertinggi', value: String(globalStats.max), color: [39, 155, 87] as [number, number, number] },
    { label: 'Ketuntasan', value: `${globalStats.passPct}%`, color: [240, 115, 20] as [number, number, number] },
  ];
  const boxGap = 4;
  const boxW = (pageWidth - marginX * 2 - boxGap * 3) / 4;
  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (boxW + boxGap);
    doc.setFillColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.roundedRect(x, 34, boxW, 18, 2.5, 2.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(kpi.value, x + 4, 43.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(kpi.label, x + 4, 48.5);
  });

  doc.setTextColor(20, 43, 74);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('A. Ringkasan Nilai Per Kelas', marginX, 62);

  autoTable(doc, {
    startY: 65,
    margin: { left: marginX, right: marginX },
    head: [['Kelas', 'Peserta', 'Rata-rata', 'Tertinggi', 'Terendah', 'Tuntas', 'Belum', '% Tuntas']],
    body: byGrade.map(([grade, rows]) => {
      const st = computeStats(rows);
      return [grade, st.count, st.avg, st.max, st.min, st.passed, st.failed, `${st.passPct}%`];
    }),
    theme: 'grid',
    headStyles: { fillColor: [23, 105, 255], textColor: 255, fontSize: 8.5, halign: 'center' },
    bodyStyles: { fontSize: 8.5, textColor: [20, 43, 74], halign: 'center' },
    columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
    alternateRowStyles: { fillColor: [245, 248, 252] },
  });

  const afterGradeY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 110;
  doc.setTextColor(20, 43, 74);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('B. Ringkasan Nilai Per Materi', marginX, afterGradeY + 11);

  autoTable(doc, {
    startY: afterGradeY + 14,
    margin: { left: marginX, right: marginX },
    head: [['Materi / Topik', 'Peserta', 'Rata-rata', 'Tertinggi', 'Terendah', 'Tuntas', 'Belum', '% Tuntas']],
    body: byMaterial.map(([topic, rows]) => {
      const st = computeStats(rows);
      return [topic, st.count, st.avg, st.max, st.min, st.passed, st.failed, `${st.passPct}%`];
    }),
    theme: 'grid',
    headStyles: { fillColor: [20, 43, 74], textColor: 255, fontSize: 8.5, halign: 'center' },
    bodyStyles: { fontSize: 8.5, textColor: [20, 43, 74], halign: 'center' },
    columnStyles: { 0: { halign: 'left', fontStyle: 'bold' } },
    alternateRowStyles: { fillColor: [245, 248, 252] },
  });

  // Detailed pages PER KELAS
  byGrade.forEach(([grade, rows]) => {
    doc.addPage();
    const st = computeStats(rows);
    drawHeader(
      `Rekap Hasil Per Kelas — ${grade}`,
      `Peserta: ${st.count}  ·  Rata-rata: ${st.avg}  ·  Tuntas: ${st.passed}/${st.count} (${st.passPct}%)`
    );

    const sorted = [...rows].sort(
      (a, b) => a.studentName.localeCompare(b.studentName) || a.materialTopic.localeCompare(b.materialTopic)
    );

    autoTable(doc, {
      startY: 35,
      margin: { left: marginX, right: marginX, bottom: 20 },
      head: [['No', 'NISN', 'Nama Murid', 'Materi', 'Asesmen', 'Poin', 'Nilai', 'Status']],
      body: sorted.map((s, idx) => [
        idx + 1,
        s.nisn,
        s.studentName,
        s.materialTopic,
        s.assessmentTitle,
        `${s.earnedPoints}/${s.maxPoints}`,
        s.score,
        s.passed ? 'Tuntas' : 'Remedial',
      ]),
      theme: 'grid',
      headStyles: { fillColor: [23, 105, 255], textColor: 255, fontSize: 8, halign: 'center' },
      bodyStyles: { fontSize: 8, textColor: [20, 43, 74] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 9 },
        1: { halign: 'center', cellWidth: 23 },
        5: { halign: 'center', cellWidth: 16 },
        6: { halign: 'center', cellWidth: 13, fontStyle: 'bold' },
        7: { halign: 'center', cellWidth: 19, fontStyle: 'bold' },
      },
      alternateRowStyles: { fillColor: [245, 248, 252] },
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 7) {
          const val = String(hookData.cell.raw || '');
          hookData.cell.styles.textColor = val === 'Tuntas' ? [27, 116, 64] : [192, 43, 72];
        }
      },
    });
  });

  // Detailed pages PER MATERI
  byMaterial.forEach(([topic, rows]) => {
    doc.addPage();
    const st = computeStats(rows);
    drawHeader(
      `Rekap Hasil Per Materi — ${topic}`,
      `Peserta: ${st.count}  ·  Rata-rata: ${st.avg}  ·  Tuntas: ${st.passed}/${st.count} (${st.passPct}%)`
    );

    const sorted = [...rows].sort(
      (a, b) => a.grade.localeCompare(b.grade) || a.studentName.localeCompare(b.studentName)
    );

    autoTable(doc, {
      startY: 35,
      margin: { left: marginX, right: marginX, bottom: 20 },
      head: [['No', 'NISN', 'Nama Murid', 'Kelas', 'Asesmen', 'Durasi', 'Nilai', 'Status']],
      body: sorted.map((s, idx) => [
        idx + 1,
        s.nisn,
        s.studentName,
        s.grade,
        s.assessmentTitle,
        formatDuration(s.durationSeconds),
        s.score,
        s.passed ? 'Tuntas' : 'Remedial',
      ]),
      theme: 'grid',
      headStyles: { fillColor: [20, 43, 74], textColor: 255, fontSize: 8, halign: 'center' },
      bodyStyles: { fontSize: 8, textColor: [20, 43, 74] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 9 },
        1: { halign: 'center', cellWidth: 23 },
        3: { halign: 'center', cellWidth: 16 },
        5: { halign: 'center', cellWidth: 18 },
        6: { halign: 'center', cellWidth: 13, fontStyle: 'bold' },
        7: { halign: 'center', cellWidth: 19, fontStyle: 'bold' },
      },
      alternateRowStyles: { fillColor: [245, 248, 252] },
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 7) {
          const val = String(hookData.cell.raw || '');
          hookData.cell.styles.textColor = val === 'Tuntas' ? [27, 116, 64] : [192, 43, 72];
        }
      },
    });
  });

  // Signature block on last page
  const lastY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 120;
  const sigY = lastY + 14 > pageHeight - 36 ? (() => { doc.addPage(); return 28; })() : lastY + 14;
  const sigX = pageWidth - marginX - 58;
  doc.setTextColor(20, 43, 74);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Mengetahui, ${stamp}`, sigX, sigY);
  doc.text('Guru Mata Pelajaran PJOK', sigX, sigY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(teacherName || 'Tim Guru PJOK', sigX, sigY + 23);
  doc.setLineWidth(0.3);
  doc.line(sigX, sigY + 24, sigX + 54, sigY + 24);

  // Page numbering footer on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 122, 150);
    doc.text(`${siteName} · Dokumen Resmi Hasil Asesmen`, marginX, pageHeight - 7);
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - marginX, pageHeight - 7, { align: 'right' });
  }

  doc.save(`laporan-hasil-asesmen-pjok-${new Date().toISOString().slice(0, 10)}.pdf`);
}

/* ============================================================
 * TEMPLATE DOWNLOAD & UPLOAD SOAL + KUNCI JAWABAN (.xlsx / .docx / .csv)
 * ============================================================ */
export interface ParsedQuestionRow {
  rowNumber: number;
  rawType: string;
  question: AssessmentQuestion;
  keySummary: string;
  valid: boolean;
  error?: string;
}

export function formatQuestionKeySummary(q: AssessmentQuestion): string {
  if (q.type === 'pg') {
    const idx = (q.options || []).findIndex((o) => o.trim() === (q.correctOption || '').trim());
    const letter = idx >= 0 ? String.fromCharCode(65 + idx) : '';
    return letter ? `${letter}. ${q.correctOption || ''}` : q.correctOption || '-';
  }
  if (q.type === 'pg_kompleks') {
    const correct = q.correctOptions || [];
    if (correct.length === 0) return '-';
    return correct
      .map((c) => {
        const idx = (q.options || []).findIndex((o) => o.trim() === c.trim());
        return idx >= 0 ? `${String.fromCharCode(65 + idx)}. ${c}` : c;
      })
      .join(' | ');
  }
  if (q.type === 'benar_salah') {
    return q.correctBoolean ? 'Benar' : 'Salah';
  }
  const pairs = q.pairs || [];
  if (pairs.length === 0) return '-';
  return pairs.map((p) => `${p.left} = ${p.right}`).join(' | ');
}

function buildSampleQuestionRows(): Array<Record<string, string | number>> {
  return [
    {
      No: 1,
      'Tipe Soal': 'PG',
      Poin: 10,
      Pertanyaan: 'Bagian kaki yang paling tepat digunakan untuk mengumpan (passing) pendek mendatar dan akurat dalam sepak bola adalah...',
      'Opsi A': 'Kaki bagian dalam',
      'Opsi B': 'Tumit kaki',
      'Opsi C': 'Ujung jari kaki',
      'Opsi D': 'Lutut',
      'Opsi E': '',
      'Pasangan Menjodohkan': '',
      'Kunci Jawaban': 'A',
      Pembahasan: 'Kaki bagian dalam memiliki bidang sentuh lebar dan datar sehingga arah bola lebih akurat.',
    },
    {
      No: 2,
      'Tipe Soal': 'PG Kompleks',
      Poin: 20,
      Pertanyaan: 'Manakah yang termasuk prinsip menembak (shooting) BEEF dalam permainan bola basket? (Pilih lebih dari satu)',
      'Opsi A': 'Balance (Keseimbangan kaki)',
      'Opsi B': 'Eyes (Fokus ke ring)',
      'Opsi C': 'Bounce (Memantulkan bola keras)',
      'Opsi D': 'Follow-through (Gerak lanjutan pergelangan)',
      'Opsi E': '',
      'Pasangan Menjodohkan': '',
      'Kunci Jawaban': 'A, B, D',
      Pembahasan: 'BEEF terdiri dari Balance, Eyes, Elbow, dan Follow-through.',
    },
    {
      No: 3,
      'Tipe Soal': 'Menjodohkan',
      Poin: 20,
      Pertanyaan: 'Jodohkan istilah teknik dasar bola voli berikut dengan fungsi yang tepat.',
      'Opsi A': '',
      'Opsi B': '',
      'Opsi C': '',
      'Opsi D': '',
      'Opsi E': '',
      'Pasangan Menjodohkan': 'Passing bawah = Menerima servis rendah | Passing atas = Mengumpan bola lambung | Servis = Memulai permainan dari belakang garis',
      'Kunci Jawaban': 'Sesuai Pasangan',
      Pembahasan: 'Setiap teknik dasar bola voli memiliki peran berbeda dalam membangun serangan dan pertahanan.',
    },
    {
      No: 4,
      'Tipe Soal': 'Benar/Salah',
      Poin: 10,
      Pertanyaan: 'Pemanasan dinamis selama 5-10 menit sebelum praktik olahraga membantu menurunkan risiko cedera otot.',
      'Opsi A': '',
      'Opsi B': '',
      'Opsi C': '',
      'Opsi D': '',
      'Opsi E': '',
      'Pasangan Menjodohkan': '',
      'Kunci Jawaban': 'Benar',
      Pembahasan: 'Benar, pemanasan meningkatkan suhu otot dan kesiapan sendi sebelum aktivitas inti.',
    },
  ];
}

function buildQuestionGuideRows() {
  return [
    {
      Kolom: 'Tipe Soal',
      Wajib: 'Wajib',
      Keterangan: 'Isi salah satu: PG, PG Kompleks, Menjodohkan, atau Benar/Salah.',
      Contoh: 'PG / PG Kompleks / Menjodohkan / Benar/Salah',
    },
    {
      Kolom: 'Poin',
      Wajib: 'Opsional',
      Keterangan: 'Bobot nilai angka positif (1–100). Jika kosong, otomatis diisi 10 (PG/BS) atau 20 (PG Kompleks/Menjodohkan).',
      Contoh: '10 atau 20',
    },
    {
      Kolom: 'Pertanyaan',
      Wajib: 'Wajib',
      Keterangan: 'Tulis kalimat pertanyaan atau instruksi soal secara lengkap.',
      Contoh: 'Bagian kaki untuk passing pendek adalah...',
    },
    {
      Kolom: 'Opsi A - Opsi E',
      Wajib: 'Khusus PG / PG Kompleks',
      Keterangan: 'Isi pilihan jawaban. PG minimal 2 opsi; PG Kompleks minimal 3 opsi. Kosongkan untuk Menjodohkan & Benar/Salah.',
      Contoh: 'Opsi A: Kaki bagian dalam',
    },
    {
      Kolom: 'Pasangan Menjodohkan',
      Wajib: 'Khusus Menjodohkan',
      Keterangan: 'Format: Pernyataan = Pasangan. Pisahkan antar pasangan dengan tanda | (garis tegak) atau baris baru (Alt+Enter). Minimal 2 pasangan.',
      Contoh: 'Passing bawah = Menerima bola rendah | Servis = Memulai reli',
    },
    {
      Kolom: 'Kunci Jawaban',
      Wajib: 'Wajib (kecuali Menjodohkan)',
      Keterangan:
        'PG: huruf (A/B/C/D/E) atau teks persis opsi. PG Kompleks: huruf dipisah koma (mis. A, C, D). Benar/Salah: Benar atau Salah (B/S). Menjodohkan: otomatis dari kolom Pasangan Menjodohkan.',
      Contoh: 'A  |  A, B, D  |  Benar  |  Sesuai Pasangan',
    },
    {
      Kolom: 'Pembahasan',
      Wajib: 'Opsional',
      Keterangan: 'Penjelasan singkat kunci jawaban (akan ditampilkan jika opsi Tampilkan Pembahasan diaktifkan).',
      Contoh: 'Kaki bagian dalam menghasilkan umpan akurat.',
    },
  ];
}

export function downloadAssessmentQuestionTemplateExcel() {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(buildSampleQuestionRows());
  ws['!cols'] = [
    { wch: 6 },
    { wch: 15 },
    { wch: 8 },
    { wch: 46 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 18 },
    { wch: 48 },
    { wch: 18 },
    { wch: 38 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Soal');

  const wsGuide = XLSX.utils.json_to_sheet(buildQuestionGuideRows());
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 24 }, { wch: 64 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Pengisian');

  XLSX.writeFile(wb, `template-soal-asesmen-pjok-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportAssessmentQuestionsExcel(assessment: AssessmentItem) {
  const wb = XLSX.utils.book_new();
  const rows = assessment.questions.map((q, idx) => {
    const opts = q.options || [];
    let keyStr = '';
    if (q.type === 'pg') {
      const i = opts.findIndex((o) => o.trim() === (q.correctOption || '').trim());
      keyStr = i >= 0 ? String.fromCharCode(65 + i) : q.correctOption || '';
    } else if (q.type === 'pg_kompleks') {
      keyStr = (q.correctOptions || [])
        .map((c) => {
          const i = opts.findIndex((o) => o.trim() === c.trim());
          return i >= 0 ? String.fromCharCode(65 + i) : c;
        })
        .join(', ');
    } else if (q.type === 'benar_salah') {
      keyStr = q.correctBoolean ? 'Benar' : 'Salah';
    } else {
      keyStr = 'Sesuai Pasangan';
    }

    return {
      No: idx + 1,
      'Tipe Soal':
        q.type === 'pg'
          ? 'PG'
          : q.type === 'pg_kompleks'
            ? 'PG Kompleks'
            : q.type === 'menjodohkan'
              ? 'Menjodohkan'
              : 'Benar/Salah',
      Poin: q.points,
      Pertanyaan: q.prompt,
      'Opsi A': opts[0] || '',
      'Opsi B': opts[1] || '',
      'Opsi C': opts[2] || '',
      'Opsi D': opts[3] || '',
      'Opsi E': opts[4] || '',
      'Pasangan Menjodohkan':
        q.type === 'menjodohkan' ? (q.pairs || []).map((p) => `${p.left} = ${p.right}`).join(' | ') : '',
      'Kunci Jawaban': keyStr,
      Pembahasan: q.explanation || '',
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 6 },
    { wch: 15 },
    { wch: 8 },
    { wch: 46 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 24 },
    { wch: 18 },
    { wch: 48 },
    { wch: 18 },
    { wch: 38 },
  ];
  XLSX.utils.book_append_sheet(wb, ws, 'Template Soal');

  const wsGuide = XLSX.utils.json_to_sheet(buildQuestionGuideRows());
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 24 }, { wch: 64 }, { wch: 42 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Pengisian');

  const safeTitle = assessment.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'asesmen';
  XLSX.writeFile(wb, `soal-kunci-${safeTitle}.xlsx`);
}

export async function downloadAssessmentQuestionTemplateWord(siteName = 'PJOK DIGITAL') {
  const border = {
    top: { style: BorderStyle.SINGLE, size: 4, color: 'DCE6F4' },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: 'DCE6F4' },
    left: { style: BorderStyle.SINGLE, size: 4, color: 'DCE6F4' },
    right: { style: BorderStyle.SINGLE, size: 4, color: 'DCE6F4' },
  };

  const makeHead = (text: string, pct: number) =>
    new TableCell({
      width: { size: pct, type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: '142B4A' },
      borders: border,
      margins: { top: 100, bottom: 100, left: 120, right: 120 },
      children: [
        new Paragraph({
          children: [new TextRun({ text, bold: true, color: 'FFFFFF', size: 18, font: 'Calibri' })],
        }),
      ],
    });

  const makeCell = (text: string, pct: number, shaded = false, bold = false, color = '142B4A') =>
    new TableCell({
      width: { size: pct, type: WidthType.PERCENTAGE },
      shading: shaded ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F5F8FC' } : undefined,
      borders: border,
      margins: { top: 80, bottom: 80, left: 120, right: 120 },
      children: [
        new Paragraph({
          spacing: { line: 260 },
          children: [new TextRun({ text: text || '-', bold, color, size: 18, font: 'Calibri' })],
        }),
      ],
    });

  const samples = buildSampleQuestionRows();
  const sampleTableRows = [
    new TableRow({
      children: [
        makeHead('No', 5),
        makeHead('Tipe & Poin', 14),
        makeHead('Pertanyaan & Opsi / Pasangan', 46),
        makeHead('Kunci Jawaban', 15),
        makeHead('Pembahasan', 20),
      ],
    }),
    ...samples.map((row, idx) => {
      const shaded = idx % 2 === 1;
      const lines = [String(row.Pertanyaan)];
      if (row['Opsi A']) lines.push(`A. ${row['Opsi A']}`);
      if (row['Opsi B']) lines.push(`B. ${row['Opsi B']}`);
      if (row['Opsi C']) lines.push(`C. ${row['Opsi C']}`);
      if (row['Opsi D']) lines.push(`D. ${row['Opsi D']}`);
      if (row['Opsi E']) lines.push(`E. ${row['Opsi E']}`);
      if (row['Pasangan Menjodohkan']) lines.push(`Pasangan: ${row['Pasangan Menjodohkan']}`);

      return new TableRow({
        children: [
          makeCell(String(row.No), 5, shaded, true),
          makeCell(`${row['Tipe Soal']}\n(${row.Poin} poin)`, 14, shaded, true, '1769FF'),
          makeCell(lines.join('\n'), 46, shaded),
          makeCell(String(row['Kunci Jawaban']), 15, shaded, true, '1D7A44'),
          makeCell(String(row.Pembahasan), 20, shaded),
        ],
      });
    }),
  ];

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({
                text: `TEMPLATE SOAL & KUNCI JAWABAN ASESMEN — ${siteName.toUpperCase()}`,
                bold: true,
                size: 28,
                color: '142B4A',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            spacing: { before: 80, after: 180 },
            children: [
              new TextRun({
                text: 'Gunakan dokumen ini sebagai acuan penyusunan bank soal (Pilihan Ganda, PG Kompleks, Menjodohkan, dan Benar/Salah). Untuk upload otomatis ke sistem Admin CMS, gunakan file Template Excel (.xlsx) atau CSV.',
                size: 20,
                color: '4F6583',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 120, after: 80 },
            children: [
              new TextRun({ text: 'A. Identitas Asesmen', bold: true, size: 22, color: '1769FF', font: 'Calibri' }),
            ],
          }),
          new Paragraph({
            spacing: { after: 160 },
            children: [
              new TextRun({
                text: 'Judul Asesmen: ___________________________\nMateri / Topik: ___________________________\nTarget Kelas: ___________________________\nDurasi (menit): _____   KKM: _____   Token: ________',
                size: 20,
                color: '142B4A',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 80, after: 100 },
            children: [
              new TextRun({ text: 'B. Contoh Format Soal & Kunci Jawaban', bold: true, size: 22, color: '1769FF', font: 'Calibri' }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: sampleTableRows,
          }),
          new Paragraph({
            spacing: { before: 200 },
            children: [
              new TextRun({
                text: 'Catatan Kunci Jawaban: PG = huruf (A–E) atau teks opsi; PG Kompleks = pisahkan huruf dengan koma (mis. A, B, D); Menjodohkan = format "Pernyataan = Pasangan" dipisah tanda |; Benar/Salah = isi "Benar" atau "Salah".',
                italics: true,
                size: 18,
                color: '647A96',
                font: 'Calibri',
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `template-soal-asesmen-pjok-${new Date().toISOString().slice(0, 10)}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function normalizeQuestionType(raw: string): AssessmentQuestionType | null {
  const t = raw.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  if (!t) return null;
  if (t.includes('kompleks') || t === 'pgk' || t === 'pg kompleks' || t === 'pilihan ganda kompleks' || t === 'multi') {
    return 'pg_kompleks';
  }
  if (t.includes('jodoh') || t.includes('match')) return 'menjodohkan';
  if (t.includes('benar') || t.includes('salah') || t === 'bs' || t === 'b/s' || t === 'true false' || t === 'tf') {
    return 'benar_salah';
  }
  if (t === 'pg' || t.includes('pilihan ganda') || t === 'mc' || t === 'mcq' || t.includes('multiple')) {
    return 'pg';
  }
  return null;
}

function resolveOptionByToken(token: string, options: string[]): string | null {
  const clean = token.trim();
  if (!clean) return null;
  // Exact letter match A..F
  const letterMatch = clean.match(/^([A-Fa-f])\.?$/);
  if (letterMatch) {
    const idx = letterMatch[1].toUpperCase().charCodeAt(0) - 65;
    if (idx >= 0 && idx < options.length && options[idx].trim()) {
      return options[idx].trim();
    }
  }
  // Match option text case-insensitively
  const exact = options.find((o) => o.trim().toLowerCase() === clean.toLowerCase());
  return exact ? exact.trim() : null;
}

function parseMatchingPairsText(raw: string, baseId: string): MatchingPair[] {
  if (!raw.trim()) return [];
  const chunks = raw
    .split(/\s*\|\s*|\r?\n|;\s*/)
    .map((c) => c.trim())
    .filter(Boolean);

  const pairs: MatchingPair[] = [];
  chunks.forEach((chunk, idx) => {
    const parts = chunk.split(/\s*(?:<->|↔|=>|->|::|=)\s*/);
    if (parts.length >= 2) {
      const left = parts[0].trim();
      const right = parts.slice(1).join(' = ').trim();
      if (left && right) {
        pairs.push({ id: `${baseId}-p${idx + 1}`, left, right });
      }
    }
  });
  return pairs;
}

export async function parseAssessmentQuestionsFromFile(file: File): Promise<ParsedQuestionRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const preferredSheet =
    workbook.SheetNames.find((name) => name.toLowerCase().includes('soal')) || workbook.SheetNames[0];
  if (!preferredSheet) return [];

  const sheet = workbook.Sheets[preferredSheet];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const results: ParsedQuestionRow[] = [];

  rawRows.forEach((row, index) => {
    const rawType = pickColumn(row, ['tipe soal', 'tipe', 'jenis soal', 'jenis', 'type', 'bentuk soal']);
    const prompt = pickColumn(row, ['pertanyaan', 'soal', 'teks soal', 'pernyataan', 'question', 'prompt']);
    const rawPoints = pickColumn(row, ['poin', 'bobot', 'bobot poin', 'skor', 'nilai', 'points']);
    const rawKey = pickColumn(row, ['kunci jawaban', 'kunci', 'jawaban benar', 'jawaban', 'answer', 'key']);
    const explanation = pickColumn(row, ['pembahasan', 'penjelasan', 'explanation', 'keterangan']);
    const rawPairs = pickColumn(row, ['pasangan menjodohkan', 'pasangan', 'pairs', 'menjodohkan']);

    // Ignore completely blank rows
    if (!rawType && !prompt && !rawKey && !rawPairs) return;

    const qId = `aq-imp-${Date.now()}-${index + 1}-${Math.random().toString(36).slice(2, 5)}`;
    const parsedType = normalizeQuestionType(rawType);
    const rowNumber = index + 2; // Excel row index (header = row 1)

    if (!parsedType) {
      results.push({
        rowNumber,
        rawType: rawType || '(kosong)',
        question: { id: qId, type: 'pg', prompt, points: 10, options: [], correctOption: '', explanation },
        keySummary: rawKey || '-',
        valid: false,
        error: `Tipe soal "${rawType || 'kosong'}" tidak dikenali (gunakan PG, PG Kompleks, Menjodohkan, atau Benar/Salah).`,
      });
      return;
    }

    if (!prompt.trim()) {
      results.push({
        rowNumber,
        rawType,
        question: { id: qId, type: parsedType, prompt: '', points: 10, explanation },
        keySummary: rawKey || '-',
        valid: false,
        error: 'Kolom Pertanyaan tidak boleh kosong.',
      });
      return;
    }

    const defaultPts = parsedType === 'pg_kompleks' || parsedType === 'menjodohkan' ? 20 : 10;
    const ptsNum = Number(rawPoints);
    const points = Number.isFinite(ptsNum) && ptsNum > 0 ? Math.min(100, Math.round(ptsNum)) : defaultPts;

    const collectedOpts = [
      pickColumn(row, ['opsi a', 'pilihan a', 'a']),
      pickColumn(row, ['opsi b', 'pilihan b', 'b']),
      pickColumn(row, ['opsi c', 'pilihan c', 'c']),
      pickColumn(row, ['opsi d', 'pilihan d', 'd']),
      pickColumn(row, ['opsi e', 'pilihan e', 'e']),
      pickColumn(row, ['opsi f', 'pilihan f', 'f']),
    ];

    if (parsedType === 'pg') {
      const cleanOpts = collectedOpts.map((o) => o.trim()).filter(Boolean);
      // Keep index mapping from A..F even if middle option is empty
      const resolved = resolveOptionByToken(rawKey, collectedOpts);
      const fallbackByClean = resolved || resolveOptionByToken(rawKey, cleanOpts);

      const q: AssessmentQuestion = {
        id: qId,
        type: 'pg',
        prompt: prompt.trim(),
        points,
        options: cleanOpts,
        correctOption: fallbackByClean || '',
        explanation: explanation.trim(),
      };

      let error: string | undefined;
      if (cleanOpts.length < 2) error = 'Pilihan Ganda minimal memiliki 2 opsi (Opsi A–E).';
      else if (!rawKey) error = 'Kunci Jawaban PG kosong (isi A/B/C/D/E atau teks opsi).';
      else if (!q.correctOption) error = `Kunci Jawaban "${rawKey}" tidak cocok dengan opsi mana pun.`;

      results.push({
        rowNumber,
        rawType,
        question: q,
        keySummary: error ? rawKey || '-' : formatQuestionKeySummary(q),
        valid: !error,
        error,
      });
      return;
    }

    if (parsedType === 'pg_kompleks') {
      const cleanOpts = collectedOpts.map((o) => o.trim()).filter(Boolean);
      const keyTokens = rawKey
        .split(/\s*[,;|]\s*/)
        .map((t) => t.trim())
        .filter(Boolean);
      const resolvedSet = new Set<string>();
      const unmatched: string[] = [];
      keyTokens.forEach((tok) => {
        const hit = resolveOptionByToken(tok, collectedOpts) || resolveOptionByToken(tok, cleanOpts);
        if (hit) resolvedSet.add(hit);
        else unmatched.push(tok);
      });

      const q: AssessmentQuestion = {
        id: qId,
        type: 'pg_kompleks',
        prompt: prompt.trim(),
        points,
        options: cleanOpts,
        correctOptions: Array.from(resolvedSet),
        explanation: explanation.trim(),
      };

      let error: string | undefined;
      if (cleanOpts.length < 3) error = 'PG Kompleks minimal memiliki 3 opsi jawaban.';
      else if (resolvedSet.size < 1) error = `Kunci Jawaban "${rawKey || 'kosong'}" tidak cocok dengan opsi.`;
      else if (unmatched.length > 0) error = `Kunci "${unmatched.join(', ')}" tidak ditemukan pada opsi.`;

      results.push({
        rowNumber,
        rawType,
        question: q,
        keySummary: error ? rawKey || '-' : formatQuestionKeySummary(q),
        valid: !error,
        error,
      });
      return;
    }

    if (parsedType === 'menjodohkan') {
      const pairSource = rawPairs || rawKey;
      const pairs = parseMatchingPairsText(pairSource, qId);
      const q: AssessmentQuestion = {
        id: qId,
        type: 'menjodohkan',
        prompt: prompt.trim(),
        points,
        pairs,
        explanation: explanation.trim(),
      };
      const error =
        pairs.length < 2
          ? 'Minimal 2 pasangan. Gunakan format: Pernyataan = Pasangan | Pernyataan 2 = Pasangan 2.'
          : undefined;
      results.push({
        rowNumber,
        rawType,
        question: q,
        keySummary: error ? pairSource || '-' : formatQuestionKeySummary(q),
        valid: !error,
        error,
      });
      return;
    }

    // benar_salah
    const keyLower = rawKey.trim().toLowerCase();
    let boolVal: boolean | null = null;
    if (['benar', 'b', 'true', 't', 'ya', 'yes', '1'].includes(keyLower)) boolVal = true;
    else if (['salah', 's', 'false', 'f', 'tidak', 'no', '0'].includes(keyLower)) boolVal = false;

    const q: AssessmentQuestion = {
      id: qId,
      type: 'benar_salah',
      prompt: prompt.trim(),
      points,
      correctBoolean: boolVal ?? true,
      explanation: explanation.trim(),
    };
    const error = boolVal === null ? `Kunci Benar/Salah "${rawKey || 'kosong'}" tidak dikenali (isi Benar atau Salah).` : undefined;
    results.push({
      rowNumber,
      rawType,
      question: q,
      keySummary: error ? rawKey || '-' : formatQuestionKeySummary(q),
      valid: !error,
      error,
    });
  });

  return results;
}
