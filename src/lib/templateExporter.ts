import * as XLSX from 'xlsx';
import {
  AlignmentType,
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
  ExtracurricularItem,
  MaterialItem,
  NewsArticle,
  SportScienceModule,
} from '../types/pjok';

export interface TemplateFieldGuide {
  kolom: string;
  wajib: string;
  keterangan: string;
  contoh: string;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function buildWorkbook(
  templateSheetName: string,
  rows: Record<string, string | number | boolean>[],
  colWidths: number[],
  guideRows: TemplateFieldGuide[],
  filename: string
) {
  const wb = XLSX.utils.book_new();
  const wsData = XLSX.utils.json_to_sheet(rows);
  wsData['!cols'] = colWidths.map((wch) => ({ wch }));
  XLSX.utils.book_append_sheet(wb, wsData, templateSheetName);

  const wsGuide = XLSX.utils.json_to_sheet(
    guideRows.map((g) => ({
      'Nama Kolom': g.kolom,
      Status: g.wajib,
      'Panduan Pengisian': g.keterangan,
      Contoh: g.contoh,
    }))
  );
  wsGuide['!cols'] = [{ wch: 24 }, { wch: 12 }, { wch: 52 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan Pengisian');

  XLSX.writeFile(wb, filename);
}

const CELL_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'DCE6F4' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'DCE6F4' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'DCE6F4' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'DCE6F4' },
};

function makeHeaderCell(text: string, widthPct: number): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: '142B4A' },
    borders: CELL_BORDER,
    margins: { top: 120, bottom: 120, left: 160, right: 160 },
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: true,
            color: 'FFFFFF',
            size: 20,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function makeBodyCell(
  text: string,
  widthPct: number,
  options?: { bold?: boolean; shaded?: boolean; color?: string }
): TableCell {
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: options?.shaded
      ? { type: ShadingType.CLEAR, color: 'auto', fill: 'F5F8FC' }
      : undefined,
    borders: CELL_BORDER,
    margins: { top: 100, bottom: 100, left: 160, right: 160 },
    children: [
      new Paragraph({
        spacing: { line: 276 },
        children: [
          new TextRun({
            text: text || '-',
            bold: options?.bold ?? false,
            color: options?.color ?? '142B4A',
            size: 20,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

async function buildWordDocument(params: {
  title: string;
  subtitle: string;
  accentHex: string;
  instructions: string[];
  records: Array<{ heading: string; fields: Array<[string, string]> }>;
  filename: string;
}) {
  const children: Array<Paragraph | Table> = [
    new Paragraph({
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: 'PJOK DIGITAL — TEMPLATE ADMINISTRATOR CMS',
          bold: true,
          color: params.accentHex.replace('#', ''),
          size: 18,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: params.title,
          bold: true,
          color: '142B4A',
          size: 36,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 220 },
      children: [
        new TextRun({
          text: params.subtitle,
          color: '4F6583',
          size: 21,
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      spacing: { before: 80, after: 80 },
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'E9F4FF' },
      border: {
        left: { style: BorderStyle.SINGLE, size: 18, color: '1769FF' },
      },
      indent: { left: 120, right: 120 },
      children: [
        new TextRun({
          text: 'Petunjuk Pengisian:',
          bold: true,
          color: '142B4A',
          size: 20,
          font: 'Calibri',
        }),
      ],
    }),
    ...params.instructions.map(
      (line) =>
        new Paragraph({
          spacing: { after: 60 },
          indent: { left: 260 },
          children: [
            new TextRun({
              text: `• ${line}`,
              color: '334E6F',
              size: 19,
              font: 'Calibri',
            }),
          ],
        })
    ),
    new Paragraph({ spacing: { after: 160 }, children: [] }),
  ];

  params.records.forEach((rec, idx) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: idx === 0 ? 40 : 280, after: 120 },
        children: [
          new TextRun({
            text: rec.heading,
            bold: true,
            color: '142B4A',
            size: 24,
            font: 'Calibri',
          }),
        ],
      })
    );

    const rows = [
      new TableRow({
        tableHeader: true,
        children: [
          makeHeaderCell('Kolom / Bagian', 30),
          makeHeaderCell('Isi / Contoh Pengisian', 70),
        ],
      }),
      ...rec.fields.map(
        ([label, val], rowIdx) =>
          new TableRow({
            children: [
              makeBodyCell(label, 30, {
                bold: true,
                shaded: rowIdx % 2 === 0,
                color: '142B4A',
              }),
              makeBodyCell(val, 70, {
                shaded: rowIdx % 2 === 0,
                color: '2E4665',
              }),
            ],
          })
      ),
    ];

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows,
      })
    );
  });

  children.push(
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      spacing: { before: 320 },
      children: [
        new TextRun({
          text: `Diunduh dari PJOK Digital · ${getDateStamp()}`,
          italics: true,
          color: '647A96',
          size: 17,
          font: 'Calibri',
        }),
      ],
    })
  );

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  saveBlob(blob, params.filename);
}

