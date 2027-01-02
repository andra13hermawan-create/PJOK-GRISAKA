import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '5mb' }));

// --- Secure Data Directory Setup ---
const DATA_DIR = path.resolve(__dirname, 'data');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
const CMS_STORE_FILE = path.resolve(DATA_DIR, 'cms-store.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

function safeDataPath(filePath: string): string {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  return resolved;
}

function atomicWriteJson(filePath: string, payload: unknown): void {
  ensureDataDir();
  const target = safeDataPath(filePath);
  const tmp = safeDataPath(`${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, target);
}

function readJsonFile<T>(filePath: string, fallback: T): T {
  try {
    const target = safeDataPath(filePath);
    if (!fs.existsSync(target)) return fallback;
    const raw = fs.readFileSync(target, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// --- Admin Authentication (scrypt + HMAC-SHA256 Bearer Session in Memory) ---
interface StoredAdminAuth {
  username: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface AdminSessionPayload {
  sub: string;
  role: 'super_admin';
  jti: string;
  exp: number;
}

const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const revokedTokens = new Set<string>();
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getEnvAdminCreds(): { username: string; password: string } | null {
  const password = (process.env.ADMIN_PASSWORD || '').trim();
  if (!password) return null;
  const username = (process.env.ADMIN_USERNAME || 'admin').trim() || 'admin';
  return { username, password };
}

function getStoredAdminAuth(): StoredAdminAuth | null {
  const data = readJsonFile<StoredAdminAuth | null>(ADMIN_AUTH_FILE, null);
  if (data && data.username && data.salt && data.hash) return data;
  return null;
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const s = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, s, 64).toString('hex');
  return { salt: s, hash: derived };
}

function safeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPasswordAgainstHash(password: string, stored: StoredAdminAuth): boolean {
  const candidate = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function signAdminToken(username: string): string {
  const payload: AdminSessionPayload = {
    sub: username,
    role: 'super_admin',
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAdminToken(token: string | null): AdminSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  if (!safeEqualString(sig, expectedSig)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminSessionPayload;
    if (!payload.sub || !payload.jti || !payload.exp || Date.now() > payload.exp) return null;
    if (revokedTokens.has(payload.jti)) return null;
    return payload;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) return true;
  return entry.count < 12;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(ip: string): void {
  failedAttempts.delete(ip);
}

interface AuthedRequest extends Request {
  adminSession?: AdminSessionPayload;
}

function requireAdminToken(req: AuthedRequest, res: Response, next: NextFunction): void {
  const session = verifyAdminToken(extractBearerToken(req));
  if (!session) {
    res.status(401).json({ code: 'UNAUTHORIZED', message: 'Sesi admin tidak valid atau sudah berakhir. Silakan login kembali.' });
    return;
  }
  req.adminSession = session;
  next();
}

// --- CMS Persistent Store (server-side JSON, synced seamlessly with frontend) ---
const ALLOWED_COLLECTIONS = new Set([
  'categories',
  'materials',
  'quizzes',
  'news',
  'extracurriculars',
  'sportScience',
  'notifications',
  'trainingPlans',
  'students',
  'assessments',
  'assessmentSubmissions',
  'registrations',
  'fitnessAssessments',
]);

const PRIVATE_COLLECTIONS = new Set([
  'students',
  'assessmentSubmissions',
  'registrations',
  'fitnessAssessments',
]);

const ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;

interface CmsStoreData {
  siteSettings: Record<string, unknown> | null;
  deletedSeedIds: string[];
  collections: Record<string, Record<string, Record<string, unknown>>>;
}

function getEmptyCmsStore(): CmsStoreData {
  return {
    siteSettings: null,
    deletedSeedIds: [],
    collections: {},
  };
}

function readCmsStore(): CmsStoreData {
  const data = readJsonFile<Partial<CmsStoreData>>(CMS_STORE_FILE, getEmptyCmsStore());
  return {
    siteSettings: data.siteSettings && typeof data.siteSettings === 'object' ? data.siteSettings : null,
    deletedSeedIds: Array.isArray(data.deletedSeedIds) ? data.deletedSeedIds.filter((s) => typeof s === 'string') : [],
    collections: data.collections && typeof data.collections === 'object' ? data.collections : {},
  };
}

function saveCmsStore(store: CmsStoreData): void {
  atomicWriteJson(CMS_STORE_FILE, store);
}

function stripDangerousKeys(obj: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    clean[key] = value;
  }
  return clean;
}

// --- Admin Auth Endpoints ---
app.get('/api/admin/auth/status', (_req, res) => {
  const envCreds = getEnvAdminCreds();
  const stored = getStoredAdminAuth();
  res.json({
    envManaged: Boolean(envCreds),
    needsSetup: !envCreds && !stored,
    configured: Boolean(envCreds || stored),
    hintUsername: envCreds ? envCreds.username : stored ? undefined : 'admin',
  });
});

app.post('/api/admin/auth/setup', (req, res) => {
  const envCreds = getEnvAdminCreds();
  const existing = getStoredAdminAuth();
  if (envCreds || existing) {
    res.status(409).json({
      code: 'ALREADY_CONFIGURED',
      message: 'Akun admin sudah dikonfigurasi. Silakan masuk menggunakan username dan password yang sudah dibuat.',
    });
    return;
  }

  const { username, password } = req.body ?? {};
  const cleanUser = typeof username === 'string' ? username.trim() : '';
  const cleanPass = typeof password === 'string' ? password : '';

  if (cleanUser.length < 3 || cleanUser.length > 40 || !/^[a-zA-Z0-9._@-]+$/.test(cleanUser)) {
    res.status(400).json({
      code: 'INVALID_USERNAME',
      message: 'Username harus 3–40 karakter (huruf, angka, titik, underscore, strip, atau @).',
    });
    return;
  }
  if (cleanPass.length < 6 || cleanPass.length > 128) {
    res.status(400).json({
      code: 'INVALID_PASSWORD',
      message: 'Password minimal 6 karakter.',
    });
    return;
  }

  const { salt, hash } = hashPassword(cleanPass);
  const record: StoredAdminAuth = {
    username: cleanUser,
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
  atomicWriteJson(ADMIN_AUTH_FILE, record);

  const token = signAdminToken(cleanUser);
  res.status(201).json({
    token,
    username: cleanUser,
    role: 'super_admin',
    envManaged: false,
  });
});

app.post('/api/admin/auth/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({
      code: 'TOO_MANY_ATTEMPTS',
      message: 'Terlalu banyak percobaan login gagal. Coba lagi dalam beberapa menit.',
    });
    return;
  }

  const { username, password } = req.body ?? {};
  const cleanUser = typeof username === 'string' ? username.trim() : '';
  const cleanPass = typeof password === 'string' ? password : '';

  if (!cleanUser || !cleanPass) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'Username dan password wajib diisi.' });
    return;
  }

  const envCreds = getEnvAdminCreds();
  if (envCreds) {
    const userOk = safeEqualString(cleanUser.toLowerCase(), envCreds.username.toLowerCase());
    const passOk = safeEqualString(cleanPass, envCreds.password);
    if (!userOk || !passOk) {
      recordFailedAttempt(ip);
      res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Username atau password salah.' });
      return;
    }
    clearFailedAttempts(ip);
    const token = signAdminToken(envCreds.username);
    res.json({ token, username: envCreds.username, role: 'super_admin', envManaged: true });
    return;
  }

  const stored = getStoredAdminAuth();
  if (!stored) {
    res.status(409).json({
      code: 'NEEDS_SETUP',
      message: 'Akun admin belum dibuat. Silakan buat akun admin pertama terlebih dahulu.',
    });
    return;
  }

  const userOk = safeEqualString(cleanUser.toLowerCase(), stored.username.toLowerCase());
  const passOk = verifyPasswordAgainstHash(cleanPass, stored);
  if (!userOk || !passOk) {
    recordFailedAttempt(ip);
    res.status(401).json({ code: 'INVALID_CREDENTIALS', message: 'Username atau password salah.' });
    return;
  }

  clearFailedAttempts(ip);
  const token = signAdminToken(stored.username);
  res.json({ token, username: stored.username, role: 'super_admin', envManaged: false });
});

app.get('/api/admin/auth/me', requireAdminToken, (req: AuthedRequest, res) => {
  res.json({
    username: req.adminSession!.sub,
    role: 'super_admin',
    envManaged: Boolean(getEnvAdminCreds()),
  });
});

app.post('/api/admin/auth/change-credentials', requireAdminToken, (req: AuthedRequest, res) => {
  if (getEnvAdminCreds()) {
    res.status(400).json({
      code: 'ENV_MANAGED',
      message: 'Akun admin dikelola oleh environment variable ADMIN_PASSWORD di server. Ubah melalui panel Settings > Secrets untuk mengganti password.',
    });
    return;
  }

  const stored = getStoredAdminAuth();
  if (!stored) {
    res.status(404).json({ code: 'NOT_FOUND', message: 'Data akun admin tidak ditemukan.' });
    return;
  }

  const { currentPassword, newUsername, newPassword } = req.body ?? {};
  const currPass = typeof currentPassword === 'string' ? currentPassword : '';
  const nextUser = typeof newUsername === 'string' && newUsername.trim() ? newUsername.trim() : stored.username;
  const nextPass = typeof newPassword === 'string' ? newPassword : '';

  if (!currPass || !verifyPasswordAgainstHash(currPass, stored)) {
    res.status(401).json({ code: 'INVALID_PASSWORD', message: 'Password saat ini tidak sesuai.' });
    return;
  }
  if (nextUser.length < 3 || nextUser.length > 40 || !/^[a-zA-Z0-9._@-]+$/.test(nextUser)) {
    res.status(400).json({
      code: 'INVALID_USERNAME',
      message: 'Username baru harus 3–40 karakter (huruf, angka, titik, underscore, strip, atau @).',
    });
    return;
  }
  if (nextPass && (nextPass.length < 6 || nextPass.length > 128)) {
    res.status(400).json({
      code: 'INVALID_PASSWORD',
      message: 'Password baru minimal 6 karakter.',
    });
    return;
  }

  const updated: StoredAdminAuth = nextPass
    ? {
        username: nextUser,
        ...hashPassword(nextPass),
        updatedAt: new Date().toISOString(),
      }
    : {
        ...stored,
        username: nextUser,
        updatedAt: new Date().toISOString(),
      };

  atomicWriteJson(ADMIN_AUTH_FILE, updated);
  if (req.adminSession) {
    revokedTokens.add(req.adminSession.jti);
  }
  const token = signAdminToken(updated.username);
  res.json({
    token,
    username: updated.username,
    role: 'super_admin',
    message: nextPass
      ? 'Username dan password admin berhasil diperbarui.'
      : 'Username admin berhasil diperbarui.',
  });
});

app.post('/api/admin/auth/logout', (req, res) => {
  const session = verifyAdminToken(extractBearerToken(req));
  if (session) {
    revokedTokens.add(session.jti);
  }
  res.json({ ok: true });
});

// --- CMS API Endpoints ---
app.get('/api/cms/data', (req, res) => {
  const isAdmin = Boolean(verifyAdminToken(extractBearerToken(req)));
  const store = readCmsStore();
  const outCollections: Record<string, Record<string, unknown>[]> = {};

  for (const name of ALLOWED_COLLECTIONS) {
    const map = store.collections[name] || {};
    const items = Object.values(map);
    if (PRIVATE_COLLECTIONS.has(name)) {
      if (isAdmin) outCollections[name] = items;
      continue;
    }
    if (isAdmin) {
      outCollections[name] = items;
    } else if (name === 'notifications') {
      outCollections[name] = items.filter((it) => it.isGlobal !== false);
    } else if (name === 'trainingPlans') {
      outCollections[name] = items.filter((it) => it.isTemplate === true);
    } else if (
      name === 'materials' ||
      name === 'quizzes' ||
      name === 'news' ||
      name === 'extracurriculars' ||
      name === 'sportScience' ||
      name === 'assessments'
    ) {
      outCollections[name] = items.filter((it) => it.status !== 'draft');
    } else {
      outCollections[name] = items;
    }
  }

  const studentItems = Object.values(store.collections.students || {});
  const availableStudentGrades = Array.from(
    new Set(
      studentItems
        .filter((s) => s.status !== 'nonaktif' && typeof s.grade === 'string' && s.grade.trim())
        .map((s) => String(s.grade).trim()),
    ),
  ).sort();

  res.json({
    siteSettings: store.siteSettings,
    deletedSeedIds: store.deletedSeedIds,
    collections: outCollections,
    availableStudentGrades,
    isAdmin,
  });
});

app.put('/api/cms/site-settings', requireAdminToken, (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'Payload pengaturan tidak valid.' });
    return;
  }
  const clean = stripDangerousKeys(body as Record<string, unknown>);
  clean.updatedAt = new Date().toISOString();
  const store = readCmsStore();
  store.siteSettings = clean;
  saveCmsStore(store);
  res.json({ siteSettings: clean });
});

app.put('/api/cms/:collection/:id', requireAdminToken, (req, res) => {
  const { collection: col, id } = req.params;
  if (!ALLOWED_COLLECTIONS.has(col)) {
    res.status(400).json({ code: 'INVALID_COLLECTION', message: 'Koleksi tidak diizinkan.' });
    return;
  }
  if (!ID_PATTERN.test(id)) {
    res.status(400).json({ code: 'INVALID_ID', message: 'ID dokumen tidak valid.' });
    return;
  }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'Payload dokumen tidak valid.' });
    return;
  }

  const store = readCmsStore();
  if (!store.collections[col]) store.collections[col] = {};
  const existing = store.collections[col][id] || {};
  const clean = stripDangerousKeys(req.body as Record<string, unknown>);
  const record: Record<string, unknown> = {
    ...existing,
    ...clean,
    id,
    updatedAt: new Date().toISOString(),
  };
  if (!record.createdAt) {
    record.createdAt = new Date().toISOString();
  }
  store.collections[col][id] = record;
  store.deletedSeedIds = store.deletedSeedIds.filter((d) => d !== id);
  saveCmsStore(store);
  res.json({ item: record });
});

app.delete('/api/cms/:collection/:id', requireAdminToken, (req, res) => {
  const { collection: col, id } = req.params;
  if (!ALLOWED_COLLECTIONS.has(col)) {
    res.status(400).json({ code: 'INVALID_COLLECTION', message: 'Koleksi tidak diizinkan.' });
    return;
  }
  if (!ID_PATTERN.test(id)) {
    res.status(400).json({ code: 'INVALID_ID', message: 'ID dokumen tidak valid.' });
    return;
  }

  const store = readCmsStore();
  if (store.collections[col]) {
    delete store.collections[col][id];
  }
  if (!store.deletedSeedIds.includes(id)) {
    store.deletedSeedIds.push(id);
  }
  saveCmsStore(store);
  res.json({ ok: true, id });
});

app.post('/api/cms/students/bulk', requireAdminToken, (req, res) => {
  const items = req.body?.items;
  if (!Array.isArray(items) || items.length === 0 || items.length > 500) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'Daftar murid harus berupa array 1–500 item.' });
    return;
  }
  const store = readCmsStore();
  if (!store.collections.students) store.collections.students = {};
  let count = 0;
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const rec = stripDangerousKeys(raw as Record<string, unknown>);
    const id = typeof rec.id === 'string' && ID_PATTERN.test(rec.id) ? rec.id : `std-${Date.now()}-${count}`;
    store.collections.students[id] = {
      ...rec,
      id,
      updatedAt: new Date().toISOString(),
      createdAt: rec.createdAt || new Date().toISOString(),
    };
    store.deletedSeedIds = store.deletedSeedIds.filter((d) => d !== id);
    count += 1;
  }
  saveCmsStore(store);
  res.json({ ok: true, count });
});

app.post('/api/cms/student-lookup', (req, res) => {
  const { identifier, grade } = req.body ?? {};
  const q = typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';
  const g = typeof grade === 'string' ? grade.trim().toLowerCase() : '';
  if (!q || !g) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'NISN/Nama dan kelas wajib diisi.' });
    return;
  }
  const store = readCmsStore();
  const list = Object.values(store.collections.students || {});
  const matched = list.find(
    (s) =>
      s.status !== 'nonaktif' &&
      String(s.grade || '').trim().toLowerCase() === g &&
      (String(s.nisn || '').trim().toLowerCase() === q ||
        String(s.fullName || '').trim().toLowerCase() === q),
  );
  res.json({ student: matched || null, hasServerStudents: list.length > 0 });
});

app.post('/api/cms/student-submissions/check', (req, res) => {
  const { assessmentId, studentId } = req.body ?? {};
  if (
    typeof assessmentId !== 'string' ||
    typeof studentId !== 'string' ||
    !ID_PATTERN.test(assessmentId) ||
    !ID_PATTERN.test(studentId)
  ) {
    res.json({ submitted: false, submission: null });
    return;
  }
  const store = readCmsStore();
  const docId = `sub-${assessmentId}-${studentId}`.slice(0, 128);
  const sub = store.collections.assessmentSubmissions?.[docId] || null;
  res.json({ submitted: Boolean(sub), submission: sub });
});

app.post('/api/cms/submissions', (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'Data jawaban asesmen tidak valid.' });
    return;
  }
  const clean = stripDangerousKeys(body as Record<string, unknown>);
  const assessmentId = String(clean.assessmentId || '');
  const studentId = String(clean.studentId || '');
  if (!ID_PATTERN.test(assessmentId) || !ID_PATTERN.test(studentId)) {
    res.status(400).json({ code: 'INVALID_ID', message: 'ID asesmen atau murid tidak valid.' });
    return;
  }
  const docId = `sub-${assessmentId}-${studentId}`.slice(0, 128);
  const store = readCmsStore();
  if (!store.collections.assessmentSubmissions) store.collections.assessmentSubmissions = {};
  const record: Record<string, unknown> = {
    ...clean,
    id: docId,
    createdAt: new Date().toISOString(),
  };
  store.collections.assessmentSubmissions[docId] = record;
  saveCmsStore(store);
  res.status(201).json({ submission: record });
});

// --- Shared Gemini Client Utility (server-side only) ---
function getGeminiApiKey(): string | null {
  const raw = (process.env.GEMINI_API_KEY || '').trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') return null;
  return raw;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const DEFAULT_MODEL = 'gemini-helium';

const BASE_SYSTEM_INSTRUCTION = `
Kamu adalah Asisten AI Edukasi PJOK DIGITAL untuk peserta didik Sekolah Menengah Pertama (SMP) di Indonesia (usia 12–15 tahun).
Aturan penting:
1. Gunakan Bahasa Indonesia yang ramah, komunikatif, memotivasi, jelas, dan mudah dipahami siswa SMP.
2. Sesuaikan penjelasan dengan Kurikulum Merdeka PJOK SMP, nilai sportivitas, disiplin, keselamatan olahraga, dan literasi kebugaran.
3. JANGAN memberikan diagnosis medis, resep obat, diet ketat, atau target penurunan/kenaikan berat badan untuk remaja. Jika siswa menanyakan cedera serius atau keluhan kesehatan medis, sarankan berkonsultasi dengan guru PJOK, UKS, orang tua, atau tenaga kesehatan profesional.
4. Sajikan jawaban terstruktur dengan paragraf singkat dan poin-poin praktis bila perlu.
`.trim();

function extractGeminiError(err: unknown): { status: number; code: string; message: string } {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message: 'Kunci API Gemini belum valid atau tidak memiliki izin. Periksa panel Settings > Secrets.',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      message: 'Kuota layanan AI sedang penuh. Coba lagi beberapa saat lagi.',
    };
  }
  return {
    status: 500,
    code: 'AI_ERROR',
    message: 'Terjadi kendala saat menghubungi layanan AI. Silakan coba lagi.',
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    aiConfigured: Boolean(getGeminiApiKey()),
  });
});

// 1. General AI Chat / Learning Assistant / Sport Science Assistant
app.post('/api/ai/chat', async (req, res) => {
  const { message, mode = 'learning', context = '', history = [] } = req.body ?? {};
  if (typeof message !== 'string' || !message.trim()) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'Pertanyaan tidak boleh kosong.' });
    return;
  }
  if (message.length > 2000) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'Pertanyaan maksimal 2.000 karakter.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'AI_UNAVAILABLE',
      message: 'Kunci Gemini API belum tersedia di server. Periksa panel Settings > Secrets.',
    });
    return;
  }

  const modeNote =
    mode === 'science'
      ? 'Fokuskan jawaban pada konsep Sport Science SMP (fisiologi olahraga, biomekanika sederhana, nutrisi seimbang, prinsip FITT, pemulihan, dan pencegahan cedera) dengan analogi sederhana.'
      : mode === 'material'
        ? `Bantu siswa memahami materi berikut secara sederhana dan berikan contoh gerakan praktis:\n${String(context).slice(0, 2500)}`
        : 'Bantu siswa dan guru dalam pembelajaran PJOK, teknik dasar olahraga, peraturan permainan, dan pola hidup sehat.';

  try {
    const safeHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .filter((item): item is { role: 'user' | 'assistant'; text: string } =>
            Boolean(item) &&
            (item.role === 'user' || item.role === 'assistant') &&
            typeof item.text === 'string' &&
            item.text.trim().length > 0,
          )
      : [];

    const conversationTranscript = safeHistory
      .map((item) => `${item.role === 'user' ? 'Pengguna' : 'Asisten'}: ${item.text.slice(0, 800)}`)
      .join('\n');

    const fullPrompt = conversationTranscript
      ? `${conversationTranscript}\nPengguna: ${message.trim()}`
      : message.trim();

    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      input: fullPrompt,
      system_instruction: `${BASE_SYSTEM_INSTRUCTION}\n\nKonteks mode: ${modeNote}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const text = interaction.output_text?.trim() || 'Maaf, saya belum bisa menyusun jawaban untuk pertanyaan tersebut.';
    res.json({ reply: text, source: 'gemini' });
  } catch (err) {
    console.error('AI chat error:', err);
    const parsed = extractGeminiError(err);
    res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
  }
});

