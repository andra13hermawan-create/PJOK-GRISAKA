import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  downloadStudentTemplateExcel,
  exportStudentsExcel,
  parseStudentsFromFile,
  type ParsedStudentRow,
} from '../../lib/assessmentUtils';
import type { StudentRecord } from '../../types/pjok';

export function StudentDatabaseTab() {
  const { students, upsertStudent, importStudentsBatch, deleteStudent, pushToast } = useApp();

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('Semua');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<{
    nisn: string;
    fullName: string;
    grade: string;
    gender: 'L' | 'P';
    status: 'aktif' | 'nonaktif';
  }>({
    nisn: '',
    fullName: '',
    grade: 'VII-A',
    gender: 'L',
    status: 'aktif',
  });

  // Import state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<ParsedStudentRow[] | null>(null);
  const [importing, setImporting] = useState(false);

  const uniqueGrades = useMemo(
    () => Array.from(new Set(students.map((s) => s.grade))).sort(),
    [students],
  );

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => (gradeFilter === 'Semua' ? true : s.grade === gradeFilter))
      .filter((s) =>
        q
          ? s.nisn.toLowerCase().includes(q) ||
            s.fullName.toLowerCase().includes(q) ||
            s.grade.toLowerCase().includes(q)
          : true,
      )
      .sort((a, b) => a.grade.localeCompare(b.grade) || a.fullName.localeCompare(b.fullName));
  }, [students, search, gradeFilter]);

  const activeCount = students.filter((s) => s.status === 'aktif').length;

  const resetForm = () => {
    setEditingId(null);
    setForm({ nisn: '', fullName: '', grade: uniqueGrades[0] || 'VII-A', gender: 'L', status: 'aktif' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nisn.trim() || !form.fullName.trim() || !form.grade.trim()) {
      pushToast('error', 'NISN, Nama Lengkap, dan Kelas wajib diisi.');
      return;
    }
    await upsertStudent({
      id: editingId || undefined,
      nisn: form.nisn,
      fullName: form.fullName,
      grade: form.grade,
      gender: form.gender,
      status: form.status,
    });
    resetForm();
  };

  const handleEdit = (s: StudentRecord) => {
    setEditingId(s.id);
    setForm({
      nisn: s.nisn,
      fullName: s.fullName,
      grade: s.grade,
      gender: s.gender,
      status: s.status,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseStudentsFromFile(file);
      if (parsed.length === 0) {
        pushToast('error', 'File kosong atau kolom tidak sesuai template.');
      } else {
        setImportPreview(parsed);
      }
    } catch {
      pushToast('error', 'Gagal membaca file. Pastikan format .xlsx atau .csv.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview) return;
    const validRows = importPreview.filter((r) => r.valid);
    if (validRows.length === 0) {
      pushToast('error', 'Tidak ada baris valid untuk diimpor.');
      return;
    }
    setImporting(true);
    try {
      await importStudentsBatch(
        validRows.map((r) => ({
          nisn: r.nisn,
          fullName: r.fullName,
          grade: r.grade,
          gender: r.gender,
          status: r.status,
        })),
      );
      setImportPreview(null);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI summary */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-2xl p-5 text-white bg-[#1769FF]">
          <div className="text-xs font-medium text-white/85">Total Data Murid</div>
          <div className="font-display font-extrabold text-3xl mt-1 tabular-nums">{students.length}</div>
        </div>
        <div className="rounded-2xl p-5 text-white bg-[#228B4E]">
          <div className="text-xs font-medium text-white/85">Status Aktif (Bisa Login)</div>
          <div className="font-display font-extrabold text-3xl mt-1 tabular-nums">{activeCount}</div>
        </div>
        <div className="rounded-2xl p-5 text-white bg-[#142B4A]">
          <div className="text-xs font-medium text-white/85">Jumlah Rombel / Kelas</div>
          <div className="font-display font-extrabold text-3xl mt-1 tabular-nums">{uniqueGrades.length}</div>
        </div>
      </div>

      {/* Template Download & Import Bar */}
      <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-display font-bold text-base text-[#142B4A] flex items-center gap-2">
            <Users className="w-4.5 h-4.5 text-[#1769FF]" />
            Template &amp; Import Database Murid
          </h2>
          <p className="text-xs text-[#647A96]">
            Format file: Excel (.xlsx) atau CSV (.csv) dengan kolom NISN, Nama Lengkap, Kelas, Jenis Kelamin (L/P), dan Status (aktif/nonaktif).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              downloadStudentTemplateExcel();
              pushToast('success', 'Template database murid (.xlsx) berhasil diunduh.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E9F7EF] hover:bg-[#D4F0E0] text-[#1D7A44] text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Download Template
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF8A26] hover:bg-[#E37212] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            Import Excel / CSV
          </button>
          <button
            type="button"
            onClick={() => {
              exportStudentsExcel(students);
              pushToast('success', 'Data murid berhasil diekspor ke Excel.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#142B4A] hover:bg-[#1D3B63] text-white text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export Data
          </button>
        </div>
      </div>

      {/* Add / Edit Student Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-bold text-lg text-[#142B4A]">
            {editingId ? 'Ubah Data Murid' : 'Tambah Murid Baru'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[#647A96] hover:text-[#142B4A] cursor-pointer"
            >
              Batal Edit
            </button>
          )}
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            required
            value={form.nisn}
            onChange={(e) => setForm({ ...form, nisn: e.target.value })}
            placeholder="NISN (wajib)"
            className="px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm text-[#142B4A]"
          />
          <input
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder="Nama Lengkap Murid"
            className="lg:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm text-[#142B4A]"
          />
          <input
            required
            value={form.grade}
            onChange={(e) => setForm({ ...form, grade: e.target.value })}
            placeholder="Kelas (mis. VII-A)"
            className="px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm text-[#142B4A]"
          />
          <div className="flex gap-2">
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value as 'L' | 'P' })}
              className="flex-1 px-2.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white"
            >
              <option value="L">L</option>
              <option value="P">P</option>
            </select>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as 'aktif' | 'nonaktif' })}
              className="flex-[1.6] px-2.5 py-2.5 rounded-xl border border-[#DCE6F4] text-sm bg-white"
            >
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </div>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#1769FF] hover:bg-[#0E50CC] text-white text-sm font-bold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {editingId ? 'Simpan Perubahan' : 'Simpan Murid'}
        </button>
      </form>

      {/* Filter & Student Table */}
      <div className="bg-white rounded-[22px] border border-[#E2EAF5] p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-[#9BB2D0] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NISN, nama, atau kelas…"
              className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-[#DCE6F4] text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={gradeFilter}
              onChange={(e) => setGradeFilter(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-[#DCE6F4] text-xs font-semibold bg-white text-[#142B4A]"
            >
              <option value="Semua">Semua Kelas ({students.length})</option>
              {uniqueGrades.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2EAF5] text-xs font-bold text-[#647A96] uppercase tracking-wide">
                <th className="py-2.5 pr-3">No</th>
                <th className="py-2.5 px-3">NISN</th>
                <th className="py-2.5 px-3">Nama Lengkap</th>
                <th className="py-2.5 px-3">Kelas</th>
                <th className="py-2.5 px-3">L/P</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF2F8]">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[#647A96]">
                    Tidak ada data murid sesuai pencarian.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s, idx) => (
                  <tr key={s.id} className="hover:bg-[#F8FAFD]">
                    <td className="py-3 pr-3 text-xs text-[#647A96] tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-3 font-mono text-xs font-semibold text-[#142B4A]">{s.nisn}</td>
                    <td className="py-3 px-3 font-semibold text-[#142B4A]">{s.fullName}</td>
                    <td className="py-3 px-3 text-xs font-semibold text-[#1769FF]">{s.grade}</td>
                    <td className="py-3 px-3 text-xs text-[#4F6583]">{s.gender}</td>
                    <td className="py-3 px-3 text-xs font-bold">
                      <span className={s.status === 'aktif' ? 'text-[#228B4E]' : 'text-[#9E1F36]'}>
                        {s.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleEdit(s)}
                        className="p-1.5 rounded-lg hover:bg-[#E9F4FF] text-[#1769FF] cursor-pointer"
                        title="Edit murid"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteStudent(s.id)}
                        className="p-1.5 rounded-lg hover:bg-[#FF647C]/10 text-[#D93850] cursor-pointer ml-1"
                        title="Hapus murid"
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

      {/* Import Preview Modal */}
      {importPreview && (
        <div className="fixed inset-0 z-50 bg-[#142B4A]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-[#E2EAF5] flex items-center justify-between gap-3">
              <div>
                <h3 className="font-display font-extrabold text-xl text-[#142B4A]">
                  Pratinjau Import Data Murid
                </h3>
                <p className="text-xs text-[#4F6583] mt-0.5 tabular-nums">
                  {importPreview.filter((r) => r.valid).length} valid ·{' '}
                  {importPreview.filter((r) => !r.valid).length} bermasalah (akan dilewati)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="p-2 rounded-lg hover:bg-[#F5F8FC] text-[#647A96] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2EAF5] font-bold text-[#647A96]">
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2 px-2">NISN</th>
                    <th className="py-2 px-2">Nama Lengkap</th>
                    <th className="py-2 px-2">Kelas</th>
                    <th className="py-2 px-2">L/P</th>
                    <th className="py-2 pl-2">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F8]">
                  {importPreview.map((r, idx) => (
                    <tr key={`${r.nisn}-${idx}`} className={r.valid ? '' : 'bg-[#FFF5F7]'}>
                      <td className="py-2 pr-2">
                        {r.valid ? (
                          <CheckCircle2 className="w-4 h-4 text-[#228B4E]" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-[#D93B58]" />
                        )}
                      </td>
                      <td className="py-2 px-2 font-mono">{r.nisn || '-'}</td>
                      <td className="py-2 px-2 font-medium text-[#142B4A]">{r.fullName || '-'}</td>
                      <td className="py-2 px-2">{r.grade || '-'}</td>
                      <td className="py-2 px-2">{r.gender}</td>
                      <td className="py-2 pl-2 text-[#A6243B]">{r.error || 'Siap diimpor'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="p-5 border-t border-[#E2EAF5] flex justify-end gap-2.5 bg-[#F8FAFD]">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="px-4 py-2 rounded-xl border border-[#DCE6F4] text-sm font-semibold text-[#142B4A] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importing || importPreview.filter((r) => r.valid).length === 0}
                onClick={handleConfirmImport}
                className="px-5 py-2 rounded-xl bg-[#228B4E] hover:bg-[#1B7440] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                {importing
                  ? 'Mengimpor…'
                  : `Import ${importPreview.filter((r) => r.valid).length} Murid`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