/* ============================================================
 * 1. TEMPLATE MATERI PJOK
 * ============================================================ */
const MATERIAL_GUIDE: TemplateFieldGuide[] = [
  { kolom: 'Judul Materi', wajib: 'Wajib', keterangan: 'Judul modul pembelajaran PJOK yang jelas dan menarik.', contoh: 'Teknik Dasar Passing Sepak Bola' },
  { kolom: 'Kategori', wajib: 'Wajib', keterangan: 'Permainan Bola Besar / Bola Kecil / Atletik / Kebugaran Jasmani / Senam / Aktivitas Air / Kesehatan.', contoh: 'Permainan Bola Besar' },
  { kolom: 'Cabang Olahraga', wajib: 'Wajib', keterangan: 'Nama cabang olahraga atau topik spesifik.', contoh: 'Sepak Bola' },
  { kolom: 'Kelas', wajib: 'Wajib', keterangan: 'Pilih: Kelas VII, Kelas VIII, Kelas IX, atau Semua Kelas.', contoh: 'Kelas VII' },
  { kolom: 'Semester', wajib: 'Opsional', keterangan: 'Pilih: Ganjil, Genap, atau Keduanya.', contoh: 'Ganjil' },
  { kolom: 'Kurikulum', wajib: 'Opsional', keterangan: 'Acuan kurikulum pembelajaran.', contoh: 'Kurikulum Merdeka' },
  { kolom: 'Tingkat Kesulitan', wajib: 'Opsional', keterangan: 'Pilih: Pemula, Menengah, atau Lanjutan.', contoh: 'Pemula' },
  { kolom: 'Durasi (Menit)', wajib: 'Opsional', keterangan: 'Estimasi durasi belajar dalam angka menit.', contoh: '25' },
  { kolom: 'Ringkasan', wajib: 'Wajib', keterangan: 'Ringkasan 1–2 kalimat yang tampil pada kartu materi.', contoh: 'Mempelajari variasi umpan kaki bagian dalam, luar, dan punggung kaki.' },
  { kolom: 'Tujuan Pembelajaran', wajib: 'Opsional', keterangan: 'Pisahkan setiap poin dengan tanda titik koma (;).', contoh: 'Menjelaskan sikap awal passing; Mempraktikkan umpan akurat 10 meter' },
  { kolom: 'Isi Materi Inti', wajib: 'Wajib', keterangan: 'Materi utama (boleh gunakan format Markdown sederhana: ## Heading, **tebal**, - list).', contoh: '## Pengertian\\nPassing adalah keterampilan dasar...' },
  { kolom: 'Tahapan Teknik', wajib: 'Opsional', keterangan: 'Langkah pelaksanaan berurutan dipisahkan tanda titik koma (;).', contoh: 'Letakkan kaki tumpu di samping bola; Ayunkan kaki penendang' },
  { kolom: 'Kesalahan Umum', wajib: 'Opsional', keterangan: 'Daftar kesalahan umum dipisahkan tanda titik koma (;).', contoh: 'Kaki tumpu terlalu jauh; Pandangan tidak ke target' },
  { kolom: 'Tips Keselamatan', wajib: 'Opsional', keterangan: 'Instruksi pemanasan & pencegahan cedera.', contoh: 'Lakukan peregangan dinamis pergelangan kaki 5–8 menit.' },
  { kolom: 'Status', wajib: 'Wajib', keterangan: 'Pilih: published (tampil ke siswa) atau draft (simpan sementara).', contoh: 'published' },
];

