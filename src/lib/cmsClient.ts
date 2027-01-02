import type { AssessmentSubmission, SiteSettings, StudentRecord } from '../types/pjok';

export interface AdminAuthStatus {
  envManaged: boolean;
  needsSetup: boolean;
  configured: boolean;
  hintUsername?: string;
}

export interface AdminLoginResponse {
  token: string;
  username: string;
  role: 'super_admin';
  envManaged: boolean;
  message?: string;
}

export interface CmsDataPayload {
  siteSettings: Partial<SiteSettings> | null;
  deletedSeedIds: string[];
  collections: Record<string, Array<Record<string, unknown>>>;
  availableStudentGrades: string[];
  isAdmin: boolean;
}

function authHeaders(token?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function parseJsonOrThrow<T>(res: Response, fallbackMsg: string): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data as { message?: string }).message || fallbackMsg) as Error & {
      code?: string;
      status?: number;
    };
    err.code = (data as { code?: string }).code;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  const res = await fetch('/api/admin/auth/status');
  return parseJsonOrThrow<AdminAuthStatus>(res, 'Gagal memeriksa status akun admin.');
}

export async function setupAdminAccountApi(payload: {
  username: string;
  password: string;
}): Promise<AdminLoginResponse> {
  const res = await fetch('/api/admin/auth/setup', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<AdminLoginResponse>(res, 'Gagal membuat akun admin.');
}

export async function loginAdminApi(payload: {
  username: string;
  password: string;
}): Promise<AdminLoginResponse> {
  const res = await fetch('/api/admin/auth/login', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<AdminLoginResponse>(res, 'Gagal masuk sebagai admin.');
}

export async function changeAdminCredentialsApi(
  token: string,
  payload: { currentPassword: string; newUsername?: string; newPassword?: string },
): Promise<AdminLoginResponse> {
  const res = await fetch('/api/admin/auth/change-credentials', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<AdminLoginResponse>(res, 'Gagal memperbarui akun admin.');
}

export async function logoutAdminApi(token: string | null): Promise<void> {
  if (!token) return;
  await fetch('/api/admin/auth/logout', {
    method: 'POST',
    headers: authHeaders(token),
  }).catch(() => undefined);
}

export async function fetchCmsData(token?: string | null): Promise<CmsDataPayload | null> {
  try {
    const res = await fetch('/api/cms/data', {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (!res.ok) return null;
    return (await res.json()) as CmsDataPayload;
  } catch {
    return null;
  }
}

export async function saveCmsSiteSettings(
  token: string,
  settings: SiteSettings,
): Promise<SiteSettings> {
  const res = await fetch('/api/cms/site-settings', {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(settings),
  });
  const data = await parseJsonOrThrow<{ siteSettings: SiteSettings }>(
    res,
    'Gagal menyimpan pengaturan website.',
  );
  return data.siteSettings;
}

export async function saveCmsDoc<T extends Record<string, unknown>>(
  token: string,
  collectionName: string,
  id: string,
  payload: T,
): Promise<T> {
  const res = await fetch(`/api/cms/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  const data = await parseJsonOrThrow<{ item: T }>(res, 'Gagal menyimpan data ke server.');
  return data.item;
}

export async function deleteCmsDoc(
  token: string,
  collectionName: string,
  id: string,
): Promise<void> {
  const res = await fetch(`/api/cms/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  await parseJsonOrThrow<{ ok: boolean }>(res, 'Gagal menghapus data.');
}

export async function bulkSaveCmsStudents(
  token: string,
  items: Array<Record<string, unknown>>,
): Promise<number> {
  const res = await fetch('/api/cms/students/bulk', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ items }),
  });
  const data = await parseJsonOrThrow<{ count: number }>(res, 'Gagal mengimpor data murid.');
  return data.count;
}

export async function lookupStudentApi(
  identifier: string,
  grade: string,
): Promise<{ student: StudentRecord | null; hasServerStudents: boolean } | null> {
  try {
    const res = await fetch('/api/cms/student-lookup', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ identifier, grade }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { student: StudentRecord | null; hasServerStudents: boolean };
  } catch {
    return null;
  }
}

export async function checkServerStudentSubmission(
  assessmentId: string,
  studentId: string,
): Promise<{ submitted: boolean; submission: AssessmentSubmission | null } | null> {
  try {
    const res = await fetch('/api/cms/student-submissions/check', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ assessmentId, studentId }),
    });
    if (!res.ok) return null;
    return (await res.json()) as { submitted: boolean; submission: AssessmentSubmission | null };
  } catch {
    return null;
  }
}

export async function submitServerAssessment(
  payload: Record<string, unknown>,
): Promise<AssessmentSubmission | null> {
  try {
    const res = await fetch('/api/cms/submissions', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.submission as AssessmentSubmission;
  } catch {
    return null;
  }
}
