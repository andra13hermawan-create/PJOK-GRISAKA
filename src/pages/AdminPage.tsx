import React, { useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  ClipboardCheck,
  Database,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Newspaper,
  Plus,
  Settings,
  ShieldCheck,
  Tag,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { SafeRichText } from '../lib/safeContent';
import { HERO_IMAGE, SCIENCE_LAB_IMAGE } from '../data/seedData';
import { SportCoverImage } from '../components/SportVisual';
import { ImageFieldEditor } from '../components/admin/ImageFieldEditor';
import { StudentDatabaseTab } from '../components/admin/StudentDatabaseTab';
import { AssessmentManagerTab } from '../components/admin/AssessmentManagerTab';
import { AdminLoginCard } from '../components/admin/AdminLoginCard';
import { AdminAccountTab } from '../components/admin/AdminAccountTab';
import {
  downloadAssessmentQuestionTemplateExcel,
  downloadAssessmentQuestionTemplateWord,
} from '../lib/assessmentUtils';
import {
  downloadEkskulTemplateExcel,
  downloadEkskulTemplateWord,
  downloadMaterialTemplateExcel,
  downloadMaterialTemplateWord,
  downloadNewsTemplateExcel,
  downloadNewsTemplateWord,
  downloadScienceTemplateExcel,
  downloadScienceTemplateWord,
} from '../lib/templateExporter';
import type {
  CategoryItem,
  ExtracurricularItem,
  MaterialItem,
  NewsArticle,
  QuizItem,
  SiteSettings,
  SportScienceModule,
  UserRole,
} from '../types/pjok';

type AdminTab =
  | 'overview'
  | 'settings'
  | 'categories'
  | 'materials'
  | 'quizzes'
  | 'news'
  | 'ekskul'
  | 'science'
  | 'students'
  | 'assessments'
  | 'templates'
  | 'notifications'
  | 'account'
  | 'users';

function RichTextEditor({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const [preview, setPreview] = useState(false);

  const insertSnippet = (snippet: string) => {
    onChange(`${value}${value ? '\n' : ''}${snippet}`);
  };

  return (
    <div className="border border-[#DCE6F4] rounded-xl overflow-hidden bg-white">
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#F5F8FC] border-b border-[#E2EAF5] flex-wrap">
        <div className="flex items-center gap-1 flex-wrap">
          {[
            ['B', '**teks tebal**'],
            ['I', '*teks miring*'],
            ['H2', '## Judul Bagian'],
            ['H3', '### Subjudul'],
            ['List', '- Poin 1\n- Poin 2'],
            ['Nomor', '1. Langkah 1\n2. Langkah 2'],
            ['Tabel', '| Kolom A | Kolom B |\n| --- | --- |\n| Isi 1 | Isi 2 |'],
            ['Kutipan', '> Catatan penting atau motivasi.'],
          ].map(([lbl, snip]) => (
            <button
              key={lbl}
              type="button"
              onClick={() => insertSnippet(snip)}
              className="px-2 py-1 rounded text-[11px] font-semibold bg-white border border-[#DCE6F4] text-[#142B4A] hover:border-[#1769FF] cursor-pointer"
            >
              {lbl}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setPreview((v) => !v)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-[#E9F4FF] text-[#1769FF] cursor-pointer"
        >
          <Eye className="w-3 h-3" />
          {preview ? 'Edit' : 'Preview'}
        </button>
      </div>
      {preview ? (
        <div className="p-4 min-h-[140px] max-h-64 overflow-y-auto text-sm">
          <SafeRichText content={value || 'Belum ada isi untuk dipratinjau.'} />
        </div>
      ) : (
        <textarea
          rows={6}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full p-3.5 text-sm text-[#142B4A] focus:outline-none"
        />
      )}
    </div>
  );
}

export function AdminPage() {
  const {
    isAdmin,
    isGuruOrAdmin,
    isCustomAdmin,
    adminUsername,
    user,
    siteSettings,
    categories,
    materials,
    quizzes,
    news,
    extracurriculars,
    registrations,
    sportScience,
    notifications,
    allProfiles,
    usingSeedFallback,
    saveSiteSettings,
    upsertCategory,
    deleteCategory,
    upsertMaterial,
    deleteMaterial,
    upsertQuiz,
    deleteQuiz,
    upsertNews,
    deleteNews,
    upsertExtracurricular,
    deleteExtracurricular,
    updateRegistrationStatus,
    upsertSportScience,
    deleteSportScience,
    addNotification,
    deleteNotification,
    updateUserRole,
    seedDatabaseWithDemoData,
    exportBackupJson,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [seeding, setSeeding] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const runDownload = async (key: string, label: string, action: () => void | Promise<void>) => {
    setDownloadingKey(key);
    try {
      await action();
      pushToast('success', `${label} berhasil diunduh.`);
    } catch {
      pushToast('error', `Gagal membuat ${label}. Silakan coba lagi.`);
    } finally {
      setDownloadingKey(null);
    }
  };

  // Settings form
  const [settingsForm, setSettingsForm] = useState<SiteSettings>(siteSettings);
  useEffect(() => {
    setSettingsForm(siteSettings);
  }, [siteSettings]);

  // Category form
  const [catForm, setCatForm] = useState<Partial<CategoryItem> & { name: string }>({
    name: '',
    description: '',
    iconKey: 'activity',
    colorHex: '#1769FF',
    type: 'quick_access',
    sortOrder: categories.length + 1,
  });

  // Material form
  const [matForm, setMatForm] = useState<Partial<MaterialItem> & { title: string }>({
    title: '',
    category: 'Permainan Bola Besar',
    sportTag: 'Sepak Bola',
    grade: 'Kelas VII',
    semester: 'Ganjil',
    difficulty: 'Pemula',
    durationMinutes: 25,
    thumbnailUrl: '',
    videoUrl: '',
    summary: '',
    coreContent: '',
    basicConcepts: '',
    techniqueExplanation: '',
    gameRules: '',
    safetyTips: '',
    benefits: '',
    reflection: '',
    allowDownload: true,
    status: 'published',
  });
  const [matStepsText, setMatStepsText] = useState('');
  const [matMistakesText, setMatMistakesText] = useState('');
  const [matObjText, setMatObjText] = useState('');

  // News form
  const [newsForm, setNewsForm] = useState<Partial<NewsArticle> & { title: string }>({
    title: '',
    category: 'Kegiatan Sekolah',
    summary: '',
    content: '',
    thumbnailUrl: '',
    readMinutes: 3,
    isHero: false,
    isInspiration: false,
    referenceSource: '',
    status: 'published',
  });

  // Quiz form
  const [quizForm, setQuizForm] = useState<Partial<QuizItem> & { title: string }>({
    title: '',
    description: '',
    category: 'Sepak Bola',
    grade: 'Kelas VII',
    difficulty: 'Sedang',
    timeLimitMinutes: 6,
    enableTimer: true,
    status: 'published',
  });
  const [qPrompt, setQPrompt] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qCorrect, setQCorrect] = useState('');
  const [qExplain, setQExplain] = useState('');

  // Club form
  const [clubForm, setClubForm] = useState<Partial<ExtracurricularItem> & { name: string }>({
    name: '',
    category: '',
    description: '',
    advisorName: '',
    coachName: '',
    schedule: '',
    location: '',
    trainingProgram: '',
    thumbnailUrl: '',
    isOpen: true,
    status: 'published',
  });

  // Sport Science form
  const [ssForm, setSsForm] = useState<Partial<SportScienceModule> & { title: string }>({
    title: '',
    category: 'Exercise Physiology',
    summary: '',
    content: '',
    keyFormula: '',
    exampleActivity: '',
    safetyNote: '',
    colorHex: '#1769FF',
    iconKey: 'activity',
    thumbnailUrl: '',
    status: 'published',
  });

  // Notification form
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [notifCat, setNotifCat] = useState('Info');

  if (!isGuruOrAdmin) {
    return <AdminLoginCard />;
  }

  const overviewChart = [
    { name: 'Materi', total: materials.length },
    { name: 'Kuis', total: quizzes.length },
    { name: 'Berita', total: news.length },
    { name: 'Ekskul', total: extracurriculars.length },
    { name: 'Sains', total: sportScience.length },
  ];

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDatabaseWithDemoData();
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matForm.title.trim()) return;
    await upsertMaterial({
      ...matForm,
      learningObjectives: matObjText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      executionSteps: matStepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      commonMistakes: matMistakesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setMatForm({
      title: '',
      category: 'Permainan Bola Besar',
      sportTag: 'Sepak Bola',
      grade: 'Kelas VII',
      semester: 'Ganjil',
      difficulty: 'Pemula',
      durationMinutes: 25,
      thumbnailUrl: '',
      summary: '',
      coreContent: '',
      allowDownload: true,
      status: 'published',
    });
    setMatObjText('');
    setMatStepsText('');
    setMatMistakesText('');
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quizForm.title.trim() || !qPrompt.trim()) {
      pushToast('error', 'Isi judul kuis dan minimal satu pertanyaan.');
      return;
    }
    const opts = [qOptA, qOptB, qOptC].filter((o) => o.trim().length > 0);
    await upsertQuiz({
      ...quizForm,
      questions: [
        ...(quizForm.questions || []),
        {
          id: `q-${Date.now()}`,
          type: 'multiple_choice',
          prompt: qPrompt.trim(),
          options: opts.length >= 2 ? opts : ['Benar', 'Salah'],
          correctAnswer: qCorrect.trim() || opts[0] || 'Benar',
          explanation: qExplain.trim() || 'Pelajari kembali materi terkait.',
          difficulty: 'Sedang',
        },
      ],
    });
    setQPrompt('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQCorrect('');
    setQExplain('');
    setQuizForm({
      title: '',
      description: '',
      category: 'Sepak Bola',
      grade: 'Kelas VII',
      difficulty: 'Sedang',
      timeLimitMinutes: 6,
      enableTimer: true,
      status: 'published',
    });
  };

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'settings', label: 'Website & Hero', icon: Settings, adminOnly: true },
    { id: 'categories', label: 'Kategori', icon: Tag },
    { id: 'materials', label: 'Materi', icon: BookOpen },
    { id: 'quizzes', label: 'Kuis', icon: Trophy },
    { id: 'news', label: 'Berita', icon: Newspaper },
    { id: 'ekskul', label: 'Ekskul & Daftar', icon: Users },
    { id: 'science', label: 'Sport Science', icon: FlaskConical },
    { id: 'students', label: 'Database Murid', icon: GraduationCap },
    { id: 'assessments', label: 'Asesmen & Soal', icon: ClipboardCheck },
    { id: 'templates', label: 'Template Excel/Word', icon: FileSpreadsheet },
    { id: 'notifications', label: 'Notifikasi', icon: Bell },
    { id: 'account', label: 'Akun & Password', icon: KeyRound, adminOnly: true },
    { id: 'users', label: 'Pengguna & Role', icon: ShieldCheck, adminOnly: true },
  ];

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <div className="text-xs font-semibold text-[#1769FF] mb-1">
            Admin Content Management System · {isCustomAdmin ? `Admin (${adminUsername || 'admin'})` : isAdmin ? 'Super Admin' : 'Guru PJOK'}
          </div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-[#142B4A]">
            Kelola PJOK Digital
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {usingSeedFallback && !isCustomAdmin && (
            <button
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#FF8A26] hover:bg-[#E87615] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Memuat ke Firestore…' : 'Muat Konten Awal ke Database'}
            </button>
          )}
          <button
            onClick={exportBackupJson}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#DCE6F4] text-[#142B4A] text-xs font-semibold hover:border-[#1769FF] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Backup JSON
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 bg-white rounded-[22px] border border-[#E2EAF5] p-3 flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
          {tabs
            .filter((t) => !t.adminOnly || isAdmin)
            .map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active ? 'bg-[#1769FF] text-white' : 'text-[#4F6583] hover:bg-[#F5F8FC] hover:text-[#142B4A]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {t.label}
                </button>
              );
            })}
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-6">
          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
                {[
                  ['Materi', materials.length],
                  ['Kuis', quizzes.length],
                  ['Berita', news.length],
                  ['Ekskul', extracurriculars.length],
                  ['Pendaftar', registrations.length],
                ].map(([label, val]) => (
                  <div key={label as string} className="bg-white rounded-[20px] border border-[#E2EAF5] p-5">
                    <div className="font-display font-extrabold text-2xl text-[#142B4A] tabular-nums">{val}</div>
                    <div className="text-xs text-[#647A96] mt-0.5">{label}</div>
                  </div>
                ))}
              </div>
              <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 h-72">
                <h3 className="font-display font-bold text-base text-[#142B4A] mb-4">Distribusi Konten PJOK</h3>
                <ResponsiveContainer width="100%" height="82%">
                  <BarChart data={overviewChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2EAF5" />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4F6583' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#647A96' }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="total" fill="#1769FF" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* WEBSITE SETTINGS */}
          {tab === 'settings' && isAdmin && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveSiteSettings(settingsForm);
              }}
              className="bg-white rounded-[24px] border border-[#E2EAF5] p-6 sm:p-8 space-y-5"
            >
              <h2 className="font-display font-bold text-xl text-[#142B4A]">Pengaturan Identitas Website & Hero</h2>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Nama Website</label>
                  <input
                    value={settingsForm.siteName}
                    onChange={(e) => setSettingsForm({ ...settingsForm, siteName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Teks Logo Navbar</label>
                  <input
                    value={settingsForm.logoText}
                    onChange={(e) => setSettingsForm({ ...settingsForm, logoText: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Tagline</label>
                  <input
                    value={settingsForm.tagline}
                    onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Warna Utama (Hex)</label>
                  <input
                    type="color"
                    value={settingsForm.primaryColor}
                    onChange={(e) => setSettingsForm({ ...settingsForm, primaryColor: e.target.value })}
                    className="w-full h-10 rounded-xl border border-[#DCE6F4] p-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Warna Aksen (Hex)</label>
                  <input
                    type="color"
                    value={settingsForm.accentColor}
                    onChange={(e) => setSettingsForm({ ...settingsForm, accentColor: e.target.value })}
                    className="w-full h-10 rounded-xl border border-[#DCE6F4] p-1"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Hero Headline</label>
                  <input
                    value={settingsForm.heroHeadline}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heroHeadline: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Hero Subheadline</label>
                  <textarea
                    rows={2}
                    value={settingsForm.heroSubheadline}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heroSubheadline: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Tombol CTA Utama</label>
                  <input
                    value={settingsForm.heroCtaPrimary}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heroCtaPrimary: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Tombol CTA Kedua</label>
                  <input
                    value={settingsForm.heroCtaSecondary}
                    onChange={(e) => setSettingsForm({ ...settingsForm, heroCtaSecondary: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <ImageFieldEditor
                    label="Gambar Hero Banner Utama (Beranda)"
                    helperText="Ganti foto utama halaman depan dengan upload dari perangkat, pilihan galeri olahraga, atau link URL."
                    value={settingsForm.heroImageUrl || ''}
                    onChange={(url) => setSettingsForm({ ...settingsForm, heroImageUrl: url })}
                    defaultUrl={HERO_IMAGE}
                    sportTag="Hero PJOK"
                  />
                </div>
                <div className="sm:col-span-2">
                  <ImageFieldEditor
                    label="Gambar Banner Sport Science Lab"
                    helperText="Foto sampul bagian atas pada halaman laboratorium Sport Science."
                    value={settingsForm.scienceHeroImageUrl || ''}
                    onChange={(url) => setSettingsForm({ ...settingsForm, scienceHeroImageUrl: url })}
                    defaultUrl={SCIENCE_LAB_IMAGE}
                    sportTag="Sport Science"
                    compact
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Deskripsi Footer</label>
                  <textarea
                    rows={2}
                    value={settingsForm.footerDescription}
                    onChange={(e) => setSettingsForm({ ...settingsForm, footerDescription: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Nama Sekolah</label>
                  <input
                    value={settingsForm.schoolName}
                    onChange={(e) => setSettingsForm({ ...settingsForm, schoolName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#142B4A] block mb-1">Email Kontak</label>
                  <input
                    value={settingsForm.contactEmail}
                    onChange={(e) => setSettingsForm({ ...settingsForm, contactEmail: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2.5 text-sm text-[#142B4A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.showLeaderboard}
                  onChange={(e) => setSettingsForm({ ...settingsForm, showLeaderboard: e.target.checked })}
                  className="w-4 h-4 accent-[#1769FF]"
                />
                Tampilkan Papan Apresiasi Kelas pada halaman Kuis
              </label>
              <button
                type="submit"
                className="px-6 py-2.5 rounded-xl bg-[#1769FF] text-white text-sm font-semibold hover:bg-[#0E50CC] cursor-pointer"
              >
                Simpan Pengaturan Website
              </button>
            </form>
          )}

          {/* CATEGORIES */}
          {tab === 'categories' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!catForm.name.trim()) return;
                  upsertCategory(catForm);
                  setCatForm({ name: '', description: '', iconKey: 'activity', colorHex: '#1769FF', type: 'quick_access', sortOrder: categories.length + 2 });
                }}
                className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4"
              >
                <h2 className="font-display font-bold text-lg text-[#142B4A]">Tambah / Edit Kategori</h2>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    required
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                    placeholder="Nama kategori"
                    className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                  <input
                    value={catForm.description || ''}
                    onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                    placeholder="Deskripsi singkat"
                    className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                  <input
                    type="number"
                    value={catForm.sortOrder || 1}
                    onChange={(e) => setCatForm({ ...catForm, sortOrder: Number(e.target.value) })}
                    className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-sm tabular-nums"
                    placeholder="Urutan"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#1769FF] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Simpan Kategori
                </button>
              </form>
              <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-5 divide-y divide-[#EDF2F8]">
                {categories.map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#142B4A]">{c.name}</div>
                      <div className="text-xs text-[#647A96]">{c.description}</div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setCatForm(c)}
                        className="p-2 rounded-lg hover:bg-[#E9F4FF] text-[#1769FF] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteCategory(c.id)}
                        className="p-2 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* MATERIALS */}
          {tab === 'materials' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveMaterial} className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display font-bold text-lg text-[#142B4A]">Tambah / Edit Materi PJOK</h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => runDownload('mat-tpl-xlsx', 'Template Materi Excel', () => downloadMaterialTemplateExcel())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9F7EF] hover:bg-[#D4F0E0] text-[#1D7A44] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Template Excel
                    </button>
                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => runDownload('mat-tpl-docx', 'Template Materi Word', () => downloadMaterialTemplateWord())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9F4FF] hover:bg-[#D6EBFF] text-[#1769FF] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Template Word
                    </button>
                  </div>
                </div>
                <input
                  required
                  value={matForm.title}
                  onChange={(e) => setMatForm({ ...matForm, title: e.target.value })}
                  placeholder="Judul materi pembelajaran"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                />
                <div className="grid sm:grid-cols-4 gap-3">
                  <input
                    value={matForm.category || ''}
                    onChange={(e) => setMatForm({ ...matForm, category: e.target.value })}
                    placeholder="Kategori"
                    className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                  <select
                    value={matForm.grade}
                    onChange={(e) => setMatForm({ ...matForm, grade: e.target.value as MaterialItem['grade'] })}
                    className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm bg-white"
                  >
                    <option>Kelas VII</option>
                    <option>Kelas VIII</option>
                    <option>Kelas IX</option>
                    <option>Semua Kelas</option>
                  </select>
                  <select
                    value={matForm.difficulty}
                    onChange={(e) => setMatForm({ ...matForm, difficulty: e.target.value as MaterialItem['difficulty'] })}
                    className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm bg-white"
                  >
                    <option>Pemula</option>
                    <option>Menengah</option>
                    <option>Lanjutan</option>
                  </select>
                  <select
                    value={matForm.status}
                    onChange={(e) => setMatForm({ ...matForm, status: e.target.value as 'published' | 'draft' })}
                    className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm bg-white"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
                <ImageFieldEditor
                  label="Gambar Sampul Materi"
                  helperText="Pilih foto yang sesuai cabang olahraga atau upload foto dokumentasi praktik sekolah."
                  value={matForm.thumbnailUrl || ''}
                  onChange={(url) => setMatForm({ ...matForm, thumbnailUrl: url })}
                  sportTag={matForm.sportTag || matForm.category || 'PJOK'}
                  compact
                />
                <textarea
                  rows={2}
                  value={matForm.summary || ''}
                  onChange={(e) => setMatForm({ ...matForm, summary: e.target.value })}
                  placeholder="Ringkasan singkat materi…"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                />
                <RichTextEditor
                  value={matForm.coreContent || ''}
                  onChange={(val) => setMatForm({ ...matForm, coreContent: val })}
                  placeholder="Isi materi inti (mendukung heading, bold, list, tabel, kutipan)…"
                />
                <div className="grid sm:grid-cols-3 gap-3">
                  <textarea
                    rows={3}
                    value={matObjText}
                    onChange={(e) => setMatObjText(e.target.value)}
                    placeholder="Tujuan (satu per baris)"
                    className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-xs"
                  />
                  <textarea
                    rows={3}
                    value={matStepsText}
                    onChange={(e) => setMatStepsText(e.target.value)}
                    placeholder="Tahapan teknik (satu per baris)"
                    className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-xs"
                  />
                  <textarea
                    rows={3}
                    value={matMistakesText}
                    onChange={(e) => setMatMistakesText(e.target.value)}
                    placeholder="Kesalahan umum (satu per baris)"
                    className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-xs"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#1769FF] text-white text-sm font-semibold cursor-pointer"
                >
                  Simpan Materi
                </button>
              </form>

              <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-5 divide-y divide-[#EDF2F8]">
                {materials.map((m) => (
                  <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-11 rounded-lg overflow-hidden shrink-0 border border-[#E2EAF5] bg-[#E9F4FF]">
                        <SportCoverImage src={m.thumbnailUrl} alt={m.title} sportTag={m.sportTag || m.category} className="w-full h-full" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#142B4A] truncate">{m.title}</div>
                        <div className="text-xs text-[#647A96]">
                          {m.category} · {m.grade} · {m.status}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setMatForm(m);
                          setMatObjText(m.learningObjectives.join('\n'));
                          setMatStepsText(m.executionSteps.join('\n'));
                          setMatMistakesText(m.commonMistakes.join('\n'));
                        }}
                        className="p-2 rounded-lg hover:bg-[#E9F4FF] text-[#1769FF] cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteMaterial(m.id)}
                        className="p-2 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* QUIZZES */}
          {tab === 'quizzes' && (
            <div className="space-y-6">
              <form onSubmit={handleSaveQuiz} className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4">
                <h2 className="font-display font-bold text-lg text-[#142B4A]">Buat Kuis Cepat</h2>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    required
                    value={quizForm.title}
                    onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
                    placeholder="Judul kuis"
                    className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                  <input
                    value={quizForm.category || ''}
                    onChange={(e) => setQuizForm({ ...quizForm, category: e.target.value })}
                    placeholder="Kategori olahraga"
                    className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                </div>
                <input
                  required
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  placeholder="Tulis pertanyaan…"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-sm"
                />
                <div className="grid sm:grid-cols-3 gap-3">
                  <input value={qOptA} onChange={(e) => setQOptA(e.target.value)} placeholder="Opsi A" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-xs" />
                  <input value={qOptB} onChange={(e) => setQOptB(e.target.value)} placeholder="Opsi B" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-xs" />
                  <input value={qOptC} onChange={(e) => setQOptC(e.target.value)} placeholder="Opsi C" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-xs" />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input value={qCorrect} onChange={(e) => setQCorrect(e.target.value)} placeholder="Jawaban benar persis" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-xs" />
                  <input value={qExplain} onChange={(e) => setQExplain(e.target.value)} placeholder="Pembahasan singkat" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-xs" />
                </div>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#FF8A26] text-white text-sm font-semibold cursor-pointer">
                  Simpan Kuis
                </button>
              </form>
              <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-5 divide-y divide-[#EDF2F8]">
                {quizzes.map((q) => (
                  <div key={q.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#142B4A]">{q.title}</div>
                      <div className="text-xs text-[#647A96] tabular-nums">
                        {q.category} · {q.questions.length} soal · {q.status}
                      </div>
                    </div>
                    <button onClick={() => deleteQuiz(q.id)} className="p-2 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* NEWS */}
          {tab === 'news' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newsForm.title.trim()) return;
                  upsertNews(newsForm);
                  setNewsForm({ title: '', category: 'Kegiatan Sekolah', summary: '', content: '', thumbnailUrl: '', readMinutes: 3, isHero: false, isInspiration: false, status: 'published' });
                }}
                className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display font-bold text-lg text-[#142B4A]">Tambah / Edit Berita</h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => runDownload('news-tpl-xlsx', 'Template Berita Excel', () => downloadNewsTemplateExcel())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9F7EF] hover:bg-[#D4F0E0] text-[#1D7A44] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Template Excel
                    </button>
                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => runDownload('news-tpl-docx', 'Template Berita Word', () => downloadNewsTemplateWord())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9F4FF] hover:bg-[#D6EBFF] text-[#1769FF] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Template Word
                    </button>
                  </div>
                </div>
                <input
                  required
                  value={newsForm.title}
                  onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                  placeholder="Judul berita"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
                />
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    value={newsForm.category || ''}
                    onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })}
                    placeholder="Kategori berita"
                    className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-sm"
                  />
                  <select
                    value={newsForm.status}
                    onChange={(e) => setNewsForm({ ...newsForm, status: e.target.value as 'published' | 'draft' })}
                    className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-sm bg-white"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </div>
                <ImageFieldEditor
                  label="Foto Utama Berita"
                  helperText="Tampilkan dokumentasi kegiatan atau pilih gambar olahraga yang relevan."
                  value={newsForm.thumbnailUrl || ''}
                  onChange={(url) => setNewsForm({ ...newsForm, thumbnailUrl: url })}
                  sportTag={newsForm.category || 'Berita'}
                  compact
                />
                <textarea
                  rows={2}
                  value={newsForm.summary || ''}
                  onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })}
                  placeholder="Ringkasan berita…"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-sm"
                />
                <RichTextEditor value={newsForm.content || ''} onChange={(val) => setNewsForm({ ...newsForm, content: val })} />
                <div className="flex flex-wrap gap-5 text-xs text-[#142B4A]">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={Boolean(newsForm.isHero)} onChange={(e) => setNewsForm({ ...newsForm, isHero: e.target.checked })} />
                    Jadikan Hero News
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={Boolean(newsForm.isInspiration)} onChange={(e) => setNewsForm({ ...newsForm, isInspiration: e.target.checked })} />
                    Tampilkan di Sport Inspiration
                  </label>
                </div>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#1769FF] text-white text-sm font-semibold cursor-pointer">
                  Simpan Berita
                </button>
              </form>
              <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-5 divide-y divide-[#EDF2F8]">
                {news.map((n) => (
                  <div key={n.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-11 rounded-lg overflow-hidden shrink-0 border border-[#E2EAF5] bg-[#E9F4FF]">
                        <SportCoverImage src={n.thumbnailUrl} alt={n.title} sportTag={n.category} className="w-full h-full" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#142B4A] truncate">{n.title}</div>
                        <div className="text-xs text-[#647A96]">
                          {n.category} · {n.status}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => setNewsForm(n)} className="p-2 rounded-lg hover:bg-[#E9F4FF] text-[#1769FF] cursor-pointer">
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button onClick={() => deleteNews(n.id)} className="p-2 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* EKSTRAKURIKULER & REGISTRATIONS */}
          {tab === 'ekskul' && (
            <div className="space-y-6">
              <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6">
                <h2 className="font-display font-bold text-lg text-[#142B4A] mb-4">Verifikasi Pendaftaran Siswa</h2>
                {registrations.length === 0 ? (
                  <p className="text-xs text-[#647A96]">Belum ada pendaftaran masuk.</p>
                ) : (
                  <div className="space-y-3">
                    {registrations.map((r) => (
                      <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F5F8FC] text-xs">
                        <div>
                          <div className="font-bold text-[#142B4A]">
                            {r.studentName} ({r.grade}) → {r.extracurricularName}
                          </div>
                          <div className="text-[#647A96]">
                            NIS: {r.nis || '-'} · Kontak Wali: {r.parentContact || '-'}
                          </div>
                        </div>
                        <select
                          value={r.status}
                          onChange={(e) => updateRegistrationStatus(r.id, e.target.value as typeof r.status)}
                          className="px-3 py-1.5 rounded-lg border border-[#DCE6F4] bg-white font-semibold"
                        >
                          <option value="pending">Menunggu</option>
                          <option value="verifying">Verifikasi</option>
                          <option value="accepted">Diterima</option>
                          <option value="rejected">Ditolak</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!clubForm.name.trim()) return;
                  upsertExtracurricular(clubForm);
                  setClubForm({ name: '', category: '', description: '', advisorName: '', coachName: '', schedule: '', location: '', trainingProgram: '', thumbnailUrl: '', isOpen: true, status: 'published' });
                }}
                className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display font-bold text-lg text-[#142B4A]">Tambah / Edit Ekskul</h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => runDownload('ekskul-tpl-xlsx', 'Template Ekstrakurikuler Excel', () => downloadEkskulTemplateExcel())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9F7EF] hover:bg-[#D4F0E0] text-[#1D7A44] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Template Excel
                    </button>
                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => runDownload('ekskul-tpl-docx', 'Template Ekstrakurikuler Word', () => downloadEkskulTemplateWord())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9F4FF] hover:bg-[#D6EBFF] text-[#1769FF] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Template Word
                    </button>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input required value={clubForm.name} onChange={(e) => setClubForm({ ...clubForm, name: e.target.value })} placeholder="Nama ekskul" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                  <input value={clubForm.schedule || ''} onChange={(e) => setClubForm({ ...clubForm, schedule: e.target.value })} placeholder="Jadwal latihan" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                  <input value={clubForm.location || ''} onChange={(e) => setClubForm({ ...clubForm, location: e.target.value })} placeholder="Lokasi" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                  <input value={clubForm.advisorName || ''} onChange={(e) => setClubForm({ ...clubForm, advisorName: e.target.value })} placeholder="Pembina" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                </div>
                <textarea rows={2} value={clubForm.description || ''} onChange={(e) => setClubForm({ ...clubForm, description: e.target.value })} placeholder="Deskripsi" className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                <ImageFieldEditor
                  label="Foto Sampul Ekstrakurikuler"
                  helperText="Gunakan foto latihan tim atau pilih gambar cabang olahraga dari galeri."
                  value={clubForm.thumbnailUrl || ''}
                  onChange={(url) => setClubForm({ ...clubForm, thumbnailUrl: url })}
                  sportTag={clubForm.category || clubForm.name || 'Ekskul'}
                  compact
                />
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#38B66B] text-white text-sm font-semibold cursor-pointer">
                  Simpan Ekskul
                </button>
              </form>

              <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-5 divide-y divide-[#EDF2F8]">
                {extracurriculars.map((e) => (
                  <div key={e.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-16 h-11 rounded-lg overflow-hidden shrink-0 border border-[#E2EAF5] bg-[#E9F4FF]">
                        <SportCoverImage src={e.thumbnailUrl} alt={e.name} sportTag={e.category || e.name} className="w-full h-full" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#142B4A] truncate">{e.name}</div>
                        <div className="text-xs text-[#647A96] truncate">{e.schedule}</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setClubForm(e)} className="p-2 rounded-lg hover:bg-[#E9F4FF] text-[#1769FF] cursor-pointer"><Edit3 className="w-4 h-4" /></button>
                      <button onClick={() => deleteExtracurricular(e.id)} className="p-2 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SPORT SCIENCE */}
          {tab === 'science' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!ssForm.title.trim()) return;
                  upsertSportScience(ssForm);
                  setSsForm({ title: '', category: 'Exercise Physiology', summary: '', content: '', keyFormula: '', exampleActivity: '', safetyNote: '', colorHex: '#1769FF', iconKey: 'activity', thumbnailUrl: '', status: 'published' });
                }}
                className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-display font-bold text-lg text-[#142B4A]">Tambah / Edit Modul Sport Science</h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => runDownload('lab-tpl-xlsx', 'Template Lab Excel', () => downloadScienceTemplateExcel())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9F7EF] hover:bg-[#D4F0E0] text-[#1D7A44] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Template Excel
                    </button>
                    <button
                      type="button"
                      disabled={downloadingKey !== null}
                      onClick={() => runDownload('lab-tpl-docx', 'Template Lab Word', () => downloadScienceTemplateWord())}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E9F4FF] hover:bg-[#D6EBFF] text-[#1769FF] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Template Word
                    </button>
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input required value={ssForm.title} onChange={(e) => setSsForm({ ...ssForm, title: e.target.value })} placeholder="Judul modul" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                  <input value={ssForm.keyFormula || ''} onChange={(e) => setSsForm({ ...ssForm, keyFormula: e.target.value })} placeholder="Rumus / prinsip singkat" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                </div>
                <textarea rows={2} value={ssForm.summary || ''} onChange={(e) => setSsForm({ ...ssForm, summary: e.target.value })} placeholder="Ringkasan" className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                <textarea rows={3} value={ssForm.content || ''} onChange={(e) => setSsForm({ ...ssForm, content: e.target.value })} placeholder="Isi edukasi sains olahraga…" className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                <ImageFieldEditor
                  label="Foto Ilustrasi Modul (Opsional)"
                  helperText="Jika diisi, gambar akan tampil di kartu modul & panel detail Sport Science."
                  value={ssForm.thumbnailUrl || ''}
                  onChange={(url) => setSsForm({ ...ssForm, thumbnailUrl: url })}
                  sportTag={ssForm.category || 'Sport Science'}
                  compact
                />
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#142B4A] text-white text-sm font-semibold cursor-pointer">
                  Simpan Modul
                </button>
              </form>
              <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-5 divide-y divide-[#EDF2F8]">
                {sportScience.map((s) => (
                  <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-10 rounded-lg overflow-hidden shrink-0 border border-[#E2EAF5] bg-[#E9F4FF]">
                        <SportCoverImage src={s.thumbnailUrl} alt={s.title} sportTag={s.category || 'Sport Science'} className="w-full h-full" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#142B4A] truncate">{s.title}</div>
                        <div className="text-xs text-[#647A96] truncate">{s.summary}</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setSsForm(s)} className="p-2 rounded-lg hover:bg-[#E9F4FF] text-[#1769FF] cursor-pointer"><Edit3 className="w-4 h-4" /></button>
                      <button onClick={() => deleteSportScience(s.id)} className="p-2 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TEMPLATES EXCEL & WORD */}
          {tab === 'templates' && (
            <div className="space-y-6">
              <div className="bg-[#142B4A] rounded-[22px] p-6 sm:p-7 text-white relative overflow-hidden">
                <div className="relative z-10 max-w-2xl space-y-2">
                  <div className="text-xs font-semibold text-[#FFC83D]">
                    Pusat Template Dokumen CMS
                  </div>
                  <h2 className="font-display font-extrabold text-xl sm:text-2xl leading-tight">
                    Unduh Template Excel &amp; Word Siap Pakai
                  </h2>
                  <p className="text-sm text-[#D6E4F5] leading-relaxed">
                    Setiap file Excel (.xlsx) dilengkapi sheet contoh pengisian dan sheet panduan kolom lengkap. File Word (.docx) berisi formulir tabel terstruktur yang siap dicetak atau dibagikan ke tim guru PJOK.
                  </p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-5">
                {[
                  {
                    key: 'materi',
                    title: 'Template Materi PJOK',
                    count: `${materials.length} materi aktif`,
                    description: 'Struktur modul ajar lengkap mulai dari identitas kelas, tujuan pembelajaran, isi materi inti, tahapan teknik, kesalahan umum, hingga refleksi.',
                    fields: ['Judul & Kategori', 'Kelas / Semester', 'Tujuan & Materi Inti', 'Tahapan & Kesalahan', 'Keselamatan & Refleksi'],
                    accent: '#1769FF',
                    icon: BookOpen,
                    onTplExcel: () => runDownload('tpl-mat-x', 'Template Materi Excel', () => downloadMaterialTemplateExcel()),
                    onTplWord: () => runDownload('tpl-mat-w', 'Template Materi Word', () => downloadMaterialTemplateWord()),
                    onExportExcel: () => runDownload('exp-mat-x', 'Data Materi Aktif Excel', () => downloadMaterialTemplateExcel(materials)),
                    onExportWord: () => runDownload('exp-mat-w', 'Data Materi Aktif Word', () => downloadMaterialTemplateWord(materials)),
                    hasData: materials.length > 0,
                  },
                  {
                    key: 'berita',
                    title: 'Template Berita & Inspirasi',
                    count: `${news.length} artikel aktif`,
                    description: 'Format artikel kegiatan sekolah, prestasi olahraga, tips kesehatan, dan kisah inspirasi atlet lengkap dengan pengaturan Hero News.',
                    fields: ['Judul & Kategori', 'Lead Ringkasan', 'Isi Berita 5W+1H', 'Hero / Inspiration', 'Sumber Referensi'],
                    accent: '#D93B58',
                    icon: Newspaper,
                    onTplExcel: () => runDownload('tpl-news-x', 'Template Berita Excel', () => downloadNewsTemplateExcel()),
                    onTplWord: () => runDownload('tpl-news-w', 'Template Berita Word', () => downloadNewsTemplateWord()),
                    onExportExcel: () => runDownload('exp-news-x', 'Data Berita Aktif Excel', () => downloadNewsTemplateExcel(news)),
                    onExportWord: () => runDownload('exp-news-w', 'Data Berita Aktif Word', () => downloadNewsTemplateWord(news)),
                    hasData: news.length > 0,
                  },
                  {
                    key: 'ekskul',
                    title: 'Template Ekstrakurikuler',
                    count: `${extracurriculars.length} klub aktif`,
                    description: 'Formulir pembaruan profil klub olahraga, jadwal latihan, pembina, pelatih, persyaratan anggota, program latihan, dan rekam prestasi.',
                    fields: ['Nama & Kategori', 'Pembina & Pelatih', 'Jadwal & Lokasi', 'Program Latihan', 'Daftar Prestasi'],
                    accent: '#228B4E',
                    icon: Users,
                    onTplExcel: () => runDownload('tpl-ekskul-x', 'Template Ekstrakurikuler Excel', () => downloadEkskulTemplateExcel()),
                    onTplWord: () => runDownload('tpl-ekskul-w', 'Template Ekstrakurikuler Word', () => downloadEkskulTemplateWord()),
                    onExportExcel: () => runDownload('exp-ekskul-x', 'Data Ekstrakurikuler Aktif Excel', () => downloadEkskulTemplateExcel(extracurriculars)),
                    onExportWord: () => runDownload('exp-ekskul-w', 'Data Ekstrakurikuler Aktif Word', () => downloadEkskulTemplateWord(extracurriculars)),
                    hasData: extracurriculars.length > 0,
                  },
                  {
                    key: 'lab',
                    title: 'Template Sport Science Lab',
                    count: `${sportScience.length} modul aktif`,
                    description: 'Panduan penyusunan modul eksperimen sains olahraga SMP lengkap dengan rumus kunci, aktivitas praktik mandiri, dan catatan keselamatan.',
                    fields: ['Judul & Kategori Sains', 'Rumus / Prinsip Kunci', 'Penjelasan Ilmiah', 'Aktivitas Praktik', 'Catatan Keselamatan'],
                    accent: '#142B4A',
                    icon: FlaskConical,
                    onTplExcel: () => runDownload('tpl-lab-x', 'Template Sport Science Lab Excel', () => downloadScienceTemplateExcel()),
                    onTplWord: () => runDownload('tpl-lab-w', 'Template Sport Science Lab Word', () => downloadScienceTemplateWord()),
                    onExportExcel: () => runDownload('exp-lab-x', 'Data Lab Aktif Excel', () => downloadScienceTemplateExcel(sportScience)),
                    onExportWord: () => runDownload('exp-lab-w', 'Data Lab Aktif Word', () => downloadScienceTemplateWord(sportScience)),
                    hasData: sportScience.length > 0,
                  },
                  {
                    key: 'asesmen',
                    title: 'Template Soal & Kunci Asesmen',
                    count: '4 bentuk soal',
                    description: 'Template input cepat untuk bank soal PG, PG Kompleks, Menjodohkan, dan Benar/Salah beserta kunci jawaban & pembahasan. File Excel dapat langsung diupload di tab Asesmen & Soal.',
                    fields: ['Tipe Soal & Poin', 'Pertanyaan', 'Opsi A–E', 'Pasangan Menjodohkan', 'Kunci Jawaban & Pembahasan'],
                    accent: '#FF8A26',
                    icon: ClipboardCheck,
                    onTplExcel: () => runDownload('tpl-soal-x', 'Template Soal Asesmen Excel', () => downloadAssessmentQuestionTemplateExcel()),
                    onTplWord: () => runDownload('tpl-soal-w', 'Template Soal Asesmen Word', () => downloadAssessmentQuestionTemplateWord(siteSettings.siteName || 'PJOK DIGITAL')),
                    onExportExcel: () => setTab('assessments'),
                    onExportWord: () => setTab('assessments'),
                    hasData: false,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.key}
                      className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 flex flex-col justify-between gap-5 hover:border-[#1769FF]/40 transition-colors"
                    >
                      <div className="space-y-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span
                              className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                              style={{ backgroundColor: item.accent }}
                            >
                              <Icon className="w-5 h-5" />
                            </span>
                            <div>
                              <h3 className="font-display font-bold text-base text-[#142B4A]">
                                {item.title}
                              </h3>
                              <div className="text-xs font-medium text-[#647A96] tabular-nums">
                                {item.count}
                              </div>
                            </div>
                          </div>
                        </div>

                        <p className="text-sm text-[#4F6583] leading-relaxed">
                          {item.description}
                        </p>

                        <div className="text-xs text-[#647A96] pt-1 border-t border-[#EDF2F8]">
                          <span className="font-semibold text-[#142B4A]">Bagian utama: </span>
                          {item.fields.join(' · ')}
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={downloadingKey !== null}
                            onClick={item.onTplExcel}
                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#228B4E] hover:bg-[#1B7440] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            <FileSpreadsheet className="w-4 h-4 shrink-0" />
                            Template Excel
                          </button>
                          <button
                            type="button"
                            disabled={downloadingKey !== null}
                            onClick={item.onTplWord}
                            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#1769FF] hover:bg-[#0E50CC] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            <FileText className="w-4 h-4 shrink-0" />
                            Template Word
                          </button>
                        </div>
                        {item.hasData && (
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EDF2F8] text-xs">
                            <span className="text-[#647A96] font-medium">Unduh rekap data aktif:</span>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                disabled={downloadingKey !== null}
                                onClick={item.onExportExcel}
                                className="inline-flex items-center gap-1 font-semibold text-[#1D7A44] hover:underline cursor-pointer disabled:opacity-50"
                              >
                                <Download className="w-3.5 h-3.5" />
                                .xlsx
                              </button>
                              <button
                                type="button"
                                disabled={downloadingKey !== null}
                                onClick={item.onExportWord}
                                className="inline-flex items-center gap-1 font-semibold text-[#1769FF] hover:underline cursor-pointer disabled:opacity-50"
                              >
                                <Download className="w-3.5 h-3.5" />
                                .docx
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* DATABASE MURID */}
          {tab === 'students' && <StudentDatabaseTab />}

          {/* ASESMEN & SOAL */}
          {tab === 'assessments' && <AssessmentManagerTab />}

          {/* NOTIFICATIONS */}
          {tab === 'notifications' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!notifTitle.trim() || !notifMsg.trim()) return;
                  addNotification({ title: notifTitle, message: notifMsg, category: notifCat, isGlobal: true, linkView: 'dashboard' });
                  setNotifTitle('');
                  setNotifMsg('');
                }}
                className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-3"
              >
                <h2 className="font-display font-bold text-lg text-[#142B4A]">Kirim Notifikasi Global</h2>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input required value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} placeholder="Judul notifikasi" className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                  <input value={notifCat} onChange={(e) => setNotifCat(e.target.value)} placeholder="Label (Info/Kuis)" className="px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                </div>
                <textarea required rows={2} value={notifMsg} onChange={(e) => setNotifMsg(e.target.value)} placeholder="Isi pengumuman…" className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm" />
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#1769FF] text-white text-sm font-semibold cursor-pointer">
                  Publikasikan
                </button>
              </form>
              <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-5 divide-y divide-[#EDF2F8]">
                {notifications.map((n) => (
                  <div key={n.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-[#142B4A]">{n.title}</div>
                      <div className="text-xs text-[#647A96]">{n.message}</div>
                    </div>
                    <button onClick={() => deleteNotification(n.id)} className="p-2 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AKUN & PASSWORD ADMIN */}
          {tab === 'account' && isAdmin && <AdminAccountTab />}

          {/* USERS & ROLES */}
          {tab === 'users' && isAdmin && (
            <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6">
              <h2 className="font-display font-bold text-lg text-[#142B4A] mb-4">Manajemen Peran Pengguna</h2>
              {isCustomAdmin && !user ? (
                <div className="rounded-xl bg-[#E9F4FF] border border-[#C6DFFC] p-4 text-sm text-[#142B4A] leading-relaxed">
                  Anda sedang masuk menggunakan <strong>Akun Admin Mandiri</strong>. Untuk mengubah username atau password admin, buka tab <strong>Akun &amp; Password</strong>. Daftar peran akun Google siswa hanya tampil saat Anda juga masuk menggunakan akun Google admin.
                </div>
              ) : (
                <div className="divide-y divide-[#EDF2F8]">
                  {allProfiles.map((p) => (
                    <div key={p.uid} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-[#142B4A]">{p.displayName}</div>
                        <div className="text-xs text-[#647A96] tabular-nums">
                          {p.grade || 'SMP'} · {p.points} poin
                        </div>
                      </div>
                      <select
                        value={p.role}
                        onChange={(e) => updateUserRole(p.uid, e.target.value as UserRole)}
                        className="px-3 py-1.5 rounded-lg border border-[#DCE6F4] text-xs font-semibold bg-white"
                      >
                        <option value="siswa">Siswa</option>
                        <option value="guru">Guru</option>
                        <option value="super_admin">Super Admin</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