export function downloadMaterialTemplateExcel(existing?: MaterialItem[]) {
  const rows =
    existing && existing.length > 0
      ? existing.map((m) => ({
          'Judul Materi': m.title,
          Kategori: m.category,
          'Cabang Olahraga': m.sportTag,
          Kelas: m.grade,
          Semester: m.semester,
          Kurikulum: m.curriculum,
          'Tingkat Kesulitan': m.difficulty,
          'Durasi (Menit)': m.durationMinutes,
          Ringkasan: m.summary,
          'Tujuan Pembelajaran': m.learningObjectives.join('; '),
          'Isi Materi Inti': m.coreContent,
          'Konsep Dasar': m.basicConcepts,
          'Penjelasan Teknik': m.techniqueExplanation,
          'Tahapan Teknik': m.executionSteps.join('; '),
          'Kesalahan Umum': m.commonMistakes.join('; '),
          'Peraturan Permainan': m.gameRules,
          'Tips Keselamatan': m.safetyTips,
          Manfaat: m.benefits,
          Refleksi: m.reflection,
          'URL Video': m.videoUrl || '',
          Status: m.status,
        }))
      : [
          {
            'Judul Materi': 'Contoh: Teknik Dasar Passing Sepak Bola',
            Kategori: 'Permainan Bola Besar',
            'Cabang Olahraga': 'Sepak Bola',
            Kelas: 'Kelas VII',
            Semester: 'Ganjil',
            Kurikulum: 'Kurikulum Merdeka',
            'Tingkat Kesulitan': 'Pemula',
            'Durasi (Menit)': 25,
            Ringkasan: 'Panduan langkah demi langkah melakukan umpan kaki bagian dalam secara akurat.',
            'Tujuan Pembelajaran': 'Menjelaskan sikap awal passing; Mempraktikkan umpan pendek secara berpasangan',
            'Isi Materi Inti': '## Pengantar\nPassing adalah teknik fundamental dalam permainan beregu.',
            'Konsep Dasar': 'Akurasi tumpuan, keseimbangan badan, dan arah pergelangan kaki.',
            'Penjelasan Teknik': 'Gunakan kaki bagian dalam dengan dorongan terukur ke arah sasaran.',
            'Tahapan Teknik': 'Berdiri menghadap sasaran; Kaki tumpu sejajar bola; Ayun kaki penendang; Follow through',
            'Kesalahan Umum': 'Kaki tumpu terlalu belakang; Menendang tanpa melihat target',
            'Peraturan Permainan': 'Permainan beregu 11 lawan 11 di lapangan ukuran standar atau modifikasi SMP.',
            'Tips Keselamatan': 'Pemanasan dinamis 8 menit dan gunakan sepatu olahraga yang sesuai.',
            Manfaat: 'Melatih koordinasi mata-kaki, kelincahan, dan kerja sama tim.',
            Refleksi: 'Apa bagian tersulit saat mengarahkan umpan pada jarak 10 meter?',
            'URL Video': '',
            Status: 'published',
          },
        ];

  const isExport = Boolean(existing && existing.length > 0);
  buildWorkbook(
    'Template Materi',
    rows,
    [32, 22, 18, 13, 12, 20, 16, 14, 42, 38, 46, 32, 32, 38, 34, 34, 34, 32, 30, 26, 12],
    MATERIAL_GUIDE,
    isExport ? `data-materi-pjok-${getDateStamp()}.xlsx` : `template-materi-pjok-${getDateStamp()}.xlsx`
  );
}

export async function downloadMaterialTemplateWord(existing?: MaterialItem[]) {
  const isExport = Boolean(existing && existing.length > 0);
  const records = isExport
    ? (existing || []).map((m, i) => ({
        heading: `${i + 1}. ${m.title}`,
        fields: [
          ['Kategori / Cabang', `${m.category} · ${m.sportTag}`],
          ['Kelas / Semester', `${m.grade} · ${m.semester}`],
          ['Tingkat / Durasi', `${m.difficulty} · ${m.durationMinutes} menit`],
          ['Ringkasan', m.summary],
          ['Tujuan Pembelajaran', m.learningObjectives.join('\n')],
          ['Isi Materi Inti', m.coreContent],
          ['Konsep Dasar', m.basicConcepts],
          ['Tahapan Teknik', m.executionSteps.map((s, idx) => `${idx + 1}. ${s}`).join('\n')],
          ['Kesalahan Umum', m.commonMistakes.map((s) => `- ${s}`).join('\n')],
          ['Peraturan Permainan', m.gameRules],
          ['Tips Keselamatan', m.safetyTips],
          ['Manfaat & Refleksi', `${m.benefits}\nRefleksi: ${m.reflection}`],
          ['Status', m.status],
        ] as Array<[string, string]>,
      }))
    : [
        {
          heading: 'Formulir Materi PJOK (Salin tabel ini untuk menambah materi baru)',
          fields: [
            ['Judul Materi', 'Contoh: Teknik Dasar Passing Sepak Bola'],
            ['Kategori', 'Permainan Bola Besar'],
            ['Cabang Olahraga', 'Sepak Bola'],
            ['Kelas / Semester', 'Kelas VII / Ganjil'],
            ['Kurikulum', 'Kurikulum Merdeka'],
            ['Tingkat Kesulitan', 'Pemula / Menengah / Lanjutan'],
            ['Durasi Belajar', '25 menit'],
            ['Ringkasan Singkat', 'Tuliskan 1–2 kalimat gambaran umum materi.'],
            ['Tujuan Pembelajaran', '1. ...\n2. ...'],
            ['Isi Materi Inti', 'Tuliskan penjelasan utama (boleh sertakan subjudul dan poin).'],
            ['Konsep Dasar & Teknik', 'Uraikan konsep gerak dan penjelasan tekniknya.'],
            ['Tahapan Pelaksanaan', '1. Sikap awal...\n2. Gerak inti...\n3. Gerak lanjutan...'],
            ['Kesalahan Umum', '- ...\n- ...'],
            ['Peraturan & Keselamatan', 'Tuliskan aturan penting dan tips pemanasan/keselamatan.'],
            ['Manfaat & Refleksi', 'Manfaat kebugaran dan pertanyaan refleksi untuk siswa.'],
            ['Status Publikasi', 'published / draft'],
          ] as Array<[string, string]>,
        },
      ];

  await buildWordDocument({
    title: isExport ? 'Rekap Data Materi PJOK' : 'Template Materi Pembelajaran PJOK',
    subtitle: isExport
      ? `Berisi ${records.length} modul materi aktif dari sistem PJOK Digital.`
      : 'Gunakan dokumen ini untuk menyusun draf materi PJOK sebelum diinput ke Admin CMS.',
    accentHex: '#1769FF',
    instructions: [
      'Isi seluruh kolom wajib seperti Judul Materi, Kategori, Kelas, Ringkasan, dan Isi Materi Inti.',
      'Gunakan kalimat komunikatif yang mudah dipahami siswa jenjang SMP.',
      'Gandakan tabel di bawah jika Anda ingin menyiapkan lebih dari satu modul materi.',
    ],
    records,
    filename: isExport ? `data-materi-pjok-${getDateStamp()}.docx` : `template-materi-pjok-${getDateStamp()}.docx`,
  });
}