// 2. AI Material Summarizer
app.post('/api/ai/summarize', async (req, res) => {
  const { title, content } = req.body ?? {};
  if (typeof title !== 'string' || typeof content !== 'string' || !content.trim()) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'Judul dan isi materi wajib dikirim.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'AI_UNAVAILABLE',
      message: 'Kunci Gemini API belum tersedia di server. Periksa panel Settings > Secrets.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      input: `Buat rangkuman belajar PJOK SMP untuk materi "${title.slice(0, 160)}".\nIsi materi:\n${content.slice(0, 5000)}`,
      system_instruction: BASE_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'minimal' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string', description: 'Ringkasan inti dalam 2-3 kalimat.' },
            keyPoints: {
              type: 'array',
              items: { type: 'string' },
              description: '3 sampai 5 poin penting yang mudah diingat siswa SMP.',
            },
            practiceTip: { type: 'string', description: 'Satu tips latihan mandiri yang aman di rumah atau sekolah.' },
            reflectionQuestion: { type: 'string', description: 'Satu pertanyaan refleksi singkat untuk siswa.' },
          },
          required: ['summary', 'keyPoints', 'practiceTip', 'reflectionQuestion'],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || '{}';
    res.json({ result: JSON.parse(raw), source: 'gemini' });
  } catch (err) {
    console.error('AI summarize error:', err);
    const parsed = extractGeminiError(err);
    res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
  }
});

