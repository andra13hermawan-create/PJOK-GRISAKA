import React, { useMemo, useState } from 'react';
import {
  Calculator,
  ClipboardList,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../context/AppContext';
import { DEFAULT_SPORT_SCIENCE, SCIENCE_LAB_IMAGE } from '../data/seedData';
import { getSportIcon, SportCoverImage } from '../components/SportVisual';
import { QuickImageModal } from '../components/QuickImageModal';
import { SafeRichText } from '../lib/safeContent';

type LabTab = 'overview' | 'fitt' | 'planner' | 'calculator' | 'nutrition' | 'assessment';

const PLATE_DATA = [
  { name: 'Sayur & Buah', value: 50, color: '#38B66B', note: 'Vitamin, mineral, serat, dan cairan alami.' },
  { name: 'Karbohidrat / Pokok', value: 30, color: '#FFC83D', note: 'Sumber energi utama untuk belajar & bermain.' },
  { name: 'Protein (Lauk)', value: 20, color: '#FF8A26', note: 'Mendukung pertumbuhan & pemulihan otot.' },
];

export function SportSciencePage() {
  const {
    siteSettings,
    sportScience,
    trainingPlans,
    fitnessAssessments,
    isGuruOrAdmin,
    saveSiteSettings,
    upsertSportScience,
    saveTrainingPlan,
    deleteTrainingPlan,
    addFitnessAssessment,
    deleteFitnessAssessment,
    openAiDrawer,
    pushToast,
  } = useApp();

  const [tab, setTab] = useState<LabTab>('overview');
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [imgEditTarget, setImgEditTarget] = useState<{
    title: string;
    subtitle?: string;
    initialUrl: string;
    defaultUrl?: string;
    sportTag?: string;
    onSave: (url: string) => Promise<void>;
  } | null>(null);

  // Interactive FITT Zone Simulator
  const [freq, setFreq] = useState(3);
  const [intensity, setIntensity] = useState(6); // 1–10 RPE scale
  const [duration, setDuration] = useState(35);

  const fittChartData = useMemo(
    () => [
      { name: 'Frekuensi', score: Math.round((freq / 7) * 100) },
      { name: 'Intensitas', score: Math.round((intensity / 10) * 100) },
      { name: 'Durasi', score: Math.round((Math.min(duration, 60) / 60) * 100) },
      { name: 'Beban Sesi', score: Math.min(100, Math.round((intensity * duration) / 5)) },
    ],
    [freq, intensity, duration],
  );

  // Interactive Calculators
  const [calcDist, setCalcDist] = useState(100);
  const [calcTime, setCalcTime] = useState(20);
  const [calcAge, setCalcAge] = useState(14);
  const [calcRestHr, setCalcRestHr] = useState(72);
  const [convMeters, setConvMeters] = useState(100);
  const [activeMinsDay, setActiveMinsDay] = useState(45);

  const speedMs = calcTime > 0 ? calcDist / calcTime : 0;
  const speedKmh = speedMs * 3.6;
  const estHrMax = Math.max(150, 220 - calcAge);
  const zoneModerateLow = Math.round(estHrMax * 0.6);
  const zoneModerateHigh = Math.round(estHrMax * 0.75);

  // Training Planner state
  const [planSport, setPlanSport] = useState('Bola Basket');
  const [planGoal, setPlanGoal] = useState('Meningkatkan kelincahan dan koordinasi dasar');
  const [planComponent, setPlanComponent] = useState('Kelincahan');
  const [planDuration, setPlanDuration] = useState(40);
  const [planFreq, setPlanFreq] = useState(3);
  const [planIntensity, setPlanIntensity] = useState('Sedang');

  // Teacher Fitness Assessment Logger
  const [faName, setFaName] = useState('');
  const [faGrade, setFaGrade] = useState('Kelas VIII');
  const [faType, setFaType] = useState('Lari 60 m');
  const [faValue, setFaValue] = useState('');
  const [faUnit, setFaUnit] = useState('detik');
  const [faNotes, setFaNotes] = useState('');

  const activeModule = sportScience.find((m) => m.id === selectedModuleId) || sportScience[0];

  const handleSaveGeneratedPlan = async () => {
    await saveTrainingPlan({
      title: `Rencana ${planSport} (${planDuration} mnt)`,
      sportType: planSport,
      goal: planGoal,
      physicalComponent: planComponent,
      durationMinutes: planDuration,
      frequencyPerWeek: planFreq,
      intensity: planIntensity,
      method: planIntensity === 'Ringan' ? 'Latihan Berkelanjutan Ringan' : 'Sirkuit & Drill Bertahap',
      warmup: `Pemanasan 7 menit: jalan cepat/jogging santai dan peregangan dinamis sendi utama untuk ${planSport}.`,
      mainActivity: `Aktivitas inti ${Math.max(10, planDuration - 12)} menit: drill teknik ${planSport} dikombinasikan dengan latihan ${planComponent.toLowerCase()} pada intensitas ${planIntensity.toLowerCase()}.`,
      cooldown: 'Pendinginan 5 menit: jalan santai, atur napas perlahan, dan peregangan statis otot utama.',
      safetyNotes: 'Bawa air minum, gunakan sepatu sesuai lapangan, dan berhenti jika terasa nyeri tajam atau pusing.',
      isTemplate: isGuruOrAdmin,
    });
  };

  const handleAddAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!faName.trim() || !faValue) {
      pushToast('error', 'Isi nama siswa dan angka hasil tes.');
      return;
    }
    await addFitnessAssessment({
      studentName: faName,
      grade: faGrade,
      testType: faType,
      metricValue: Number(faValue),
      metricUnit: faUnit,
      ageContext: 'Usia SMP (12–15 tahun)',
      notes: faNotes,
      testDate: new Date().toISOString().slice(0, 10),
    });
    setFaName('');
    setFaValue('');
    setFaNotes('');
  };

  return (
    <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 animate-fade-up space-y-8">
      {/* Lab Hero */}
      <section className="rounded-[26px] overflow-hidden bg-[#142B4A] text-white grid lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
          <div className="text-xs font-mono font-semibold text-[#32C7C5] tracking-wider mb-3">
            SPORT SCIENCE LAB
          </div>
          <h1 className="font-display font-extrabold text-3xl sm:text-4xl leading-tight text-balance mb-4">
            Understand Your Body, Improve Your Performance.
          </h1>
          <p className="text-sm sm:text-[15.5px] text-[#C5D6EC] leading-relaxed mb-7">
            Laboratorium edukasi interaktif untuk memahami fisiologi gerak, biomekanika sederhana, gizi seimbang, prinsip FITT, dan pemulihan aman.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => openAiDrawer({ mode: 'science' })}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#32C7C5] hover:bg-[#27AEAC] text-[#142B4A] font-display font-bold text-sm transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              AI Sport Science Assistant
            </button>
            <button
              onClick={() => setTab('calculator')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition-colors cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
              Buka Kalkulator Lab
            </button>
          </div>
        </div>
        <div className="lg:col-span-6 min-h-[260px] relative">
          <SportCoverImage
            src={siteSettings.scienceHeroImageUrl || SCIENCE_LAB_IMAGE}
            alt="Laboratorium Sport Science modern"
            sportTag="Sport Science"
            className="w-full h-full"
          />
          {isGuruOrAdmin && (
            <button
              type="button"
              onClick={() =>
                setImgEditTarget({
                  title: 'Banner Hero Sport Science Lab',
                  subtitle: 'Gambar utama di halaman Sport Science Lab',
                  initialUrl: siteSettings.scienceHeroImageUrl || SCIENCE_LAB_IMAGE,
                  defaultUrl: SCIENCE_LAB_IMAGE,
                  sportTag: 'Sport Science',
                  onSave: async (url) => {
                    await saveSiteSettings({ ...siteSettings, scienceHeroImageUrl: url });
                  },
                })
              }
              className="absolute top-4 right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-xs font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
              title="Ganti banner Sport Science Lab"
            >
              <ImageIcon className="w-3.5 h-3.5 text-[#32C7C5]" />
              Ganti Banner
            </button>
          )}
        </div>
      </section>

      {/* Lab Segmented Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {(
          [
            ['overview', `${sportScience.length} Modul Sains`],
            ['fitt', 'Zona Latihan FITT'],
            ['planner', 'Training Planner'],
            ['calculator', 'Kalkulator Edukatif'],
            ['nutrition', 'Sports Nutrition'],
            ...(isGuruOrAdmin ? [['assessment', 'Catat Tes Kebugaran (Guru)'] as const] : []),
          ] as Array<[LabTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === id
                ? 'bg-[#142B4A] text-white'
                : 'bg-white border border-[#E2EAF5] text-[#4F6583] hover:text-[#142B4A]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: 10 MODULES */}
      {tab === 'overview' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 grid sm:grid-cols-2 gap-4">
            {sportScience.map((mod) => {
              const selected = activeModule?.id === mod.id;
              return (
                <div
                  key={mod.id}
                  onClick={() => setSelectedModuleId(mod.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedModuleId(mod.id);
                    }
                  }}
                  className={`relative text-left rounded-[20px] overflow-hidden border transition-all cursor-pointer flex flex-col ${
                    selected
                      ? 'bg-[#142B4A] text-white border-[#142B4A]'
                      : 'bg-white text-[#142B4A] border-[#E2EAF5] hover:border-[#1769FF]/45'
                  }`}
                >
                  {mod.thumbnailUrl && (
                    <div className="h-28 w-full overflow-hidden relative">
                      <SportCoverImage
                        src={mod.thumbnailUrl}
                        alt={mod.title}
                        sportTag={mod.category}
                        className="w-full h-full"
                      />
                    </div>
                  )}
                  {isGuruOrAdmin && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const def = DEFAULT_SPORT_SCIENCE.find((d) => d.id === mod.id);
                        setImgEditTarget({
                          title: mod.title,
                          subtitle: `Sport Science · ${mod.category}`,
                          initialUrl: mod.thumbnailUrl || '',
                          defaultUrl: def?.thumbnailUrl || '',
                          sportTag: mod.category,
                          onSave: async (url) => {
                            await upsertSportScience({ ...mod, thumbnailUrl: url });
                            setSelectedModuleId(mod.id);
                          },
                        });
                      }}
                      className={`absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold backdrop-blur-sm border transition-colors cursor-pointer ${
                        mod.thumbnailUrl
                          ? 'bg-[#142B4A]/80 hover:bg-[#142B4A] text-white border-white/25'
                          : selected
                            ? 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                            : 'bg-[#F5F8FC] hover:bg-[#E9F4FF] text-[#1769FF] border-[#DCE6F4]'
                      }`}
                      title={mod.thumbnailUrl ? 'Ganti gambar modul ini' : 'Tambah gambar modul ini'}
                    >
                      <ImageIcon className="w-3 h-3" />
                      {mod.thumbnailUrl ? 'Ganti' : 'Foto'}
                    </button>
                  )}
                  <div className="p-5">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white mb-3"
                      style={{ backgroundColor: mod.colorHex || '#1769FF' }}
                    >
                      {getSportIcon(mod.iconKey, 'w-5 h-5')}
                    </span>
                    <div className="font-display font-bold text-[15px] mb-1 pr-12">{mod.title}</div>
                    <p className={`text-xs line-clamp-2 leading-relaxed ${selected ? 'text-[#C5D6EC]' : 'text-[#647A96]'}`}>
                      {mod.summary}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {activeModule && (
            <div className="lg:col-span-5 bg-white rounded-[24px] border border-[#E2EAF5] overflow-hidden lg:sticky lg:top-20">
              {activeModule.thumbnailUrl && (
                <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#E2EAF5] relative">
                  <SportCoverImage
                    src={activeModule.thumbnailUrl}
                    alt={activeModule.title}
                    sportTag={activeModule.category}
                    className="w-full h-full"
                  />
                  {isGuruOrAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        const def = DEFAULT_SPORT_SCIENCE.find((d) => d.id === activeModule.id);
                        setImgEditTarget({
                          title: activeModule.title,
                          subtitle: `Sport Science · ${activeModule.category}`,
                          initialUrl: activeModule.thumbnailUrl || '',
                          defaultUrl: def?.thumbnailUrl || '',
                          sportTag: activeModule.category,
                          onSave: async (url) => {
                            await upsertSportScience({ ...activeModule, thumbnailUrl: url });
                            setSelectedModuleId(activeModule.id);
                          },
                        });
                      }}
                      className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#142B4A]/80 hover:bg-[#142B4A] text-white text-xs font-semibold backdrop-blur-sm border border-white/25 transition-colors cursor-pointer"
                      title="Ganti gambar modul"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#32C7C5]" />
                      Ganti Gambar
                    </button>
                  )}
                </div>
              )}
              <div className="p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[#1769FF]">{activeModule.category}</div>
                {isGuruOrAdmin && !activeModule.thumbnailUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      const def = DEFAULT_SPORT_SCIENCE.find((d) => d.id === activeModule.id);
                      setImgEditTarget({
                        title: activeModule.title,
                        subtitle: `Sport Science · ${activeModule.category}`,
                        initialUrl: activeModule.thumbnailUrl || '',
                        defaultUrl: def?.thumbnailUrl || '',
                        sportTag: activeModule.category,
                        onSave: async (url) => {
                          await upsertSportScience({ ...activeModule, thumbnailUrl: url });
                          setSelectedModuleId(activeModule.id);
                        },
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#E9F4FF] hover:bg-[#D6EBFF] text-[#1769FF] text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    <ImageIcon className="w-3 h-3" />
                    Tambah Foto
                  </button>
                )}
              </div>
              <h2 className="font-display font-extrabold text-2xl text-[#142B4A]">{activeModule.title}</h2>
              <SafeRichText content={activeModule.content} className="text-sm [&_p]:text-sm" />
              {activeModule.keyFormula && (
                <div className="bg-[#142B4A] text-[#32C7C5] font-mono text-xs p-4 rounded-xl">
                  {activeModule.keyFormula}
                </div>
              )}
              <div className="bg-[#E9F4FF]/70 rounded-xl p-4 text-xs text-[#142B4A] leading-relaxed">
                <strong>Coba Aktivitas:</strong> {activeModule.exampleActivity}
              </div>
              <div className="text-[11px] text-[#647A96] leading-relaxed">
                <strong>Catatan Keselamatan:</strong> {activeModule.safetyNote}
              </div>
              <button
                onClick={() =>
                  openAiDrawer({
                    mode: 'science',
                    contextTitle: activeModule.title,
                    prefill: `Jelaskan ${activeModule.title} dengan contoh sederhana untuk siswa SMP.`,
                  })
                }
                className="w-full py-2.5 rounded-xl bg-[#1769FF] text-white text-xs font-semibold hover:bg-[#0E50CC] cursor-pointer"
              >
                Tanya AI Tentang Topik Ini
              </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: FITT SIMULATOR */}
      {tab === 'fitt' && (
        <div className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white rounded-[24px] border border-[#E2EAF5] p-6 sm:p-8 flex flex-col">
            <h2 className="font-display font-bold text-xl text-[#142B4A] mb-1">
              Visualisasi Interaktif Prinsip FITT
            </h2>
            <p className="text-xs text-[#647A96] mb-5">
              Geser parameter untuk melihat keseimbangan beban sesi latihan edukatif.
            </p>
            <div className="h-64 flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fittChartData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2EAF5" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4F6583' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#647A96' }} />
                  <Tooltip />
                  <Bar dataKey="score" radius={[10, 10, 0, 0]}>
                    {fittChartData.map((entry, idx) => (
                      <Cell key={entry.name} fill={['#1769FF', '#FF8A26', '#32C7C5', '#38B66B'][idx % 4]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white rounded-[24px] border border-[#E2EAF5] p-6 sm:p-8 space-y-6">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="font-semibold text-[#142B4A]">Frequency (Frekuensi)</span>
                <span className="font-mono text-[#1769FF] tabular-nums">{freq} hari / minggu</span>
              </div>
              <input
                type="range"
                min={1}
                max={7}
                value={freq}
                onChange={(e) => setFreq(Number(e.target.value))}
                className="w-full pjok-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="font-semibold text-[#142B4A]">Intensity (Tingkat Usaha 1–10)</span>
                <span className="font-mono text-[#FF8A26] tabular-nums">{intensity} / 10</span>
              </div>
              <input
                type="range"
                min={1}
                max={10}
                value={intensity}
                onChange={(e) => setIntensity(Number(e.target.value))}
                className="w-full pjok-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="font-semibold text-[#142B4A]">Time (Durasi Sesi)</span>
                <span className="font-mono text-[#32C7C5] tabular-nums">{duration} menit</span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                step={5}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full pjok-slider"
              />
            </div>

            <div className="bg-[#E9F4FF]/70 rounded-2xl p-4 text-xs text-[#142B4A] leading-relaxed">
              <strong>Interpretasi Edukatif:</strong>{' '}
              {intensity <= 4
                ? 'Intensitas ringan — cocok untuk pemanasan, pemulihan aktif, dan membangun kebiasaan gerak harian.'
                : intensity <= 7
                  ? 'Intensitas sedang — ideal untuk pelajar SMP; napas sedikit cepat tetapi masih bisa berbicara kalimat pendek.'
                  : 'Intensitas menantang — pastikan disertai pemanasan cukup, hidrasi, dan waktu pemulihan ekstra.'}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TRAINING PLANNER */}
      {tab === 'planner' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white rounded-[24px] border border-[#E2EAF5] p-6 space-y-4">
            <h2 className="font-display font-bold text-xl text-[#142B4A]">Buat Rancangan Sesi</h2>
            <div>
              <label className="text-xs font-semibold text-[#142B4A] block mb-1">Cabang / Jenis Olahraga</label>
              <input
                value={planSport}
                onChange={(e) => setPlanSport(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-[#142B4A] block mb-1">Tujuan Latihan</label>
              <input
                value={planGoal}
                onChange={(e) => setPlanGoal(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[#142B4A] block mb-1">Komponen Fisik</label>
                <select
                  value={planComponent}
                  onChange={(e) => setPlanComponent(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white"
                >
                  <option>Daya Tahan</option>
                  <option>Kelincahan</option>
                  <option>Kekuatan Dasar</option>
                  <option>Kelentukan</option>
                  <option>Koordinasi</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-[#142B4A] block mb-1">Intensitas</label>
                <select
                  value={planIntensity}
                  onChange={(e) => setPlanIntensity(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white"
                >
                  <option>Ringan</option>
                  <option>Sedang</option>
                  <option>Sedang – Menantang</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-[#142B4A] block mb-1">Durasi (menit)</label>
                <input
                  type="number"
                  min={15}
                  max={120}
                  value={planDuration}
                  onChange={(e) => setPlanDuration(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-[#142B4A] block mb-1">Frekuensi / minggu</label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  value={planFreq}
                  onChange={(e) => setPlanFreq(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm tabular-nums"
                />
              </div>
            </div>
            <button
              onClick={handleSaveGeneratedPlan}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#1769FF] hover:bg-[#0E50CC] text-white font-display font-semibold text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Simpan Rancangan Sesi
            </button>
          </div>

          <div className="lg:col-span-7 space-y-4">
            <h3 className="font-display font-bold text-lg text-[#142B4A]">Template & Rencana Tersimpan</h3>
            {trainingPlans.map((plan) => (
              <div key={plan.id} className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#647A96]">
                      {plan.sportType} · {plan.durationMinutes} mnt · {plan.frequencyPerWeek}x/minggu · {plan.intensity}
                    </div>
                    <h4 className="font-display font-bold text-base text-[#142B4A] mt-0.5">{plan.title}</h4>
                  </div>
                  {(isGuruOrAdmin || plan.ownerId === 'guest') && (
                    <button
                      onClick={() => deleteTrainingPlan(plan.id)}
                      className="text-[#8499B5] hover:text-[#D93850] cursor-pointer"
                      aria-label="Hapus rencana"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-[#F5F8FC] rounded-xl p-3">
                    <strong className="text-[#142B4A] block mb-1">Pemanasan</strong>
                    <p className="text-[#4F6583] leading-relaxed">{plan.warmup}</p>
                  </div>
                  <div className="bg-[#E9F4FF]/70 rounded-xl p-3">
                    <strong className="text-[#142B4A] block mb-1">Aktivitas Inti</strong>
                    <p className="text-[#4F6583] leading-relaxed">{plan.mainActivity}</p>
                  </div>
                  <div className="bg-[#38B66B]/10 rounded-xl p-3">
                    <strong className="text-[#142B4A] block mb-1">Pendinginan</strong>
                    <p className="text-[#4F6583] leading-relaxed">{plan.cooldown}</p>
                  </div>
                </div>
                <p className="text-[11px] text-[#647A96]">Keselamatan: {plan.safetyNotes}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: EDUCATIVE CALCULATORS */}
      {tab === 'calculator' && (
        <div className="space-y-4">
          <p className="text-xs text-[#647A96] bg-[#E9F4FF]/60 px-4 py-3 rounded-xl">
            Seluruh kalkulator berikut bersifat <strong>edukatif</strong> untuk memahami konsep fisika gerak dan fisiologi dasar, bukan diagnosis medis atau resep latihan individual.
          </p>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Speed Calculator */}
            <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4">
              <h3 className="font-display font-bold text-base text-[#142B4A]">Kecepatan Rata-Rata</h3>
              <div className="text-xs font-mono text-[#1769FF] bg-[#F5F8FC] px-3 py-2 rounded-lg">v = s / t</div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#647A96] block mb-1">Jarak (m)</label>
                  <input
                    type="number"
                    value={calcDist}
                    onChange={(e) => setCalcDist(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#647A96] block mb-1">Waktu (detik)</label>
                  <input
                    type="number"
                    value={calcTime}
                    onChange={(e) => setCalcTime(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm tabular-nums"
                  />
                </div>
              </div>
              <div className="pt-2 border-t border-[#EDF2F8] flex justify-between items-baseline">
                <span className="font-display font-extrabold text-2xl text-[#142B4A] tabular-nums">
                  {speedMs.toFixed(2)} m/s
                </span>
                <span className="text-xs font-mono text-[#647A96] tabular-nums">({speedKmh.toFixed(1)} km/jam)</span>
              </div>
            </div>

            {/* Heart Rate Concept */}
            <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4">
              <h3 className="font-display font-bold text-base text-[#142B4A]">Konsep Denyut Nadi</h3>
              <div className="text-xs font-mono text-[#FF647C] bg-[#F5F8FC] px-3 py-2 rounded-lg">
                HRmax ≈ 220 − Usia
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-[#647A96] block mb-1">Usia (tahun)</label>
                  <input
                    type="number"
                    min={10}
                    max={25}
                    value={calcAge}
                    onChange={(e) => setCalcAge(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-[#647A96] block mb-1">Nadi Istirahat</label>
                  <input
                    type="number"
                    value={calcRestHr}
                    onChange={(e) => setCalcRestHr(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm tabular-nums"
                  />
                </div>
              </div>
              <div className="pt-2 border-t border-[#EDF2F8] space-y-1 text-xs">
                <div className="font-display font-bold text-lg text-[#142B4A] tabular-nums">
                  HRmax ≈ {estHrMax} bpm
                </div>
                <div className="text-[#647A96] tabular-nums">
                  Zona sedang (60–75%): {zoneModerateLow}–{zoneModerateHigh} bpm
                </div>
              </div>
            </div>

            {/* Unit Converter & Activity Index */}
            <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4">
              <h3 className="font-display font-bold text-base text-[#142B4A]">Konversi Jarak & Gerak Harian</h3>
              <div>
                <label className="text-[11px] text-[#647A96] block mb-1">Konversi Meter → Km & Yard</label>
                <input
                  type="number"
                  value={convMeters}
                  onChange={(e) => setConvMeters(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-[#DCE6F4] text-sm tabular-nums"
                />
                <div className="text-xs text-[#4F6583] mt-1.5 font-mono tabular-nums">
                  {(convMeters / 1000).toFixed(3)} km · {(convMeters * 1.0936).toFixed(1)} yard
                </div>
              </div>
              <div className="pt-3 border-t border-[#EDF2F8]">
                <label className="text-[11px] text-[#647A96] block mb-1">
                  Menit Gerak Aktif / Hari (WHO remaja: 60 mnt)
                </label>
                <input
                  type="range"
                  min={0}
                  max={120}
                  value={activeMinsDay}
                  onChange={(e) => setActiveMinsDay(Number(e.target.value))}
                  className="w-full pjok-slider"
                />
                <div className="flex justify-between text-xs mt-1.5 tabular-nums">
                  <span className="font-semibold text-[#142B4A]">{activeMinsDay} menit</span>
                  <span className={activeMinsDay >= 60 ? 'text-[#38B66B] font-semibold' : 'text-[#FF8A26] font-semibold'}>
                    {Math.round((activeMinsDay / 60) * 100)}% target harian
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SPORTS NUTRITION */}
      {tab === 'nutrition' && (
        <div className="grid lg:grid-cols-12 gap-6 items-center bg-white rounded-[26px] border border-[#E2EAF5] p-6 sm:p-10">
          <div className="lg:col-span-5 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={PLATE_DATA} dataKey="value" innerRadius={56} outerRadius={90} paddingAngle={3}>
                  {PLATE_DATA.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="lg:col-span-7 space-y-5">
            <div>
              <div className="text-xs font-semibold text-[#38B66B] mb-1">Pedoman Gizi Seimbang Remaja</div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#142B4A]">
                Isi Piringku untuk Energi Optimal
              </h2>
              <p className="text-sm text-[#4F6583] mt-2 leading-relaxed">
                Remaja yang aktif bergerak membutuhkan asupan seimbang tanpa diet ketat atau pembatasan makan ekstrem.
              </p>
            </div>
            <div className="space-y-3">
              {PLATE_DATA.map((item) => (
                <div key={item.name} className="flex items-start gap-3">
                  <span className="w-3.5 h-3.5 rounded mt-1 shrink-0" style={{ backgroundColor: item.color }} />
                  <div>
                    <div className="text-sm font-bold text-[#142B4A] tabular-nums">
                      {item.name} — {item.value}% porsi
                    </div>
                    <p className="text-xs text-[#647A96]">{item.note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: TEACHER FITNESS ASSESSMENT LOGGER */}
      {tab === 'assessment' && isGuruOrAdmin && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAddAssessment}
            className="lg:col-span-5 bg-white rounded-[24px] border border-[#E2EAF5] p-6 space-y-4"
          >
            <h3 className="font-display font-bold text-lg text-[#142B4A] flex items-center gap-2">
              <ClipboardList className="w-4.5 h-4.5 text-[#1769FF]" />
              Catat Hasil Tes Kebugaran
            </h3>
            <p className="text-xs text-[#647A96]">
              Hanya pencatatan perkembangan edukatif oleh guru (tanpa diagnosis medis otomatis).
            </p>
            <input
              required
              value={faName}
              onChange={(e) => setFaName(e.target.value)}
              placeholder="Nama siswa"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={faGrade}
                onChange={(e) => setFaGrade(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white"
              >
                <option>Kelas VII</option>
                <option>Kelas VIII</option>
                <option>Kelas IX</option>
              </select>
              <select
                value={faType}
                onChange={(e) => {
                  setFaType(e.target.value);
                  setFaUnit(e.target.value.includes('Lari') || e.target.value.includes('Shuttle') ? 'detik' : 'repetisi');
                }}
                className="px-3 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white"
              >
                <option>Lari 60 m</option>
                <option>Shuttle Run</option>
                <option>Sit-up 60 dtk</option>
                <option>Push-up 60 dtk</option>
                <option>Lompat Tegak</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                type="number"
                step="0.1"
                value={faValue}
                onChange={(e) => setFaValue(e.target.value)}
                placeholder="Nilai hasil"
                className="px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm tabular-nums"
              />
              <input
                value={faUnit}
                onChange={(e) => setFaUnit(e.target.value)}
                placeholder="Satuan"
                className="px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={faNotes}
              onChange={(e) => setFaNotes(e.target.value)}
              placeholder="Catatan konteks usia/kondisi pelaksanaan…"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#1769FF] text-white font-semibold text-sm hover:bg-[#0E50CC] cursor-pointer"
            >
              Simpan Catatan Tes
            </button>
          </form>

          <div className="lg:col-span-7 bg-white rounded-[24px] border border-[#E2EAF5] p-6 overflow-x-auto">
            <h3 className="font-display font-bold text-lg text-[#142B4A] mb-4">Riwayat Tes Tercatat</h3>
            {fitnessAssessments.length === 0 ? (
              <p className="text-xs text-[#647A96] py-8 text-center">Belum ada catatan hasil tes kebugaran.</p>
            ) : (
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#E2EAF5] text-[#647A96]">
                    <th className="py-2 pr-3">Siswa</th>
                    <th className="py-2 pr-3">Tes</th>
                    <th className="py-2 pr-3">Hasil</th>
                    <th className="py-2 pr-3">Tanggal</th>
                    <th className="py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F8]">
                  {fitnessAssessments.map((fa) => (
                    <tr key={fa.id}>
                      <td className="py-2.5 pr-3 font-semibold text-[#142B4A]">
                        {fa.studentName}
                        <div className="text-[11px] font-normal text-[#647A96]">{fa.grade}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-[#4F6583]">{fa.testType}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-[#1769FF] font-semibold">
                        {fa.metricValue} {fa.metricUnit}
                      </td>
                      <td className="py-2.5 pr-3 text-[#647A96] tabular-nums">{fa.testDate}</td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => deleteFitnessAssessment(fa.id)}
                          className="text-[#8499B5] hover:text-[#D93850] cursor-pointer"
                          aria-label="Hapus catatan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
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