/* ============================================================
 * 2. TEMPLATE BERITA & INSPIRASI
 * ============================================================ */
const NEWS_GUIDE: TemplateFieldGuide[] = [
  { kolom: 'Judul Berita', wajib: 'Wajib', keterangan: 'Judul artikel berita atau kisah inspirasi olahraga.', contoh: 'Turnamen Futsal Antar Kelas SMP Berjalan Sportif' },
  { kolom: 'Kategori Berita', wajib: 'Wajib', keterangan: 'Kegiatan Sekolah / Prestasi / Tips Kesehatan / Inspirasi Atlet / Info Lomba.', contoh: 'Kegiatan Sekolah' },
  { kolom: 'Ringkasan', wajib: 'Wajib', keterangan: 'Lead berita 1–2 kalimat yang tampil di beranda.', contoh: 'Sebanyak 12 tim kelas VII hingga IX berpartisipasi dengan semangat sportivitas tinggi.' },
  { kolom: 'Isi Berita', wajib: 'Wajib', keterangan: 'Teks lengkap berita (mendukung format heading dan paragraf).', contoh: '## Jalannya Turnamen\\nPertandingan pembuka berlangsung meriah...' },
  { kolom: 'Penulis', wajib: 'Opsional', keterangan: 'Nama guru, jurnalis siswa, atau tim redaksi.', contoh: 'Redaksi PJOK Digital' },
  { kolom: 'Waktu Baca (Menit)', wajib: 'Opsional', keterangan: 'Estimasi waktu baca artikel dalam menit.', contoh: '3' },
  { kolom: 'Hero News', wajib: 'Opsional', keterangan: 'Isi YA jika ingin tampil sebagai berita utama, TIDAK jika biasa.', contoh: 'YA' },
  { kolom: 'Sport Inspiration', wajib: 'Opsional', keterangan: 'Isi YA jika termasuk artikel inspirasi olahraga.', contoh: 'TIDAK' },
  { kolom: 'Sumber Referensi', wajib: 'Opsional', keterangan: 'Tautan atau nama sumber resmi berita.', contoh: 'OSIS SMP Negeri' },
  { kolom: 'URL Thumbnail', wajib: 'Opsional', keterangan: 'Tautan gambar sampul berita jika ada.', contoh: '' },
  { kolom: 'Status', wajib: 'Wajib', keterangan: 'published atau draft.', contoh: 'published' },
];

export function downloadNewsTemplateExcel(existing?: NewsArticle[]) {
  const isExport = Boolean(existing && existing.length > 0);
  const rows = isExport
    ? (existing || []).map((n) => ({
        'Judul Berita': n.title,
        'Kategori Berita': n.category,
        Ringkasan: n.summary,
        'Isi Berita': n.content,
        Penulis: n.authorName,
        'Waktu Baca (Menit)': n.readMinutes,
        'Hero News': n.isHero ? 'YA' : 'TIDAK',
        'Sport Inspiration': n.isInspiration ? 'YA' : 'TIDAK',
        'Sumber Referensi': n.referenceSource || '',
        'URL Thumbnail': n.thumbnailUrl || '',
        Status: n.status,
      }))
    : [
        {
          'Judul Berita': 'Contoh: Classmeeting Olahraga SMP Sukses Digelar',
          'Kategori Berita': 'Kegiatan Sekolah',
          Ringkasan: 'Ratusan siswa antusias mengikuti lomba futsal, basket 3x3, dan estafet ceria.',
          'Isi Berita': 'Kegiatan classmeeting semester ini menekankan nilai sportivitas, kerja sama tim, dan gaya hidup aktif.\n\nSeluruh peserta wajib melakukan pemanasan bersama sebelum bertanding.',
          Penulis: 'Guru PJOK',
          'Waktu Baca (Menit)': 3,
          'Hero News': 'YA',
          'Sport Inspiration': 'TIDAK',
          'Sumber Referensi': 'Dokumentasi Sekolah',
          'URL Thumbnail': '',
          Status: 'published',
        },
      ];

  buildWorkbook(
    'Template Berita',
    rows,
    [36, 20, 42, 50, 20, 18, 12, 16, 26, 26, 12],
    NEWS_GUIDE,
    isExport ? `data-berita-pjok-${getDateStamp()}.xlsx` : `template-berita-pjok-${getDateStamp()}.xlsx`
  );
}