// 3. AI Quiz Generator (for teachers/admins)
app.post('/api/ai/generate-quiz', async (req, res) => {
  const {
    topic,
    grade = 'Kelas VIII',
    count = 5,
    difficulty = 'Sedang',
    objective = '',
    questionTypes = ['multiple_choice', 'true_false'],
  } = req.body ?? {};

  if (typeof topic !== 'string' || !topic.trim()) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'Topik materi wajib diisi.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'AI_UNAVAILABLE',
      message: 'Kunci Gemini API belum tersedia di server. Periksa panel Settings > Secrets.',
    });
    return;
  }

  const safeCount = Math.max(2, Math.min(10, Number(count) || 5));

  try {
    const prompt = `Buat ${safeCount} soal kuis PJOK SMP tentang topik "${topic.slice(0, 120)}" untuk ${String(grade).slice(0, 30)}, tingkat kesulitan ${String(difficulty).slice(0, 20)}.
Jenis soal yang digunakan: ${Array.isArray(questionTypes) ? questionTypes.join(', ') : 'multiple_choice'}.
Tujuan pembelajaran: ${String(objective).slice(0, 300) || 'Memahami konsep dasar, teknik, aturan, dan keselamatan.'}
Pastikan setiap soal punya pembahasan singkat yang edukatif dan kunci jawaban yang akurat.`;

    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      input: prompt,
      system_instruction: `${BASE_SYSTEM_INSTRUCTION}\nBerperanlah sebagai spesialis asesmen PJOK SMP yang membantu guru menyusun draf soal bermutu tinggi.`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            description: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string', description: 'Gunakan multiple_choice, true_false, short_answer, atau case_based.' },
                  prompt: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctAnswer: { type: 'string' },
                  explanation: { type: 'string' },
                  difficulty: { type: 'string' },
                },
                required: ['type', 'prompt', 'options', 'correctAnswer', 'explanation', 'difficulty'],
              },
            },
          },
          required: ['title', 'description', 'questions'],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || '{}';
    res.json({ result: JSON.parse(raw), source: 'gemini' });
  } catch (err) {
    console.error('AI quiz error:', err);
    const parsed = extractGeminiError(err);
    res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
  }
});

