import type { ChatMessage, QuizQuestion } from '../types/pjok';

export interface AiChatResponse {
  reply: string;
  source: 'gemini' | 'simulation';
}

export interface AiSummaryResult {
  summary: string;
  keyPoints: string[];
  practiceTip: string;
  reflectionQuestion: string;
}

export interface AiQuizDraft {
  title: string;
  description: string;
  questions: Array<{
    type: string;
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
    difficulty: string;
  }>;
}

export interface AiNewsDraft {
  title: string;
  summary: string;
  content: string;
  readMinutes: number;
}

export async function checkAiHealth(): Promise<boolean> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data.aiConfigured);
  } catch {
    return false;
  }
}

export async function sendAiChat(payload: {
  message: string;
  mode: 'learning' | 'science' | 'material';
  context?: string;
  history?: ChatMessage[];
}): Promise<AiChatResponse> {
  const res = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: payload.message,
      mode: payload.mode,
      context: payload.context || '',
      history: (payload.history || []).slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      })),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Gagal menghubungi Asisten AI.') as Error & {
      code?: string;
    };
    err.code = data.code || 'AI_ERROR';
    throw err;
  }
  return { reply: data.reply, source: 'gemini' };
}

export async function summarizeMaterialWithAi(title: string, content: string): Promise<AiSummaryResult> {
  const res = await fetch('/api/ai/summarize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, content }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Gagal membuat rangkuman AI.') as Error & { code?: string };
    err.code = data.code || 'AI_ERROR';
    throw err;
  }
  return data.result as AiSummaryResult;
}

export async function generateQuizWithAi(payload: {
  topic: string;
  grade: string;
  count: number;
  difficulty: string;
  objective: string;
  questionTypes: string[];
}): Promise<AiQuizDraft> {
  const res = await fetch('/api/ai/generate-quiz', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Gagal membuat draf kuis AI.') as Error & { code?: string };
    err.code = data.code || 'AI_ERROR';
    throw err;
  }
  return data.result as AiQuizDraft;
}

export async function generateNewsWithAi(payload: {
  topic: string;
  category: string;
  tone?: string;
}): Promise<AiNewsDraft> {
  const res = await fetch('/api/ai/generate-news', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || 'Gagal membuat draf berita AI.') as Error & { code?: string };
    err.code = data.code || 'AI_ERROR';
    throw err;
  }
  return data.result as AiNewsDraft;
}

/**
 * Explicitly labeled educational simulation fallback when live Gemini API key is not configured.
 * Never masquerades as a live Gemini response.
 */