export async function downloadNewsTemplateWord(existing?: NewsArticle[]) {
  const isExport = Boolean(existing && existing.length > 0);
  const records = isExport
    ? (existing || []).map((n, i) => ({
        heading: `${i + 1}. ${n.title}`,
        fields: [
          ['Kategori', n.category],
          ['Penulis / Waktu Baca', `${n.authorName} · ${n.readMinutes} menit`],
          ['Penempatan', `${n.isHero ? 'Hero News' : 'Reguler'}${n.isInspiration ? ' · Sport Inspiration' : ''}`],
          ['Ringkasan', n.summary],
          ['Isi Berita', n.content],
          ['Sumber Referensi', n.referenceSource || '-'],
          ['Status', n.status],
        ] as Array<[string, string]>,
      }))
    : [
        {
          heading: 'Formulir Artikel Berita & Inspirasi',
          fields: [
            ['Judul Berita', 'Contoh: Classmeeting Olahraga SMP Sukses Digelar'],
            ['Kategori Berita', 'Kegiatan Sekolah / Prestasi / Tips Kesehatan / Inspirasi Atlet'],
            ['Penulis', 'Nama guru atau tim redaksi'],
            ['Estimasi Waktu Baca', '3 menit'],
            ['Tampilkan di Hero News?', 'YA / TIDAK'],
            ['Tampilkan di Sport Inspiration?', 'YA / TIDAK'],
            ['Ringkasan Singkat (Lead)', '1–2 kalimat inti berita.'],
            ['Isi Lengkap Berita', 'Tuliskan unsur 5W+1H (Apa, Siapa, Kapan, Di mana, Mengapa, Bagaimana).'],
            ['Sumber / Kredit Foto', 'Contoh: Dokumentasi OSIS SMP'],
            ['Status Publikasi', 'published / draft'],
          ] as Array<[string, string]>,
        },
      ];

  await buildWordDocument({
    title: isExport ? 'Rekap Data Berita & Inspirasi PJOK' : 'Template Berita & Inspirasi Olahraga',
    subtitle: isExport
      ? `Berisi ${records.length} artikel aktif dari portal PJOK Digital.`
      : 'Dokumen standar penulisan artikel berita sekolah dan kisah inspirasi atlet.',
    accentHex: '#D64561',
    instructions: [
      'Pastikan judul singkat, informatif, dan mengandung semangat sportivitas.',
      'Gunakan unsur 5W+1H pada isi berita serta cantumkan sumber referensi yang jelas.',
      'Tandai Hero News hanya untuk satu berita paling utama.',
    ],
    records,
    filename: isExport ? `data-berita-pjok-${getDateStamp()}.docx` : `template-berita-pjok-${getDateStamp()}.docx`,
  });
}

/* ============================================================
 * 3. TEMPLATE EKSTRAKURIKULER OLAHRAGA
 * ============================================================ */