// 4. AI News Assistant (for admins/teachers)
app.post('/api/ai/generate-news', async (req, res) => {
  const { topic, category = 'Kegiatan Sekolah', tone = 'inspiratif dan edukatif' } = req.body ?? {};
  if (typeof topic !== 'string' || !topic.trim()) {
    res.status(400).json({ code: 'INVALID_INPUT', message: 'Topik berita wajib diisi.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      code: 'AI_UNAVAILABLE',
      message: 'Kunci Gemini API belum tersedia di server. Periksa panel Settings > Secrets.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: DEFAULT_MODEL,
      input: `Tulis draf artikel berita olahraga sekolah SMP bertema "${topic.slice(0, 180)}" untuk kategori "${String(category).slice(0, 80)}" dengan gaya bahasa ${String(tone).slice(0, 60)}.`,
      system_instruction: `${BASE_SYSTEM_INSTRUCTION}\nHasilkan draf jurnalistik yang rapi, faktual secara edukatif (jangan mengklaim data palsu), dan siap ditinjau ulang oleh guru/admin.`,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            summary: { type: 'string' },
            content: { type: 'string', description: 'Isi artikel 3-4 paragraf yang rapi dengan tag HTML sederhana seperti <p>, <h3>, <ul>, <li>.' },
            readMinutes: { type: 'integer' },
          },
          required: ['title', 'summary', 'content', 'readMinutes'],
        },
      },
      store: false,
    });

    const raw = interaction.output_text?.trim() || '{}';
    res.json({ result: JSON.parse(raw), source: 'gemini' });
  } catch (err) {
    console.error('AI news error:', err);
    const parsed = extractGeminiError(err);
    res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
  }
});

// Mount Vite in dev or static dist in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PJOK Digital server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