export function buildSimulatedReply(message: string, mode: 'learning' | 'science' | 'material'): string {
  const q = message.toLowerCase();
  if (q.includes('passing') || q.includes('sepak bola')) {
    return (
      '[Mode Simulasi Edukatif]\n\n' +
      'Teknik **passing kaki bagian dalam** cocok untuk umpan pendek yang akurat:\n' +
      '- Letakkan kaki tumpu di samping bola mengarah ke target.\n' +
      '- Tarik kaki penendang ke belakang dengan pergelangan kaki dikunci.\n' +
      '- Ayunkan ke depan dan kenai bagian tengah bola dengan sisi dalam kaki.\n' +
      '- Lanjutkan gerakan ikut (follow-through) agar arah bola stabil.\n\n' +
      'Tips aman: lakukan pemanasan pergelangan kaki dan paha selama 5–8 menit sebelum latihan.'
    );
  }
  if (q.includes('fitt')) {
    return (
      '[Mode Simulasi Edukatif]\n\n' +
      'Prinsip **FITT** membantu kita menyusun latihan kebugaran secara bertahap:\n' +
      '- **Frequency (Frekuensi):** Seberapa sering berlatih per minggu (contoh: 3–5 kali).\n' +
      '- **Intensity (Intensitas):** Seberapa berat latihan (ringan, sedang, hingga cukup menantang).\n' +
      '- **Time (Durasi):** Lama sesi latihan (contoh: 30–45 menit).\n' +
      '- **Type (Jenis):** Aktivitas yang dipilih (jogging, bersepeda, senam, permainan bola).\n\n' +
      'Ingat, tubuh butuh waktu istirahat agar berkembang lebih baik!'
    );
  }
  if (q.includes('kekuatan') && q.includes('daya tahan')) {
    return (
      '[Mode Simulasi Edukatif]\n\n' +
      '**Kekuatan otot** adalah kemampuan otot mengerahkan gaya maksimal dalam satu usaha singkat (misal mendorong beban berat sekali).\n\n' +
      '**Daya tahan otot** adalah kemampuan otot bekerja berulang-ulang dalam waktu lebih lama tanpa cepat lelah (misal melakukan push-up atau squat berulang dengan teknik benar).'
    );
  }
  if (q.includes('pemanasan') || q.includes('warm')) {
    return (
      '[Mode Simulasi Edukatif]\n\n' +
      'Manfaat **pemanasan** sebelum berolahraga:\n' +
      '- Meningkatkan suhu tubuh dan aliran darah ke otot.\n' +
      '- Mempersiapkan sendi agar lebih lentur saat bergerak.\n' +
      '- Membantu menurunkan risiko terkilir atau otot tegang.\n' +
      '- Meningkatkan fokus mental sebelum masuk ke permainan inti.\n\n' +
      'Cukup lakukan 5–10 menit jogging ringan diikuti peregangan dinamis.'
    );
  }
  if (mode === 'science') {
    return (
      '[Mode Simulasi Edukatif — Sport Science]\n\n' +
      'Untuk memahami konsep ini secara ilmiah di tingkat SMP, perhatikan tiga hal utama: **energi**, **gerakan (biomekanika)**, dan **pemulihan**. ' +
      'Kamu juga bisa mencoba kalkulator zona latihan, kecepatan rata-rata, dan panduan FITT di halaman Sport Science Lab!\n\n' +
      'Catatan: untuk pertanyaan cedera atau kondisi kesehatan khusus, selalu konsultasikan dengan guru PJOK, UKS, atau tenaga kesehatan.'
    );
  }
  return (
    '[Mode Simulasi Edukatif]\n\n' +
    'Pertanyaan yang bagus! Untuk mempelajari topik "' +
    message.slice(0, 80) +
    '", cobalah mulai dari tiga langkah:\n' +
    '- Pahami tujuan dan konsep dasarnya di menu **Materi**.\n' +
    '- Praktikkan tahapan gerakan dengan tempo pelan terlebih dahulu bersama teman atau guru.\n' +
    '- Uji pemahamanmu lewat **Kuis** interaktif untuk mendapat umpan balik instan.\n\n' +
    'Jika kunci Gemini API dikonfigurasi di server, mode AI langsung akan menjawab pertanyaan secara lebih spesifik dan mendalam.'
  );
}

export function normalizeGeneratedQuestions(raw: AiQuizDraft['questions']): QuizQuestion[] {
  return raw.slice(0, 15).map((q, idx) => {
    const validType = ['multiple_choice', 'true_false', 'short_answer', 'case_based'].includes(q.type)
      ? (q.type as QuizQuestion['type'])
      : 'multiple_choice';
    const validDiff = ['Mudah', 'Sedang', 'Menantang'].includes(q.difficulty)
      ? (q.difficulty as QuizQuestion['difficulty'])
      : 'Sedang';
    return {
      id: `ai-q-${Date.now()}-${idx}`,
      type: validType,
      prompt: String(q.prompt || '').slice(0, 500),
      options: Array.isArray(q.options) && q.options.length > 0 ? q.options.map(String) : ['Benar', 'Salah'],
      correctAnswer: String(q.correctAnswer || ''),
      explanation: String(q.explanation || 'Perhatikan kembali konsep dasar dan tahapan teknik materi ini.'),
      difficulty: validDiff,
    };
  });
}