const EKSKUL_GUIDE: TemplateFieldGuide[] = [
  { kolom: 'Nama Ekskul', wajib: 'Wajib', keterangan: 'Nama resmi klub ekstrakurikuler olahraga.', contoh: 'Ekskul Bola Basket SMP' },
  { kolom: 'Kategori', wajib: 'Wajib', keterangan: 'Permainan Bola / Bela Diri / Atletik / Akuatik / Kebugaran.', contoh: 'Permainan Bola' },
  { kolom: 'Deskripsi', wajib: 'Wajib', keterangan: 'Gambaran singkat kegiatan dan budaya latihan klub.', contoh: 'Membina bakat bola basket dengan fokus teknik dasar dan kerja sama tim.' },
  { kolom: 'Tujuan', wajib: 'Opsional', keterangan: 'Target pembinaan siswa selama satu tahun ajaran.', contoh: 'Menyiapkan tim sekolah menghadapi kompetisi O2SN/DBL Junior.' },
  { kolom: 'Pembina', wajib: 'Wajib', keterangan: 'Nama guru pembina dari sekolah.', contoh: 'Bpk. Hendra Pratama, S.Pd.' },
  { kolom: 'Pelatih', wajib: 'Opsional', keterangan: 'Nama pelatih utama ekskul.', contoh: 'Coach Dimas Santoso' },
  { kolom: 'Jadwal Latihan', wajib: 'Wajib', keterangan: 'Hari dan jam latihan rutin.', contoh: 'Selasa & Kamis, 15.30–17.00 WIB' },
  { kolom: 'Lokasi', wajib: 'Wajib', keterangan: 'Tempat latihan rutin di sekolah.', contoh: 'Lapangan Basket Indoor Sekolah' },
  { kolom: 'Persyaratan', wajib: 'Opsional', keterangan: 'Syarat perlengkapan atau izin orang tua.', contoh: 'Sepatu olahraga, botol minum, dan surat izin wali.' },
  { kolom: 'Program Latihan', wajib: 'Opsional', keterangan: 'Ringkasan kurikulum latihan mingguan.', contoh: 'Pemanasan dinamis, drill dribbling & passing, game situasi.' },
  { kolom: 'Prestasi', wajib: 'Opsional', keterangan: 'Pisahkan setiap prestasi dengan tanda titik koma (;).', contoh: 'Juara 1 Popda 2025; Juara 2 Turnamen Pelajar Kota' },
  { kolom: 'Pendaftaran Dibuka', wajib: 'Wajib', keterangan: 'Isi YA jika pendaftaran siswa aktif, TIDAK jika ditutup.', contoh: 'YA' },
  { kolom: 'Status', wajib: 'Wajib', keterangan: 'published atau draft.', contoh: 'published' },
];

export function downloadEkskulTemplateExcel(existing?: ExtracurricularItem[]) {
  const isExport = Boolean(existing && existing.length > 0);
  const rows = isExport
    ? (existing || []).map((e) => ({
        'Nama Ekskul': e.name,
        Kategori: e.category,
        Deskripsi: e.description,
        Tujuan: e.objective,
        Pembina: e.advisorName,
        Pelatih: e.coachName,
        'Jadwal Latihan': e.schedule,
        Lokasi: e.location,
        Persyaratan: e.requirements,
        'Program Latihan': e.trainingProgram,
        Prestasi: e.achievements.join('; '),
        'Pendaftaran Dibuka': e.isOpen ? 'YA' : 'TIDAK',
        Status: e.status,
      }))
    : [
        {
          'Nama Ekskul': 'Contoh: Ekskul Bola Basket SMP',
          Kategori: 'Permainan Bola',
          Deskripsi: 'Membina keterampilan dribbling, passing, shooting, dan kerja sama tim.',
          Tujuan: 'Membangun atlet pelajar yang disiplin, sehat, dan sportif.',
          Pembina: 'Nama Guru Pembina',
          Pelatih: 'Nama Pelatih',
          'Jadwal Latihan': 'Selasa & Kamis, 15.30–17.00 WIB',
          Lokasi: 'Lapangan Basket Sekolah',
          Persyaratan: 'Seragam olahraga, sepatu basket/olahraga, botol minum, dan izin orang tua.',
          'Program Latihan': 'Fundamental drill, latihan fisik ringan, dan scrimmage 5v5.',
          Prestasi: 'Juara 2 Turnamen Antar SMP 2025; Semifinalis Liga Pelajar',
          'Pendaftaran Dibuka': 'YA',
          Status: 'published',
        },
      ];

  buildWorkbook(
    'Template Ekskul',
    rows,
    [28, 18, 40, 34, 22, 22, 26, 26, 36, 36, 36, 18, 12],
    EKSKUL_GUIDE,
    isExport ? `data-ekskul-pjok-${getDateStamp()}.xlsx` : `template-ekskul-pjok-${getDateStamp()}.xlsx`
  );
}

export async function downloadEkskulTemplateWord(existing?: ExtracurricularItem[]) {
  const isExport = Boolean(existing && existing.length > 0);
  const records = isExport
    ? (existing || []).map((e, i) => ({
        heading: `${i + 1}. ${e.name}`,
        fields: [
          ['Kategori', e.category],
          ['Pembina / Pelatih', `${e.advisorName} / ${e.coachName || '-'}`],
          ['Jadwal & Lokasi', `${e.schedule} · ${e.location}`],
          ['Deskripsi', e.description],
          ['Tujuan Pembinaan', e.objective || '-'],
          ['Persyaratan Peserta', e.requirements || '-'],
          ['Program Latihan', e.trainingProgram || '-'],
          ['Prestasi', e.achievements.length > 0 ? e.achievements.map((a) => `- ${a}`).join('\n') : '-'],
          ['Pendaftaran & Status', `${e.isOpen ? 'Dibuka' : 'Ditutup'} · ${e.status}`],
        ] as Array<[string, string]>,
      }))
    : [
        {
          heading: 'Formulir Profil Ekstrakurikuler Olahraga',
          fields: [
            ['Nama Ekstrakurikuler', 'Contoh: Ekskul Bola Basket SMP'],
            ['Kategori', 'Permainan Bola / Bela Diri / Atletik / Akuatik'],
            ['Guru Pembina', 'Nama lengkap dan gelar'],
            ['Pelatih Utama', 'Nama pelatih'],
            ['Jadwal Latihan', 'Hari dan rentang jam latihan'],
            ['Lokasi Latihan', 'Lapangan / Aula / GOR sekolah'],
            ['Deskripsi Singkat', 'Gambaran kegiatan dan suasana latihan.'],
            ['Tujuan Pembinaan', 'Target karakter dan prestasi siswa.'],
            ['Persyaratan Peserta', 'Perlengkapan wajib & izin orang tua.'],
            ['Program Latihan', 'Tahapan materi latihan per semester.'],
            ['Daftar Prestasi', '1. ...\n2. ...'],
            ['Status Pendaftaran', 'Dibuka (YA) / Ditutup (TIDAK)'],
          ] as Array<[string, string]>,
        },
      ];

  await buildWordDocument({
    title: isExport ? 'Rekap Data Ekstrakurikuler Olahraga' : 'Template Ekstrakurikuler Olahraga',
    subtitle: isExport
      ? `Berisi ${records.length} klub ekstrakurikuler aktif dari PJOK Digital.`
      : 'Gunakan formulir ini untuk memperbarui jadwal, pembina, program latihan, dan prestasi klub.',
    accentHex: '#269956',
    instructions: [
      'Pastikan hari, jam, dan lokasi latihan selalu diperbarui setiap awal semester.',
      'Cantumkan persyaratan keselamatan dan perlengkapan yang harus dibawa siswa.',
      'Pisahkan setiap pencapaian prestasi agar mudah ditampilkan pada profil klub.',
    ],
    records,
    filename: isExport ? `data-ekskul-pjok-${getDateStamp()}.docx` : `template-ekskul-pjok-${getDateStamp()}.docx`,
  });
}

/* ============================================================
 * 4. TEMPLATE SPORT SCIENCE LAB
 * ============================================================ */
const SCIENCE_GUIDE: TemplateFieldGuide[] = [
  { kolom: 'Judul Modul Lab', wajib: 'Wajib', keterangan: 'Judul modul edukasi sains olahraga untuk siswa SMP.', contoh: 'Denyut Nadi & Zona Latihan Aerobik' },
  { kolom: 'Kategori Sains', wajib: 'Wajib', keterangan: 'Exercise Physiology / Biomechanics / Sports Nutrition / Injury Prevention / Recovery.', contoh: 'Exercise Physiology' },
  { kolom: 'Ringkasan', wajib: 'Wajib', keterangan: 'Ringkasan konsep utama dalam 1–2 kalimat.', contoh: 'Cara menghitung denyut nadi maksimal dan menjaga intensitas latihan aman.' },
  { kolom: 'Isi Edukasi Lab', wajib: 'Wajib', keterangan: 'Uraian konsep ilmiah dengan bahasa sederhana untuk SMP.', contoh: 'Denyut nadi menggambarkan seberapa keras jantung bekerja memompa oksigen...' },
  { kolom: 'Rumus / Prinsip Kunci', wajib: 'Opsional', keterangan: 'Rumus praktis atau prinsip ringkas yang ditonjolkan.', contoh: 'DNM = 220 − Usia' },
  { kolom: 'Contoh Aktivitas Praktik', wajib: 'Opsional', keterangan: 'Instruksi eksperimen mini atau praktik mandiri siswa.', contoh: 'Hitung nadi pergelangan tangan 15 detik × 4 sebelum dan sesudah jogging.' },
  { kolom: 'Catatan Keselamatan', wajib: 'Wajib', keterangan: 'Peringatan keamanan medis/fisik saat praktik.', contoh: 'Hentikan aktivitas jika pusing, mual, atau sesak napas.' },
  { kolom: 'Warna Aksen (Hex)', wajib: 'Opsional', keterangan: 'Kode warna hex kartu modul.', contoh: '#1769FF' },
  { kolom: 'Urutan Tampil', wajib: 'Opsional', keterangan: 'Angka urutan tampil di halaman Sport Science.', contoh: '1' },
  { kolom: 'Status', wajib: 'Wajib', keterangan: 'published atau draft.', contoh: 'published' },
];

export function downloadScienceTemplateExcel(existing?: SportScienceModule[]) {
  const isExport = Boolean(existing && existing.length > 0);
  const rows = isExport
    ? (existing || []).map((s) => ({
        'Judul Modul Lab': s.title,
        'Kategori Sains': s.category,
        Ringkasan: s.summary,
        'Isi Edukasi Lab': s.content,
        'Rumus / Prinsip Kunci': s.keyFormula || '',
        'Contoh Aktivitas Praktik': s.exampleActivity,
        'Catatan Keselamatan': s.safetyNote,
        'Warna Aksen (Hex)': s.colorHex,
        'Urutan Tampil': s.sortOrder,
        Status: s.status,
      }))
    : [
        {
          'Judul Modul Lab': 'Contoh: Denyut Nadi & Zona Latihan Aerobik',
          'Kategori Sains': 'Exercise Physiology',
          Ringkasan: 'Menghitung denyut nadi istirahat dan intensitas latihan yang aman untuk remaja SMP.',
          'Isi Edukasi Lab': 'Saat berolahraga, jantung memompa lebih cepat untuk mengantarkan oksigen ke otot aktif. Mengetahui zona latihan membantu siswa meningkatkan kebugaran tanpa kelelahan berlebih.',
          'Rumus / Prinsip Kunci': 'DNM = 220 − Usia (Zona Aerobik 60%–75% DNM)',
          'Contoh Aktivitas Praktik': 'Ukur nadi radial 15 detik dikali 4 saat duduk tenang, lalu ulangi setelah lari ringan 3 menit.',
          'Catatan Keselamatan': 'Hentikan latihan segera jika muncul pusing, nyeri dada, atau napas terlalu sesak.',
          'Warna Aksen (Hex)': '#1769FF',
          'Urutan Tampil': 1,
          Status: 'published',
        },
      ];

  buildWorkbook(
    'Template Lab',
    rows,
    [34, 22, 40, 52, 30, 42, 38, 16, 13, 12],
    SCIENCE_GUIDE,
    isExport ? `data-sport-science-lab-${getDateStamp()}.xlsx` : `template-sport-science-lab-${getDateStamp()}.xlsx`
  );
}

export async function downloadScienceTemplateWord(existing?: SportScienceModule[]) {
  const isExport = Boolean(existing && existing.length > 0);
  const records = isExport
    ? (existing || []).map((s, i) => ({
        heading: `${i + 1}. ${s.title}`,
        fields: [
          ['Kategori Sains', s.category],
          ['Rumus / Prinsip Kunci', s.keyFormula || '-'],
          ['Ringkasan', s.summary],
          ['Isi Edukasi Lab', s.content],
          ['Contoh Aktivitas Praktik', s.exampleActivity],
          ['Catatan Keselamatan', s.safetyNote],
          ['Warna Aksen / Urutan', `${s.colorHex} · Urutan #${s.sortOrder}`],
          ['Status', s.status],
        ] as Array<[string, string]>,
      }))
    : [
        {
          heading: 'Formulir Modul Sport Science Lab',
          fields: [
            ['Judul Modul Lab', 'Contoh: Denyut Nadi & Zona Latihan Aerobik'],
            ['Kategori Sains', 'Exercise Physiology / Biomechanics / Nutrition / Recovery'],
            ['Rumus / Prinsip Kunci', 'Contoh: DNM = 220 − Usia'],
            ['Ringkasan Modul', '1–2 kalimat inti materi laboratorium.'],
            ['Penjelasan Ilmiah Sederhana', 'Jelaskan konsep sains olahraga yang relevan dengan aktivitas harian siswa SMP.'],
            ['Contoh Aktivitas Praktik', 'Langkah percobaan sederhana yang bisa dilakukan di lapangan atau rumah.'],
            ['Catatan Keselamatan', 'Panduan keamanan fisik dan tanda kapan aktivitas harus dihentikan.'],
            ['Warna Kartu & Urutan', '#1769FF · Urutan #1'],
            ['Status Publikasi', 'published / draft'],
          ] as Array<[string, string]>,
        },
      ];

  await buildWordDocument({
    title: isExport ? 'Rekap Data Sport Science Lab' : 'Template Modul Sport Science Lab',
    subtitle: isExport
      ? `Berisi ${records.length} modul sains olahraga aktif dari PJOK Digital.`
      : 'Gunakan dokumen ini untuk merancang modul eksperimen, rumus kunci, dan panduan keselamatan lab.',
    accentHex: '#142B4A',
    instructions: [
      'Gunakan bahasa ilmiah populer yang ringan dan mudah dipahami peserta didik SMP.',
      'Sertakan satu contoh aktivitas praktik terukur serta catatan keselamatan yang jelas.',
      'Isi bagian Rumus / Prinsip Kunci bila modul melibatkan perhitungan (IMT, DNM, hidrasi, dll.).',
    ],
    records,
    filename: isExport ? `data-sport-science-lab-${getDateStamp()}.docx` : `template-sport-science-lab-${getDateStamp()}.docx`,
  });
}
