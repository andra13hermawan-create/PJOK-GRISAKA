import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  safeImageUrl,
  sanitizeId,
  testConnection,
} from '../lib/firebase';
import {
  bulkSaveCmsStudents,
  changeAdminCredentialsApi,
  checkServerStudentSubmission,
  deleteCmsDoc,
  fetchAdminAuthStatus,
  fetchCmsData,
  loginAdminApi,
  logoutAdminApi,
  lookupStudentApi,
  saveCmsDoc,
  saveCmsSiteSettings,
  setupAdminAccountApi,
  submitServerAssessment,
  type AdminAuthStatus,
} from '../lib/cmsClient';
import {
  BADGE_DEFINITIONS,
  DEFAULT_ASSESSMENTS,
  DEFAULT_CATEGORIES,
  DEFAULT_EXTRACURRICULARS,
  DEFAULT_LEADERBOARD,
  DEFAULT_MATERIALS,
  DEFAULT_NEWS,
  DEFAULT_NOTIFICATIONS,
  DEFAULT_QUIZZES,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_SPORT_SCIENCE,
  DEFAULT_STUDENTS,
  DEFAULT_TRAINING_PLANS,
} from '../data/seedData';
import type {
  AssessmentItem,
  AssessmentSubmission,
  CategoryItem,
  ExtracurricularItem,
  ExtracurricularRegistration,
  FitnessAssessment,
  LeaderboardEntry,
  MaterialItem,
  NavSection,
  NewsArticle,
  NotificationItem,
  QuizAttemptItem,
  QuizItem,
  SiteSettings,
  SportScienceModule,
  StudentRecord,
  StudentSession,
  TrainingPlan,
  UserProfile,
  UserRole,
} from '../types/pjok';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AiDrawerState {
  open: boolean;
  mode: 'learning' | 'science' | 'material';
  context: string;
  contextTitle?: string;
  prefill?: string;
}

interface AppContextValue {
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  selectedMaterialId: string | null;
  setSelectedMaterialId: (id: string | null) => void;
  selectedMaterialCategory: string;
  setSelectedMaterialCategory: (cat: string) => void;
  selectedNewsId: string | null;
  setSelectedNewsId: (id: string | null) => void;
  selectedQuizId: string | null;
  setSelectedQuizId: (id: string | null) => void;

  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  isCustomAdmin: boolean;
  isGuruOrAdmin: boolean;
  adminUsername: string | null;
  adminAuthStatus: AdminAuthStatus | null;
  refreshAdminAuthStatus: () => Promise<void>;
  setupAdminAccount: (username: string, password: string) => Promise<void>;
  loginAsAdmin: (username: string, password: string) => Promise<void>;
  changeAdminCredentials: (payload: {
    currentPassword: string;
    newUsername?: string;
    newPassword?: string;
  }) => Promise<string>;
  logoutAdmin: () => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateOwnGrade: (grade: string) => Promise<void>;

  siteSettings: SiteSettings;
  categories: CategoryItem[];
  materials: MaterialItem[];
  quizzes: QuizItem[];
  news: NewsArticle[];
  extracurriculars: ExtracurricularItem[];
  sportScience: SportScienceModule[];
  trainingPlans: TrainingPlan[];
  notifications: NotificationItem[];
  leaderboard: LeaderboardEntry[];
  myAttempts: QuizAttemptItem[];
  registrations: ExtracurricularRegistration[];
  fitnessAssessments: FitnessAssessment[];
  allProfiles: UserProfile[];
  students: StudentRecord[];
  assessments: AssessmentItem[];
  assessmentSubmissions: AssessmentSubmission[];
  studentSession: StudentSession | null;
  availableStudentGrades: string[];
  usingSeedFallback: boolean;
  isLoadingData: boolean;
  refreshAllData: () => Promise<void>;

  verifyStudentLogin: (identifier: string, grade: string) => Promise<{ ok: boolean; message?: string; session?: StudentSession }>;
  logoutStudentSession: () => void;
  fetchStudentSubmission: (assessmentId: string, studentId: string) => Promise<AssessmentSubmission | null>;
  submitAssessmentResult: (payload: Omit<AssessmentSubmission, 'id' | 'createdAt'>) => Promise<AssessmentSubmission>;

  toggleBookmark: (materialId: string) => Promise<void>;
  toggleCompleteMaterial: (materialId: string) => Promise<void>;
  recordQuizAttempt: (attempt: {
    quiz: QuizItem;
    correctCount: number;
    score: number;
    durationSeconds: number;
  }) => Promise<string[]>;
  submitRegistration: (payload: {
    studentName: string;
    grade: string;
    nis: string;
    extracurricularId: string;
    extracurricularName: string;
    parentContact: string;
    parentConsent: boolean;
  }) => Promise<void>;
  saveTrainingPlan: (plan: Omit<TrainingPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
  deleteTrainingPlan: (id: string) => Promise<void>;

  // Admin CMS mutations
  saveSiteSettings: (settings: SiteSettings) => Promise<void>;
  upsertCategory: (item: Partial<CategoryItem> & { name: string }) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  upsertMaterial: (item: Partial<MaterialItem> & { title: string }) => Promise<void>;
  deleteMaterial: (id: string) => Promise<void>;
  upsertQuiz: (item: Partial<QuizItem> & { title: string }) => Promise<void>;
  deleteQuiz: (id: string) => Promise<void>;
  upsertNews: (item: Partial<NewsArticle> & { title: string }) => Promise<void>;
  deleteNews: (id: string) => Promise<void>;
  upsertExtracurricular: (item: Partial<ExtracurricularItem> & { name: string }) => Promise<void>;
  deleteExtracurricular: (id: string) => Promise<void>;
  updateRegistrationStatus: (id: string, status: ExtracurricularRegistration['status']) => Promise<void>;
  upsertSportScience: (item: Partial<SportScienceModule> & { title: string }) => Promise<void>;
  deleteSportScience: (id: string) => Promise<void>;
  addFitnessAssessment: (item: Omit<FitnessAssessment, 'id' | 'recordedBy' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteFitnessAssessment: (id: string) => Promise<void>;
  addNotification: (item: Omit<NotificationItem, 'id' | 'createdAt'>) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  updateUserRole: (uid: string, role: UserRole) => Promise<void>;
  upsertStudent: (item: Partial<StudentRecord> & { nisn: string; fullName: string; grade: string }) => Promise<void>;
  importStudentsBatch: (rows: Array<{ nisn: string; fullName: string; grade: string; gender: 'L' | 'P'; status: 'aktif' | 'nonaktif' }>) => Promise<number>;
  deleteStudent: (id: string) => Promise<void>;
  upsertAssessment: (item: Partial<AssessmentItem> & { title: string; materialTopic: string }) => Promise<void>;
  deleteAssessment: (id: string) => Promise<void>;
  deleteAssessmentSubmission: (id: string) => Promise<void>;
  seedDatabaseWithDemoData: () => Promise<void>;
  exportBackupJson: () => void;

  // UI overlays
  toasts: ToastMessage[];
  pushToast: (type: ToastMessage['type'], text: string) => void;
  removeToast: (id: string) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  aiDrawer: AiDrawerState;
  openAiDrawer: (opts?: Partial<Omit<AiDrawerState, 'open'>>) => void;
  closeAiDrawer: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const LOCAL_BOOKMARKS_KEY = 'pjok_digital_bookmarks_v1';
const LOCAL_COMPLETED_KEY = 'pjok_digital_completed_v1';
const LOCAL_DELETED_SEEDS_KEY = 'pjok_digital_deleted_seeds_v1';

function readLocalList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function getDeletedSeedIds(): Set<string> {
  return new Set(readLocalList(LOCAL_DELETED_SEEDS_KEY));
}

function addDeletedSeedId(id: string): void {
  try {
    const next = getDeletedSeedIds();
    next.add(id);
    localStorage.setItem(LOCAL_DELETED_SEEDS_KEY, JSON.stringify(Array.from(next)));
  } catch {
    // ignore storage errors
  }
}

function removeDeletedSeedId(id: string): void {
  try {
    const next = getDeletedSeedIds();
    if (next.delete(id)) {
      localStorage.setItem(LOCAL_DELETED_SEEDS_KEY, JSON.stringify(Array.from(next)));
    }
  } catch {
    // ignore storage errors
  }
}

function clearDeletedSeedIds(): void {
  try {
    localStorage.removeItem(LOCAL_DELETED_SEEDS_KEY);
  } catch {
    // ignore storage errors
  }
}

function mergeWithSeed<T extends { id: string }>(
  defaults: T[],
  fetched: T[],
  deletedIds: Set<string>,
): T[] {
  const fetchedMap = new Map(fetched.map((item) => [item.id, item]));
  const defaultIdSet = new Set(defaults.map((d) => d.id));
  const merged: T[] = [];

  for (const def of defaults) {
    if (fetchedMap.has(def.id)) {
      const dbItem = fetchedMap.get(def.id)!;
      merged.push({ ...def, ...dbItem });
    } else if (!deletedIds.has(def.id)) {
      merged.push(def);
    }
  }

  for (const dbItem of fetched) {
    if (!defaultIdSet.has(dbItem.id)) {
      merged.push(dbItem);
    }
  }

  return merged;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [activeNav, setActiveNavState] = useState<NavSection>('dashboard');
  const [selectedMaterialId, setSelectedMaterialId] = useState<string | null>(null);
  const [selectedMaterialCategory, setSelectedMaterialCategory] = useState<string>('Semua');
  const [selectedNewsId, setSelectedNewsId] = useState<string | null>(null);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Custom Admin Auth (Bearer token held strictly in React memory)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUsername, setAdminUsername] = useState<string | null>(null);
  const [adminAuthStatus, setAdminAuthStatus] = useState<AdminAuthStatus | null>(null);
  const googleLoginInFlightRef = useRef(false);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [categories, setCategories] = useState<CategoryItem[]>(DEFAULT_CATEGORIES);
  const [materials, setMaterials] = useState<MaterialItem[]>(DEFAULT_MATERIALS);
  const [quizzes, setQuizzes] = useState<QuizItem[]>(DEFAULT_QUIZZES);
  const [news, setNews] = useState<NewsArticle[]>(DEFAULT_NEWS);
  const [extracurriculars, setExtracurriculars] = useState<ExtracurricularItem[]>(DEFAULT_EXTRACURRICULARS);
  const [sportScience, setSportScience] = useState<SportScienceModule[]>(DEFAULT_SPORT_SCIENCE);
  const [trainingPlans, setTrainingPlans] = useState<TrainingPlan[]>(DEFAULT_TRAINING_PLANS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEFAULT_NOTIFICATIONS);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>(DEFAULT_LEADERBOARD);
  const [myAttempts, setMyAttempts] = useState<QuizAttemptItem[]>([]);
  const [registrations, setRegistrations] = useState<ExtracurricularRegistration[]>([]);
  const [fitnessAssessments, setFitnessAssessments] = useState<FitnessAssessment[]>([]);
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>(DEFAULT_STUDENTS);
  const [assessments, setAssessments] = useState<AssessmentItem[]>(DEFAULT_ASSESSMENTS);
  const [assessmentSubmissions, setAssessmentSubmissions] = useState<AssessmentSubmission[]>([]);
  const [studentSession, setStudentSession] = useState<StudentSession | null>(null);
  const [availableStudentGrades, setAvailableStudentGrades] = useState<string[]>(
    Array.from(new Set(DEFAULT_STUDENTS.map((s) => s.grade))).sort()
  );

  const [usingSeedFallback, setUsingSeedFallback] = useState(true);
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [aiDrawer, setAiDrawer] = useState<AiDrawerState>({
    open: false,
    mode: 'learning',
    context: '',
  });

  const pushToast = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setActiveNav = useCallback((nav: NavSection) => {
    setActiveNavState(nav);
    if (nav !== 'materi') setSelectedMaterialId(null);
    if (nav !== 'news') setSelectedNewsId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openAiDrawer = useCallback((opts?: Partial<Omit<AiDrawerState, 'open'>>) => {
    setAiDrawer({
      open: true,
      mode: opts?.mode || 'learning',
      context: opts?.context || '',
      contextTitle: opts?.contextTitle,
      prefill: opts?.prefill,
    });
  }, []);

  const closeAiDrawer = useCallback(() => {
    setAiDrawer((prev) => ({ ...prev, open: false, prefill: undefined }));
  }, []);

  const isCustomAdmin = Boolean(adminToken);
  const isBootstrappedAdmin = Boolean(
    user?.email === BOOTSTRAPPED_ADMIN_EMAIL && user?.emailVerified,
  );
  const isAdmin = isCustomAdmin || isBootstrappedAdmin || profile?.role === 'super_admin';
  const isGuruOrAdmin = isAdmin || profile?.role === 'guru';

  const refreshAdminAuthStatus = useCallback(async () => {
    try {
      const status = await fetchAdminAuthStatus();
      setAdminAuthStatus(status);
    } catch {
      setAdminAuthStatus({ envManaged: false, needsSetup: false, configured: true });
    }
  }, []);

  // Apply brand primary/accent colors dynamically from siteSettings
  useEffect(() => {
    document.documentElement.style.setProperty('--pjok-primary', siteSettings.primaryColor || '#1769FF');
    document.documentElement.style.setProperty('--pjok-accent', siteSettings.accentColor || '#FF8A26');
  }, [siteSettings.primaryColor, siteSettings.accentColor]);

  // Startup connection check
  useEffect(() => {
    testConnection();
  }, []);

  // Auth listener & profile hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (!fbUser) {
        setProfile({
          uid: 'guest',
          displayName: 'Tamu',
          role: 'siswa',
          grade: 'Kelas VIII',
          points: 0,
          quizCount: 0,
          bestScore: 0,
          avgScore: 0,
          badges: [],
          completedMaterialIds: readLocalList(LOCAL_COMPLETED_KEY),
          bookmarkedMaterialIds: readLocalList(LOCAL_BOOKMARKS_KEY),
        });
        setMyAttempts([]);
        setRegistrations([]);
        setFitnessAssessments([]);
        setAllProfiles([]);
        setAuthReady(true);
        return;
      }

      try {
        const profileRef = doc(db, 'userProfiles', fbUser.uid);
        const snap = await getDoc(profileRef);
        const isBoot = fbUser.email === BOOTSTRAPPED_ADMIN_EMAIL && fbUser.emailVerified;

        if (!snap.exists()) {
          const initialRole: UserRole = isBoot ? 'super_admin' : 'siswa';
          const newProfile: UserProfile = {
            uid: fbUser.uid,
            displayName: (fbUser.displayName || 'Pengguna PJOK').slice(0, 100),
            photoURL: fbUser.photoURL || '',
            role: initialRole,
            grade: 'Kelas VIII',
            points: 0,
            quizCount: 0,
            bestScore: 0,
            avgScore: 0,
            badges: [],
            completedMaterialIds: readLocalList(LOCAL_COMPLETED_KEY).slice(0, 50),
            bookmarkedMaterialIds: readLocalList(LOCAL_BOOKMARKS_KEY).slice(0, 50),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, newProfile);
          await setDoc(doc(db, 'usersPrivate', fbUser.uid), {
            uid: fbUser.uid,
            email: fbUser.email || '',
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'leaderboard', fbUser.uid), {
            uid: fbUser.uid,
            displayName: newProfile.displayName.slice(0, 80),
            grade: newProfile.grade || 'Kelas VIII',
            points: 0,
            quizCount: 0,
            badgeCount: 0,
            updatedAt: serverTimestamp(),
          });
          setProfile({ ...newProfile, createdAt: undefined, updatedAt: undefined });
        } else {
          const data = snap.data() as UserProfile;
          setProfile({
            ...data,
            role: isBoot ? 'super_admin' : data.role,
            badges: Array.isArray(data.badges) ? data.badges : [],
            completedMaterialIds: Array.isArray(data.completedMaterialIds) ? data.completedMaterialIds : [],
            bookmarkedMaterialIds: Array.isArray(data.bookmarkedMaterialIds) ? data.bookmarkedMaterialIds : [],
          });
        }
      } catch (err) {
        console.error('Error hydrating profile:', err);
        setProfile({
          uid: fbUser.uid,
          displayName: fbUser.displayName || 'Pengguna PJOK',
          photoURL: fbUser.photoURL || '',
          role: fbUser.email === BOOTSTRAPPED_ADMIN_EMAIL && fbUser.emailVerified ? 'super_admin' : 'siswa',
          grade: 'Kelas VIII',
          points: 0,
          quizCount: 0,
          bestScore: 0,
          avgScore: 0,
          badges: [],
          completedMaterialIds: [],
          bookmarkedMaterialIds: [],
        });
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Load Firestore + Server CMS data safely with starter seed fallback
  const refreshAllData = useCallback(async () => {
    setIsLoadingData(true);
    const staffAccess = Boolean(
      adminToken ||
        (auth.currentUser?.email === BOOTSTRAPPED_ADMIN_EMAIL && auth.currentUser?.emailVerified) ||
        profile?.role === 'guru' ||
        profile?.role === 'super_admin',
    );
    const currentUid = auth.currentUser?.uid;

    try {
      const serverCmsPromise = fetchCmsData(adminToken);
      const settingsSnap = await getDoc(doc(db, 'siteSettings', 'main')).catch(() => null);
      if (settingsSnap && settingsSnap.exists()) {
        setSiteSettings({ ...DEFAULT_SITE_SETTINGS, ...(settingsSnap.data() as SiteSettings) });
      }

      const [catSnap, matSnap, quizSnap, newsSnap, ekskulSnap, ssSnap, tpSnap, lbSnap, asesSnap, stdGradeSnap] = await Promise.all([
        getDocs(query(collection(db, 'categories'), limit(40))).catch(() => null),
        getDocs(
          staffAccess
            ? query(collection(db, 'materials'), limit(60))
            : query(collection(db, 'materials'), where('status', '==', 'published'), limit(60)),
        ).catch(() => null),
        getDocs(
          staffAccess
            ? query(collection(db, 'quizzes'), limit(40))
            : query(collection(db, 'quizzes'), where('status', '==', 'published'), limit(40)),
        ).catch(() => null),
        getDocs(
          staffAccess
            ? query(collection(db, 'news'), limit(40))
            : query(collection(db, 'news'), where('status', '==', 'published'), limit(40)),
        ).catch(() => null),
        getDocs(
          staffAccess
            ? query(collection(db, 'extracurriculars'), limit(40))
            : query(collection(db, 'extracurriculars'), where('status', '==', 'published'), limit(40)),
        ).catch(() => null),
        getDocs(
          staffAccess
            ? query(collection(db, 'sportScience'), limit(40))
            : query(collection(db, 'sportScience'), where('status', '==', 'published'), limit(40)),
        ).catch(() => null),
        getDocs(query(collection(db, 'trainingPlans'), where('isTemplate', '==', true), limit(30))).catch(() => null),
        getDocs(query(collection(db, 'leaderboard'), limit(30))).catch(() => null),
        getDocs(
          staffAccess
            ? query(collection(db, 'assessments'), limit(60))
            : query(collection(db, 'assessments'), where('status', '==', 'published'), limit(60)),
        ).catch(() => null),
        getDocs(query(collection(db, 'students'), limit(200))).catch(() => null),
      ]);

      const deletedIds = getDeletedSeedIds();
      let hasFirestoreContent = false;
      if (catSnap && !catSnap.empty) {
        hasFirestoreContent = true;
        const fetchedCats = catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CategoryItem, 'id'>) }));
        setCategories(
          mergeWithSeed(DEFAULT_CATEGORIES, fetchedCats, deletedIds).sort(
            (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0),
          ),
        );
      }
      if (matSnap && !matSnap.empty) {
        hasFirestoreContent = true;
        const fetchedMats = matSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MaterialItem, 'id'>) }));
        setMaterials(
          mergeWithSeed(DEFAULT_MATERIALS, fetchedMats, deletedIds).sort(
            (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0),
          ),
        );
      }
      if (quizSnap && !quizSnap.empty) {
        hasFirestoreContent = true;
        const fetchedQuizzes = quizSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizItem, 'id'>) }));
        setQuizzes(mergeWithSeed(DEFAULT_QUIZZES, fetchedQuizzes, deletedIds));
      }
      if (newsSnap && !newsSnap.empty) {
        hasFirestoreContent = true;
        const fetchedNews = newsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, 'id'>) }));
        setNews(mergeWithSeed(DEFAULT_NEWS, fetchedNews, deletedIds));
      }
      if (ekskulSnap && !ekskulSnap.empty) {
        hasFirestoreContent = true;
        const fetchedEkskul = ekskulSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ExtracurricularItem, 'id'>),
        }));
        setExtracurriculars(mergeWithSeed(DEFAULT_EXTRACURRICULARS, fetchedEkskul, deletedIds));
      }
      if (ssSnap && !ssSnap.empty) {
        hasFirestoreContent = true;
        const fetchedSs = ssSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SportScienceModule, 'id'>),
        }));
        setSportScience(
          mergeWithSeed(DEFAULT_SPORT_SCIENCE, fetchedSs, deletedIds).sort(
            (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0),
          ),
        );
      }
      if (tpSnap && !tpSnap.empty) {
        const fetchedTemplates = tpSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TrainingPlan, 'id'>),
        }));
        setTrainingPlans(fetchedTemplates);
      }
      if (lbSnap && !lbSnap.empty) {
        const entries = lbSnap.docs
          .map((d) => d.data() as LeaderboardEntry)
          .sort((a, b) => b.points - a.points);
        setLeaderboard(entries);
      }
      if (asesSnap && !asesSnap.empty) {
        const fetchedAses = asesSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AssessmentItem, 'id'>),
        }));
        setAssessments(mergeWithSeed(DEFAULT_ASSESSMENTS, fetchedAses, deletedIds));
      }
      if (stdGradeSnap && !stdGradeSnap.empty) {
        const loadedStudents = stdGradeSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRecord, 'id'>) }))
          .sort((a, b) => a.grade.localeCompare(b.grade) || a.fullName.localeCompare(b.fullName));
        if (staffAccess) {
          setStudents(loadedStudents);
        }
        const gradesSet = Array.from(
          new Set(loadedStudents.filter((s) => s.status === 'aktif').map((s) => s.grade)),
        ).sort();
        if (gradesSet.length > 0) setAvailableStudentGrades(gradesSet);
      }

      setUsingSeedFallback(!hasFirestoreContent);

      // Authenticated user-scoped reads
      if (currentUid) {
        const [notifSnap, attemptsSnap, regSnap] = await Promise.all([
          getDocs(
            staffAccess
              ? query(collection(db, 'notifications'), limit(30))
              : query(collection(db, 'notifications'), where('isGlobal', '==', true), limit(30)),
          ).catch(() => null),
          getDocs(
            staffAccess
              ? query(collection(db, 'quizAttempts'), limit(50))
              : query(collection(db, 'quizAttempts'), where('userId', '==', currentUid), limit(30)),
          ).catch(() => null),
          getDocs(
            staffAccess
              ? query(collection(db, 'extracurricularRegistrations'), limit(50))
              : query(collection(db, 'extracurricularRegistrations'), where('userId', '==', currentUid), limit(20)),
          ).catch(() => null),
        ]);

        if (notifSnap && !notifSnap.empty) {
          setNotifications(
            notifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) })),
          );
        }
        if (attemptsSnap) {
          setMyAttempts(
            attemptsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizAttemptItem, 'id'>) })),
          );
        }
        if (regSnap) {
          setRegistrations(
            regSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExtracurricularRegistration, 'id'>) })),
          );
        }

        if (staffAccess) {
          const [assessSnap, profilesSnap, subSnap] = await Promise.all([
            getDocs(query(collection(db, 'fitnessAssessments'), limit(60))).catch(() => null),
            getDocs(query(collection(db, 'userProfiles'), limit(60))).catch(() => null),
            getDocs(query(collection(db, 'assessmentSubmissions'), limit(400))).catch(() => null),
          ]);
          if (assessSnap) {
            setFitnessAssessments(
              assessSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FitnessAssessment, 'id'>) })),
            );
          }
          if (profilesSnap) {
            setAllProfiles(profilesSnap.docs.map((d) => d.data() as UserProfile));
          }
          if (subSnap) {
            setAssessmentSubmissions(
              subSnap.docs
                .map((d) => ({ id: d.id, ...(d.data() as Omit<AssessmentSubmission, 'id'>) }))
                .sort((a, b) => (b.submittedAtIso || '').localeCompare(a.submittedAtIso || '')),
            );
          }
        }
      }

      // Apply Server CMS store overlay so custom admin changes are visible to everyone
      const serverCms = await serverCmsPromise;
      const mergedDeleted = new Set<string>([
        ...deletedIds,
        ...(serverCms?.deletedSeedIds || []),
      ]);

      const overlayCollection = <T extends { id: string }>(
        defaults: T[],
        firestoreItems: T[],
        serverItems: T[] | undefined,
      ): T[] => {
        const base = mergeWithSeed(defaults, firestoreItems, mergedDeleted);
        if (!serverItems || serverItems.length === 0) return base;
        const map = new Map(base.map((it) => [it.id, it]));
        for (const sItem of serverItems) {
          if (mergedDeleted.has(sItem.id)) continue;
          const prev = map.get(sItem.id);
          map.set(sItem.id, prev ? { ...prev, ...sItem } : sItem);
        }
        return Array.from(map.values()).filter((it) => !mergedDeleted.has(it.id));
      };

      const fsCats =
        catSnap && !catSnap.empty
          ? catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CategoryItem, 'id'>) }))
          : [];
      const fsMats =
        matSnap && !matSnap.empty
          ? matSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MaterialItem, 'id'>) }))
          : [];
      const fsQuizzes =
        quizSnap && !quizSnap.empty
          ? quizSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuizItem, 'id'>) }))
          : [];
      const fsNews =
        newsSnap && !newsSnap.empty
          ? newsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsArticle, 'id'>) }))
          : [];
      const fsEkskul =
        ekskulSnap && !ekskulSnap.empty
          ? ekskulSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ExtracurricularItem, 'id'>),
            }))
          : [];
      const fsSs =
        ssSnap && !ssSnap.empty
          ? ssSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<SportScienceModule, 'id'>),
            }))
          : [];
      const fsAses =
        asesSnap && !asesSnap.empty
          ? asesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AssessmentItem, 'id'>) }))
          : [];

      if (serverCms) {
        if (serverCms.siteSettings) {
          setSiteSettings({ ...DEFAULT_SITE_SETTINGS, ...(serverCms.siteSettings as SiteSettings) });
        }
        const sc = serverCms.collections || {};
        setCategories(
          overlayCollection(DEFAULT_CATEGORIES, fsCats, sc.categories as unknown as CategoryItem[] | undefined).sort(
            (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0),
          ),
        );
        setMaterials(
          overlayCollection(DEFAULT_MATERIALS, fsMats, sc.materials as unknown as MaterialItem[] | undefined).sort(
            (a, b) => (a.sortOrder || 0) - (b.sortOrder || 0),
          ),
        );
        setQuizzes(overlayCollection(DEFAULT_QUIZZES, fsQuizzes, sc.quizzes as unknown as QuizItem[] | undefined));
        setNews(overlayCollection(DEFAULT_NEWS, fsNews, sc.news as unknown as NewsArticle[] | undefined));
        setExtracurriculars(
          overlayCollection(
            DEFAULT_EXTRACURRICULARS,
            fsEkskul,
            sc.extracurriculars as unknown as ExtracurricularItem[] | undefined,
          ),
        );
        setSportScience(
          overlayCollection(
            DEFAULT_SPORT_SCIENCE,
            fsSs,
            sc.sportScience as unknown as SportScienceModule[] | undefined,
          ).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
        );
        setAssessments(
          overlayCollection(DEFAULT_ASSESSMENTS, fsAses, sc.assessments as unknown as AssessmentItem[] | undefined),
        );
        if (Array.isArray(sc.notifications) && sc.notifications.length > 0) {
          setNotifications(
            overlayCollection(
              DEFAULT_NOTIFICATIONS,
              [],
              sc.notifications as unknown as NotificationItem[] | undefined,
            ),
          );
        }
        if (serverCms.availableStudentGrades && serverCms.availableStudentGrades.length > 0) {
          setAvailableStudentGrades(serverCms.availableStudentGrades);
        }
        if (serverCms.isAdmin) {
          const fsStudents =
            stdGradeSnap && !stdGradeSnap.empty
              ? stdGradeSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRecord, 'id'>) }))
              : [];
          const mergedStudents = overlayCollection(
            DEFAULT_STUDENTS,
            fsStudents,
            sc.students as unknown as StudentRecord[] | undefined,
          ).sort((a, b) => a.grade.localeCompare(b.grade) || a.fullName.localeCompare(b.fullName));
          setStudents(mergedStudents);

          if (Array.isArray(sc.assessmentSubmissions)) {
            setAssessmentSubmissions(
              (sc.assessmentSubmissions as unknown as AssessmentSubmission[]).sort((a, b) =>
                (b.submittedAtIso || '').localeCompare(a.submittedAtIso || ''),
              ),
            );
          }
          if (Array.isArray(sc.registrations)) {
            setRegistrations(sc.registrations as unknown as ExtracurricularRegistration[]);
          }
          if (Array.isArray(sc.fitnessAssessments)) {
            setFitnessAssessments(sc.fitnessAssessments as unknown as FitnessAssessment[]);
          }
        }
      }
    } finally {
      setIsLoadingData(false);
    }
  }, [profile?.role, adminToken]);

  useEffect(() => {
    if (authReady) {
      refreshAllData();
    }
  }, [authReady, user?.uid, profile?.role, adminToken, refreshAllData]);

  const setupAdminAccount = async (username: string, password: string) => {
    const res = await setupAdminAccountApi({ username, password });
    setAdminToken(res.token);
    setAdminUsername(res.username);
    setAdminAuthStatus({
      envManaged: res.envManaged,
      needsSetup: false,
      configured: true,
    });
    pushToast('success', `Akun admin "${res.username}" berhasil dibuat dan masuk!`);
  };

  const loginAsAdmin = async (username: string, password: string) => {
    const res = await loginAdminApi({ username, password });
    setAdminToken(res.token);
    setAdminUsername(res.username);
    setAdminAuthStatus({
      envManaged: res.envManaged,
      needsSetup: false,
      configured: true,
    });
    pushToast('success', `Selamat datang, Admin ${res.username}!`);
  };

  const changeAdminCredentials = async (payload: {
    currentPassword: string;
    newUsername?: string;
    newPassword?: string;
  }): Promise<string> => {
    if (!adminToken) throw new Error('Sesi admin tidak aktif.');
    const res = await changeAdminCredentialsApi(adminToken, payload);
    setAdminToken(res.token);
    setAdminUsername(res.username);
    const msg = res.message || 'Kredensial admin berhasil diperbarui.';
    pushToast('success', msg);
    return msg;
  };

  const logoutAdmin = async () => {
    await logoutAdminApi(adminToken);
    setAdminToken(null);
    setAdminUsername(null);
    setActiveNav('dashboard');
    pushToast('info', 'Keluar dari sesi Admin CMS.');
  };

  const loginWithGoogle = async () => {
    if (googleLoginInFlightRef.current) return;
    googleLoginInFlightRef.current = true;
    try {
      await signInWithPopup(auth, googleProvider);
      pushToast('success', 'Berhasil masuk ke PJOK Digital!');
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        pushToast('info', 'Login Google dibatalkan.');
        return;
      }
      if (code === 'auth/popup-blocked') {
        pushToast('error', 'Jendela login diblokir browser. Izinkan popup lalu coba lagi.');
        return;
      }
      if (code === 'auth/network-request-failed') {
        pushToast('error', 'Koneksi internet bermasalah. Periksa jaringan lalu coba lagi.');
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        pushToast('error', 'Domain aplikasi belum diizinkan pada pengaturan Firebase Auth.');
        return;
      }
      console.error('Login failed:', err);
      pushToast('error', 'Gagal masuk dengan Google. Silakan coba lagi.');
    } finally {
      googleLoginInFlightRef.current = false;
    }
  };

  const logout = async () => {
    if (adminToken) {
      await logoutAdmin();
    }
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
      setActiveNav('dashboard');
      pushToast('info', 'Anda telah keluar dari akun.');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const updateOwnGrade = async (grade: string) => {
    if (!profile) return;
    setProfile({ ...profile, grade });
    if (!user) return;
    try {
      await updateDoc(doc(db, 'userProfiles', user.uid), {
        grade: grade.slice(0, 30),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'leaderboard', user.uid), {
        grade: grade.slice(0, 30),
        updatedAt: serverTimestamp(),
      });
      pushToast('success', 'Kelas profil berhasil diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `userProfiles/${user.uid}`);
    }
  };

  const toggleBookmark = async (materialId: string) => {
    if (!profile) return;
    const exists = profile.bookmarkedMaterialIds.includes(materialId);
    const next = exists
      ? profile.bookmarkedMaterialIds.filter((id) => id !== materialId)
      : [...profile.bookmarkedMaterialIds.slice(0, 99), materialId];
    setProfile({ ...profile, bookmarkedMaterialIds: next });
    localStorage.setItem(LOCAL_BOOKMARKS_KEY, JSON.stringify(next));
    pushToast('info', exists ? 'Bookmark materi dihapus.' : 'Materi disimpan ke bookmark.');

    if (user) {
      try {
        await updateDoc(doc(db, 'userProfiles', user.uid), {
          bookmarkedMaterialIds: next,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `userProfiles/${user.uid}`);
      }
    }
  };

  const toggleCompleteMaterial = async (materialId: string) => {
    if (!profile) return;
    const exists = profile.completedMaterialIds.includes(materialId);
    const next = exists
      ? profile.completedMaterialIds.filter((id) => id !== materialId)
      : [...profile.completedMaterialIds.slice(0, 99), materialId];

    const earnedPoints = exists ? Math.max(0, profile.points - 25) : profile.points + 25;
    const nextBadges = [...profile.badges];
    if (next.length >= 3 && !nextBadges.includes('knowledge_explorer')) {
      nextBadges.push('knowledge_explorer');
    }
    const mat = materials.find((m) => m.id === materialId);
    if (
      mat &&
      (mat.category === 'Kesehatan' || mat.category === 'Pola Hidup Sehat' || mat.category === 'Kebugaran Jasmani') &&
      !exists &&
      !nextBadges.includes('healthy_lifestyle')
    ) {
      nextBadges.push('healthy_lifestyle');
    }
    if (earnedPoints >= 300 && !nextBadges.includes('sport_master')) {
      nextBadges.push('sport_master');
    }

    setProfile({ ...profile, completedMaterialIds: next, points: earnedPoints, badges: nextBadges });
    localStorage.setItem(LOCAL_COMPLETED_KEY, JSON.stringify(next));
    pushToast('success', exists ? 'Status belajar dibatalkan.' : 'Hebat! Materi ditandai selesai (+25 poin).');

    if (user) {
      try {
        await updateDoc(doc(db, 'userProfiles', user.uid), {
          completedMaterialIds: next,
          points: earnedPoints,
          badges: nextBadges,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'leaderboard', user.uid), {
          points: earnedPoints,
          badgeCount: nextBadges.length,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `userProfiles/${user.uid}`);
      }
    }
  };

  const recordQuizAttempt = async ({
    quiz,
    correctCount,
    score,
    durationSeconds,
  }: {
    quiz: QuizItem;
    correctCount: number;
    score: number;
    durationSeconds: number;
  }): Promise<string[]> => {
    const newBadges: string[] = [];
    const currentBadges = profile?.badges || [];
    const earnedPts = Math.max(20, Math.round(score * 0.8));

    if (!currentBadges.includes('first_quiz')) newBadges.push('first_quiz');
    if (score >= 90 && !currentBadges.includes('quiz_champion')) newBadges.push('quiz_champion');
    const nextPoints = (profile?.points || 0) + earnedPts;
    if (nextPoints >= 300 && !currentBadges.includes('sport_master')) newBadges.push('sport_master');

    const mergedBadges = Array.from(new Set([...currentBadges, ...newBadges])).slice(0, 20);
    const nextQuizCount = (profile?.quizCount || 0) + 1;
    const prevTotal = (profile?.avgScore || 0) * (profile?.quizCount || 0);
    const nextAvg = Math.round((prevTotal + score) / nextQuizCount);
    const nextBest = Math.max(profile?.bestScore || 0, score);

    if (profile) {
      setProfile({
        ...profile,
        points: nextPoints,
        quizCount: nextQuizCount,
        avgScore: nextAvg,
        bestScore: nextBest,
        badges: mergedBadges,
      });
    }

    const attemptLocal: QuizAttemptItem = {
      id: `att-${Date.now()}`,
      userId: user?.uid || 'guest',
      userName: profile?.displayName || 'Siswa',
      quizId: quiz.id,
      quizTitle: quiz.title,
      category: quiz.category,
      score,
      correctCount,
      totalQuestions: quiz.questions.length,
      durationSeconds,
    };
    setMyAttempts((prev) => [attemptLocal, ...prev]);

    if (user) {
      try {
        await setDoc(doc(db, 'quizAttempts', attemptLocal.id), {
          userId: user.uid,
          userName: (profile?.displayName || user.displayName || 'Siswa').slice(0, 100),
          quizId: quiz.id.slice(0, 128),
          quizTitle: quiz.title.slice(0, 160),
          category: quiz.category.slice(0, 80),
          score,
          correctCount,
          totalQuestions: quiz.questions.length,
          durationSeconds,
          createdAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'userProfiles', user.uid), {
          points: nextPoints,
          quizCount: nextQuizCount,
          avgScore: nextAvg,
          bestScore: nextBest,
          badges: mergedBadges,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'leaderboard', user.uid), {
          points: nextPoints,
          quizCount: nextQuizCount,
          badgeCount: mergedBadges.length,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'quizAttempts');
      }
    }

    return newBadges.map((id) => BADGE_DEFINITIONS.find((b) => b.id === id)?.label || id);
  };

  const submitRegistration = async (payload: {
    studentName: string;
    grade: string;
    nis: string;
    extracurricularId: string;
    extracurricularName: string;
    parentContact: string;
    parentConsent: boolean;
  }) => {
    if (!user) {
      pushToast('info', 'Silakan masuk dengan Google terlebih dahulu untuk mengirim pendaftaran.');
      throw new Error('AUTH_REQUIRED');
    }
    const id = `reg-${Date.now()}`;
    const docData = {
      userId: user.uid,
      studentName: payload.studentName.trim().slice(0, 100),
      grade: payload.grade.trim().slice(0, 30),
      nis: payload.nis.trim().slice(0, 40),
      extracurricularId: payload.extracurricularId.slice(0, 128),
      extracurricularName: payload.extracurricularName.slice(0, 120),
      parentContact: payload.parentContact.trim().slice(0, 60),
      parentConsent: Boolean(payload.parentConsent),
      status: 'pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'extracurricularRegistrations', id), docData);
      setRegistrations((prev) => [{ id, ...docData, createdAt: undefined, updatedAt: undefined }, ...prev]);
      pushToast('success', `Pendaftaran ${payload.extracurricularName} berhasil dikirim!`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'extracurricularRegistrations');
    }
  };

  const saveTrainingPlan = async (
    plan: Omit<TrainingPlan, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { id?: string },
  ) => {
    const id = plan.id || `tp-${Date.now()}`;
    if (!user) {
      const localPlan: TrainingPlan = { ...plan, id, ownerId: 'guest' };
      setTrainingPlans((prev) => [localPlan, ...prev.filter((p) => p.id !== id)]);
      pushToast('info', 'Rencana latihan disimpan sementara. Masuk untuk menyimpan permanen.');
      return;
    }
    const isTpl = isGuruOrAdmin ? Boolean(plan.isTemplate) : false;
    try {
      const ref = doc(db, 'trainingPlans', id);
      const existsSnap = await getDoc(ref);
      const payload = {
        title: plan.title.slice(0, 140),
        sportType: plan.sportType.slice(0, 80),
        goal: plan.goal.slice(0, 240),
        physicalComponent: plan.physicalComponent.slice(0, 80),
        durationMinutes: Math.max(5, Math.min(300, Number(plan.durationMinutes) || 30)),
        frequencyPerWeek: Math.max(1, Math.min(7, Number(plan.frequencyPerWeek) || 3)),
        intensity: plan.intensity.slice(0, 60),
        method: plan.method.slice(0, 80),
        warmup: plan.warmup.slice(0, 1200),
        mainActivity: plan.mainActivity.slice(0, 2400),
        cooldown: plan.cooldown.slice(0, 1000),
        safetyNotes: plan.safetyNotes.slice(0, 800),
        isTemplate: isTpl,
        updatedAt: serverTimestamp(),
      };
      if (existsSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { ...payload, ownerId: user.uid, createdAt: serverTimestamp() });
      }
      setTrainingPlans((prev) => [
        { id, ownerId: user.uid, ...payload, updatedAt: undefined },
        ...prev.filter((p) => p.id !== id),
      ]);
      pushToast('success', 'Rencana latihan berhasil disimpan!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `trainingPlans/${id}`);
    }
  };

  const deleteTrainingPlan = async (id: string) => {
    setTrainingPlans((prev) => prev.filter((p) => p.id !== id));
    if (!user) return;
    try {
      await deleteDoc(doc(db, 'trainingPlans', id));
      pushToast('info', 'Rencana latihan dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `trainingPlans/${id}`);
    }
  };

  // --- Admin CMS CRUD (routes through verified server CMS API when logged in with custom Admin account) ---
  const saveSiteSettings = async (settings: SiteSettings) => {
    const cleanSettings: SiteSettings = {
      siteName: settings.siteName.slice(0, 80),
      tagline: settings.tagline.slice(0, 180),
      logoText: settings.logoText.slice(0, 40),
      primaryColor: /^#[0-9A-Fa-f]{6}$/.test(settings.primaryColor) ? settings.primaryColor : '#1769FF',
      accentColor: /^#[0-9A-Fa-f]{6}$/.test(settings.accentColor) ? settings.accentColor : '#FF8A26',
      heroHeadline: settings.heroHeadline.slice(0, 160),
      heroSubheadline: settings.heroSubheadline.slice(0, 360),
      heroImageUrl: safeImageUrl(settings.heroImageUrl) || '',
      scienceHeroImageUrl: safeImageUrl(settings.scienceHeroImageUrl) || '',
      heroCtaPrimary: settings.heroCtaPrimary.slice(0, 60),
      heroCtaSecondary: settings.heroCtaSecondary.slice(0, 60),
      footerDescription: settings.footerDescription.slice(0, 400),
      schoolName: settings.schoolName.slice(0, 120),
      contactEmail: settings.contactEmail.slice(0, 120),
      contactPhone: settings.contactPhone.slice(0, 40),
      contactAddress: settings.contactAddress.slice(0, 240),
      socialInstagram: settings.socialInstagram.slice(0, 200),
      socialYoutube: settings.socialYoutube.slice(0, 200),
      socialTiktok: settings.socialTiktok.slice(0, 200),
      showLeaderboard: Boolean(settings.showLeaderboard),
    };
    setSiteSettings(cleanSettings);
    if (adminToken) {
      try {
        await saveCmsSiteSettings(adminToken, cleanSettings);
        pushToast('success', 'Pengaturan website berhasil disimpan.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
      }
      return;
    }
    if (!user) return;
    try {
      await setDoc(doc(db, 'siteSettings', 'main'), {
        ...cleanSettings,
        updatedAt: serverTimestamp(),
      });
      pushToast('success', 'Pengaturan website berhasil disimpan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'siteSettings/main');
    }
  };

  const upsertCategory = async (item: Partial<CategoryItem> & { name: string }) => {
    const id = item.id || `cat-${sanitizeId(item.name)}-${Date.now().toString().slice(-4)}`;
    const payload = {
      name: item.name.slice(0, 80),
      slug: sanitizeId(item.slug || item.name),
      description: (item.description || '').slice(0, 200),
      iconKey: (item.iconKey || 'activity').slice(0, 40),
      colorHex: /^#[0-9A-Fa-f]{6}$/.test(item.colorHex || '') ? item.colorHex! : '#1769FF',
      type: item.type || 'quick_access',
      sortOrder: Number(item.sortOrder) || categories.length + 1,
      updatedAt: serverTimestamp(),
    };
    if (adminToken) {
      try {
        removeDeletedSeedId(id);
        await saveCmsDoc(adminToken, 'categories', id, { ...payload, id, updatedAt: undefined });
        await refreshAllData();
        pushToast('success', `Kategori "${payload.name}" disimpan.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan kategori.');
      }
      return;
    }
    const ref = doc(db, 'categories', id);
    try {
      removeDeletedSeedId(id);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
      }
      await refreshAllData();
      pushToast('success', `Kategori "${payload.name}" disimpan.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
    }
  };

  const deleteCategory = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'categories', id);
        addDeletedSeedId(id);
        setCategories((prev) => prev.filter((c) => c.id !== id));
        pushToast('info', 'Kategori dihapus.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus kategori.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'categories', id));
      addDeletedSeedId(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      pushToast('info', 'Kategori dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `categories/${id}`);
    }
  };

  const upsertMaterial = async (item: Partial<MaterialItem> & { title: string }) => {
    if (!user && !adminToken) return;
    const id = item.id || `mat-${sanitizeId(item.title)}-${Date.now().toString().slice(-4)}`;
    const payload = {
      title: item.title.slice(0, 160),
      category: (item.category || 'Permainan Bola Besar').slice(0, 80),
      sportTag: (item.sportTag || 'PJOK').slice(0, 60),
      grade: item.grade || 'Kelas VII',
      semester: item.semester || 'Ganjil',
      curriculum: (item.curriculum || 'Kurikulum Merdeka').slice(0, 60),
      difficulty: item.difficulty || 'Pemula',
      durationMinutes: Math.max(5, Math.min(600, Number(item.durationMinutes) || 20)),
      thumbnailUrl: safeImageUrl(item.thumbnailUrl) || '',
      videoUrl: (item.videoUrl || '').slice(0, 500),
      summary: (item.summary || '').slice(0, 600),
      learningObjectives: (item.learningObjectives || []).slice(0, 20),
      competencies: (item.competencies || []).slice(0, 20),
      coreContent: (item.coreContent || '').slice(0, 15000),
      basicConcepts: (item.basicConcepts || '').slice(0, 5000),
      techniqueExplanation: (item.techniqueExplanation || '').slice(0, 8000),
      executionSteps: (item.executionSteps || []).slice(0, 25),
      commonMistakes: (item.commonMistakes || []).slice(0, 20),
      gameRules: (item.gameRules || '').slice(0, 5000),
      safetyTips: (item.safetyTips || '').slice(0, 4000),
      benefits: (item.benefits || '').slice(0, 3000),
      reflection: (item.reflection || '').slice(0, 2000),
      references: (item.references || []).slice(0, 20),
      allowDownload: item.allowDownload !== false,
      status: item.status || 'published',
      sortOrder: Number(item.sortOrder) || materials.length + 1,
      authorName: (item.authorName || (adminUsername ? `Admin ${adminUsername}` : profile?.displayName) || 'Tim Guru PJOK').slice(0, 100),
      updatedAt: serverTimestamp(),
    };
    if (adminToken) {
      try {
        removeDeletedSeedId(id);
        await saveCmsDoc(adminToken, 'materials', id, { ...payload, id, authorId: `admin-${adminUsername || 'cms'}`, updatedAt: undefined });
        await refreshAllData();
        pushToast('success', `Materi "${payload.title}" disimpan.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan materi.');
      }
      return;
    }
    const ref = doc(db, 'materials', id);
    try {
      removeDeletedSeedId(id);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { ...payload, authorId: user!.uid, createdAt: serverTimestamp() });
      }
      await refreshAllData();
      pushToast('success', `Materi "${payload.title}" disimpan.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `materials/${id}`);
    }
  };

  const deleteMaterial = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'materials', id);
        addDeletedSeedId(id);
        setMaterials((prev) => prev.filter((m) => m.id !== id));
        pushToast('info', 'Materi dihapus.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus materi.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'materials', id));
      addDeletedSeedId(id);
      setMaterials((prev) => prev.filter((m) => m.id !== id));
      pushToast('info', 'Materi dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `materials/${id}`);
    }
  };

  const upsertQuiz = async (item: Partial<QuizItem> & { title: string }) => {
    if (!user && !adminToken) return;
    const id = item.id || `quiz-${sanitizeId(item.title)}-${Date.now().toString().slice(-4)}`;
    const safeQuestions = (item.questions && item.questions.length > 0 ? item.questions : []).slice(0, 30);
    if (safeQuestions.length === 0) {
      pushToast('error', 'Kuis harus memiliki minimal 1 soal.');
      return;
    }
    const payload = {
      title: item.title.slice(0, 160),
      description: (item.description || '').slice(0, 600),
      category: (item.category || 'Sepak Bola').slice(0, 80),
      grade: item.grade || 'Semua Kelas',
      difficulty: item.difficulty || 'Sedang',
      timeLimitMinutes: Math.max(1, Math.min(180, Number(item.timeLimitMinutes) || 10)),
      enableTimer: Boolean(item.enableTimer),
      instructions: (item.instructions || '').slice(0, 800),
      recommendedMaterialId: (item.recommendedMaterialId || '').slice(0, 128),
      questions: safeQuestions,
      status: item.status || 'published',
      updatedAt: serverTimestamp(),
    };
    if (adminToken) {
      try {
        removeDeletedSeedId(id);
        await saveCmsDoc(adminToken, 'quizzes', id, { ...payload, id, authorId: `admin-${adminUsername || 'cms'}`, updatedAt: undefined });
        await refreshAllData();
        pushToast('success', `Kuis "${payload.title}" berhasil disimpan.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan kuis.');
      }
      return;
    }
    const ref = doc(db, 'quizzes', id);
    try {
      removeDeletedSeedId(id);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { ...payload, authorId: user!.uid, createdAt: serverTimestamp() });
      }
      await refreshAllData();
      pushToast('success', `Kuis "${payload.title}" berhasil disimpan.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `quizzes/${id}`);
    }
  };

  const deleteQuiz = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'quizzes', id);
        addDeletedSeedId(id);
        setQuizzes((prev) => prev.filter((q) => q.id !== id));
        pushToast('info', 'Kuis dihapus.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus kuis.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'quizzes', id));
      addDeletedSeedId(id);
      setQuizzes((prev) => prev.filter((q) => q.id !== id));
      pushToast('info', 'Kuis dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `quizzes/${id}`);
    }
  };

  const upsertNews = async (item: Partial<NewsArticle> & { title: string }) => {
    if (!user && !adminToken) return;
    const id = item.id || `news-${sanitizeId(item.title)}-${Date.now().toString().slice(-4)}`;
    const payload = {
      title: item.title.slice(0, 180),
      category: (item.category || 'Kegiatan Sekolah').slice(0, 80),
      summary: (item.summary || '').slice(0, 600),
      content: (item.content || '').slice(0, 15000),
      thumbnailUrl: safeImageUrl(item.thumbnailUrl) || '',
      authorName: (item.authorName || (adminUsername ? `Admin ${adminUsername}` : profile?.displayName) || 'Redaksi PJOK Digital').slice(0, 100),
      readMinutes: Math.max(1, Math.min(120, Number(item.readMinutes) || 3)),
      isHero: Boolean(item.isHero),
      isInspiration: Boolean(item.isInspiration),
      referenceSource: (item.referenceSource || '').slice(0, 240),
      status: item.status || 'published',
      updatedAt: serverTimestamp(),
    };
    if (adminToken) {
      try {
        removeDeletedSeedId(id);
        await saveCmsDoc(adminToken, 'news', id, { ...payload, id, authorId: `admin-${adminUsername || 'cms'}`, updatedAt: undefined });
        await refreshAllData();
        pushToast('success', `Berita "${payload.title}" disimpan.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan berita.');
      }
      return;
    }
    const ref = doc(db, 'news', id);
    try {
      removeDeletedSeedId(id);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { ...payload, authorId: user!.uid, createdAt: serverTimestamp() });
      }
      await refreshAllData();
      pushToast('success', `Berita "${payload.title}" disimpan.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `news/${id}`);
    }
  };

  const deleteNews = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'news', id);
        addDeletedSeedId(id);
        setNews((prev) => prev.filter((n) => n.id !== id));
        pushToast('info', 'Berita dihapus.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus berita.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'news', id));
      addDeletedSeedId(id);
      setNews((prev) => prev.filter((n) => n.id !== id));
      pushToast('info', 'Berita dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `news/${id}`);
    }
  };

  const upsertExtracurricular = async (item: Partial<ExtracurricularItem> & { name: string }) => {
    const id = item.id || `ekskul-${sanitizeId(item.name)}-${Date.now().toString().slice(-4)}`;
    const payload = {
      name: item.name.slice(0, 100),
      category: (item.category || item.name).slice(0, 80),
      description: (item.description || '').slice(0, 800),
      objective: (item.objective || '').slice(0, 600),
      advisorName: (item.advisorName || '').slice(0, 100),
      coachName: (item.coachName || '').slice(0, 100),
      schedule: (item.schedule || 'Belum dijadwalkan').slice(0, 160),
      location: (item.location || 'Lapangan Sekolah').slice(0, 160),
      requirements: (item.requirements || '').slice(0, 600),
      trainingProgram: (item.trainingProgram || '').slice(0, 4000),
      achievements: (item.achievements || []).slice(0, 20),
      thumbnailUrl: safeImageUrl(item.thumbnailUrl) || '',
      isOpen: item.isOpen !== false,
      status: item.status || 'published',
      updatedAt: serverTimestamp(),
    };
    if (adminToken) {
      try {
        removeDeletedSeedId(id);
        await saveCmsDoc(adminToken, 'extracurriculars', id, { ...payload, id, updatedAt: undefined });
        await refreshAllData();
        pushToast('success', `Ekstrakurikuler "${payload.name}" disimpan.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan ekstrakurikuler.');
      }
      return;
    }
    const ref = doc(db, 'extracurriculars', id);
    try {
      removeDeletedSeedId(id);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
      }
      await refreshAllData();
      pushToast('success', `Ekstrakurikuler "${payload.name}" disimpan.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `extracurriculars/${id}`);
    }
  };

  const deleteExtracurricular = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'extracurriculars', id);
        addDeletedSeedId(id);
        setExtracurriculars((prev) => prev.filter((e) => e.id !== id));
        pushToast('info', 'Ekstrakurikuler dihapus.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus ekstrakurikuler.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'extracurriculars', id));
      addDeletedSeedId(id);
      setExtracurriculars((prev) => prev.filter((e) => e.id !== id));
      pushToast('info', 'Ekstrakurikuler dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `extracurriculars/${id}`);
    }
  };

  const updateRegistrationStatus = async (id: string, status: ExtracurricularRegistration['status']) => {
    if (adminToken) {
      try {
        await saveCmsDoc(adminToken, 'registrations', id, { id, status });
        setRegistrations((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
        pushToast('success', 'Status pendaftaran diperbarui.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal memperbarui status.');
      }
      return;
    }
    try {
      await updateDoc(doc(db, 'extracurricularRegistrations', id), {
        status,
        updatedAt: serverTimestamp(),
      });
      setRegistrations((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
      pushToast('success', 'Status pendaftaran diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `extracurricularRegistrations/${id}`);
    }
  };

  const upsertSportScience = async (item: Partial<SportScienceModule> & { title: string }) => {
    const id = item.id || `ss-${sanitizeId(item.title)}-${Date.now().toString().slice(-4)}`;
    const payload = {
      title: item.title.slice(0, 140),
      category: (item.category || 'Exercise Physiology').slice(0, 80),
      summary: (item.summary || '').slice(0, 500),
      content: (item.content || '').slice(0, 8000),
      keyFormula: (item.keyFormula || '').slice(0, 240),
      exampleActivity: (item.exampleActivity || '').slice(0, 800),
      safetyNote: (item.safetyNote || '').slice(0, 600),
      iconKey: (item.iconKey || 'activity').slice(0, 40),
      colorHex: /^#[0-9A-Fa-f]{6}$/.test(item.colorHex || '') ? item.colorHex! : '#1769FF',
      thumbnailUrl: safeImageUrl(item.thumbnailUrl) || '',
      sortOrder: Number(item.sortOrder) || sportScience.length + 1,
      status: item.status || 'published',
      updatedAt: serverTimestamp(),
    };
    if (adminToken) {
      try {
        removeDeletedSeedId(id);
        await saveCmsDoc(adminToken, 'sportScience', id, { ...payload, id, updatedAt: undefined });
        await refreshAllData();
        pushToast('success', `Modul Sport Science "${payload.title}" disimpan.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan modul Sport Science.');
      }
      return;
    }
    const ref = doc(db, 'sportScience', id);
    try {
      removeDeletedSeedId(id);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
      }
      await refreshAllData();
      pushToast('success', `Modul Sport Science "${payload.title}" disimpan.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `sportScience/${id}`);
    }
  };

  const deleteSportScience = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'sportScience', id);
        addDeletedSeedId(id);
        setSportScience((prev) => prev.filter((s) => s.id !== id));
        pushToast('info', 'Modul Sport Science dihapus.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus modul Sport Science.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'sportScience', id));
      addDeletedSeedId(id);
      setSportScience((prev) => prev.filter((s) => s.id !== id));
      pushToast('info', 'Modul Sport Science dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `sportScience/${id}`);
    }
  };

  const addFitnessAssessment = async (
    item: Omit<FitnessAssessment, 'id' | 'recordedBy' | 'createdAt' | 'updatedAt'>,
  ) => {
    if (!user && !adminToken) return;
    const id = `fa-${Date.now()}`;
    const docData = {
      recordedBy: user?.uid || `admin-${adminUsername || 'cms'}`,
      studentName: item.studentName.slice(0, 100),
      grade: item.grade.slice(0, 30),
      testType: item.testType.slice(0, 80),
      metricValue: Number(item.metricValue) || 0,
      metricUnit: item.metricUnit.slice(0, 40),
      ageContext: (item.ageContext || '').slice(0, 80),
      notes: (item.notes || '').slice(0, 500),
      testDate: item.testDate.slice(0, 30),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (adminToken) {
      try {
        await saveCmsDoc(adminToken, 'fitnessAssessments', id, { ...docData, id, createdAt: undefined, updatedAt: undefined });
        setFitnessAssessments((prev) => [{ id, ...docData, createdAt: undefined, updatedAt: undefined }, ...prev]);
        pushToast('success', 'Hasil tes kebugaran siswa berhasil dicatat.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan tes kebugaran.');
      }
      return;
    }
    try {
      await setDoc(doc(db, 'fitnessAssessments', id), docData);
      setFitnessAssessments((prev) => [{ id, ...docData, createdAt: undefined, updatedAt: undefined }, ...prev]);
      pushToast('success', 'Hasil tes kebugaran siswa berhasil dicatat.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'fitnessAssessments');
    }
  };

  const deleteFitnessAssessment = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'fitnessAssessments', id);
        setFitnessAssessments((prev) => prev.filter((f) => f.id !== id));
        pushToast('info', 'Catatan tes kebugaran dihapus.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus catatan.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'fitnessAssessments', id));
      setFitnessAssessments((prev) => prev.filter((f) => f.id !== id));
      pushToast('info', 'Catatan tes kebugaran dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `fitnessAssessments/${id}`);
    }
  };

  const addNotification = async (item: Omit<NotificationItem, 'id' | 'createdAt'>) => {
    const id = `notif-${Date.now()}`;
    const payload = {
      title: item.title.slice(0, 120),
      message: item.message.slice(0, 400),
      category: (item.category || 'Info').slice(0, 40),
      linkView: item.linkView || 'dashboard',
      isGlobal: Boolean(item.isGlobal),
      createdAt: serverTimestamp(),
    };
    if (adminToken) {
      try {
        await saveCmsDoc(adminToken, 'notifications', id, { ...payload, id, createdAt: undefined });
        setNotifications((prev) => [{ id, ...payload, createdAt: undefined }, ...prev]);
        pushToast('success', 'Notifikasi berhasil dipublikasikan.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan notifikasi.');
      }
      return;
    }
    try {
      await setDoc(doc(db, 'notifications', id), payload);
      setNotifications((prev) => [{ id, ...payload, createdAt: undefined }, ...prev]);
      pushToast('success', 'Notifikasi berhasil dipublikasikan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'notifications');
    }
  };

  const deleteNotification = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'notifications', id);
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        pushToast('info', 'Notifikasi dihapus.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus notifikasi.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'notifications', id));
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      pushToast('info', 'Notifikasi dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `notifications/${id}`);
    }
  };

  const updateUserRole = async (uid: string, role: UserRole) => {
    try {
      await updateDoc(doc(db, 'userProfiles', uid), {
        role,
        updatedAt: serverTimestamp(),
      });
      if (role === 'super_admin') {
        await setDoc(doc(db, 'admins', uid), {
          uid,
          grantedBy: user?.uid || 'system',
          createdAt: serverTimestamp(),
        });
      } else {
        await deleteDoc(doc(db, 'admins', uid)).catch(() => {});
      }
      setAllProfiles((prev) => prev.map((p) => (p.uid === uid ? { ...p, role } : p)));
      pushToast('success', 'Peran pengguna berhasil diperbarui.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `userProfiles/${uid}`);
    }
  };

  // --- Assessment Student Login & Submission ---
  const verifyStudentLogin = async (
    identifier: string,
    grade: string,
  ): Promise<{ ok: boolean; message?: string; session?: StudentSession }> => {
    const cleanId = identifier.trim().toLowerCase();
    const cleanGrade = grade.trim().toLowerCase();
    if (!cleanId || !cleanGrade) {
      return { ok: false, message: 'Masukkan NISN atau Nama Lengkap serta pilih Kelas terlebih dahulu.' };
    }

    // 1. Check server CMS student directory first (includes custom-admin edits)
    const serverRes = await lookupStudentApi(identifier, grade);
    if (serverRes?.student) {
      const match = serverRes.student;
      const session: StudentSession = {
        studentId: match.id,
        nisn: match.nisn,
        fullName: match.fullName,
        grade: match.grade,
        loggedInAt: new Date().toISOString(),
      };
      setStudentSession(session);
      return { ok: true, session };
    }

    let pool: StudentRecord[] = [];
    try {
      const snap = await getDocs(
        query(collection(db, 'students'), where('grade', '==', grade.trim()), limit(200)),
      );
      if (!snap.empty) {
        pool = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRecord, 'id'>) }));
      } else {
        // Also try full bounded roster in case class casing differs
        const allSnap = await getDocs(query(collection(db, 'students'), limit(200)));
        if (!allSnap.empty) {
          pool = allSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRecord, 'id'>) }));
        }
      }
    } catch {
      // Fallback below if Firestore not reachable or empty
    }

    if (pool.length === 0 && !serverRes?.hasServerStudents) {
      pool = DEFAULT_STUDENTS;
    }

    const match = pool.find(
      (s) =>
        s.status === 'aktif' &&
        s.grade.trim().toLowerCase() === cleanGrade &&
        (s.nisn.trim().toLowerCase() === cleanId || s.fullName.trim().toLowerCase() === cleanId),
    );

    if (!match) {
      return {
        ok: false,
        message: 'Data murid tidak ditemukan atau berstatus nonaktif. Periksa kembali NISN / Nama Lengkap dan Kelas.',
      };
    }

    const session: StudentSession = {
      studentId: match.id,
      nisn: match.nisn,
      fullName: match.fullName,
      grade: match.grade,
      loggedInAt: new Date().toISOString(),
    };
    setStudentSession(session);
    return { ok: true, session };
  };

  const logoutStudentSession = () => {
    setStudentSession(null);
  };

  const fetchStudentSubmission = async (
    assessmentId: string,
    studentId: string,
  ): Promise<AssessmentSubmission | null> => {
    const safeAses = sanitizeId(assessmentId);
    const safeStd = sanitizeId(studentId);
    const docId = `sub-${safeAses}-${safeStd}`.slice(0, 128);
    const localHit = assessmentSubmissions.find(
      (s) => s.id === docId || (s.assessmentId === assessmentId && s.studentId === studentId),
    );
    if (localHit) return localHit;
    const serverCheck = await checkServerStudentSubmission(safeAses, safeStd);
    if (serverCheck?.submission) return serverCheck.submission;
    try {
      const snap = await getDoc(doc(db, 'assessmentSubmissions', docId));
      if (snap.exists()) {
        return { id: snap.id, ...(snap.data() as Omit<AssessmentSubmission, 'id'>) };
      }
      return null;
    } catch {
      return null;
    }
  };

  const submitAssessmentResult = async (
    payload: Omit<AssessmentSubmission, 'id' | 'createdAt'>,
  ): Promise<AssessmentSubmission> => {
    const safeAses = sanitizeId(payload.assessmentId);
    const safeStd = sanitizeId(payload.studentId);
    const docId = `sub-${safeAses}-${safeStd}`.slice(0, 128);
    const normalized: Omit<AssessmentSubmission, 'id' | 'createdAt'> = {
      assessmentId: safeAses,
      assessmentTitle: payload.assessmentTitle.slice(0, 160),
      materialTopic: payload.materialTopic.slice(0, 120),
      studentId: safeStd,
      nisn: payload.nisn.slice(0, 40),
      studentName: payload.studentName.slice(0, 120),
      grade: payload.grade.slice(0, 40),
      answersJson: payload.answersJson.slice(0, 60000),
      earnedPoints: Math.max(0, Math.min(10000, Number(payload.earnedPoints) || 0)),
      maxPoints: Math.max(1, Math.min(10000, Number(payload.maxPoints) || 1)),
      score: Math.max(0, Math.min(100, Number(payload.score) || 0)),
      passed: Boolean(payload.passed),
      correctQuestionCount: Math.max(0, Number(payload.correctQuestionCount) || 0),
      totalQuestions: Math.max(1, Number(payload.totalQuestions) || 1),
      durationSeconds: Math.max(0, Math.min(21600, Number(payload.durationSeconds) || 0)),
      submittedAtIso: payload.submittedAtIso.slice(0, 40),
    };

    const record: AssessmentSubmission = { id: docId, ...normalized };
    // Always persist to server CMS store so custom Admin sees all submissions immediately
    const serverSaved = await submitServerAssessment({ ...normalized, id: docId });
    try {
      await setDoc(doc(db, 'assessmentSubmissions', docId), {
        ...normalized,
        createdAt: serverTimestamp(),
      });
      setAssessmentSubmissions((prev) => [record, ...prev.filter((s) => s.id !== docId)]);
      pushToast('success', 'Jawaban asesmen berhasil dikumpulkan!');
      return record;
    } catch (err) {
      if (serverSaved || usingSeedFallback) {
        setAssessmentSubmissions((prev) => [record, ...prev.filter((s) => s.id !== docId)]);
        pushToast('success', 'Jawaban asesmen berhasil dikumpulkan!');
        return serverSaved || record;
      }
      handleFirestoreError(err, OperationType.CREATE, `assessmentSubmissions/${docId}`);
    }
  };

  // --- Admin CMS: Student Database ---
  const upsertStudent = async (
    item: Partial<StudentRecord> & { nisn: string; fullName: string; grade: string },
  ) => {
    const cleanNisn = item.nisn.trim().replace(/\s+/g, '').slice(0, 40);
    const id = item.id || `std-${sanitizeId(cleanNisn)}`.slice(0, 128);
    const payload = {
      nisn: cleanNisn,
      fullName: item.fullName.trim().slice(0, 120),
      grade: item.grade.trim().slice(0, 40),
      gender: (item.gender === 'P' ? 'P' : 'L') as 'L' | 'P',
      status: (item.status === 'nonaktif' ? 'nonaktif' : 'aktif') as 'aktif' | 'nonaktif',
      updatedAt: serverTimestamp(),
    };
    if (adminToken) {
      try {
        removeDeletedSeedId(id);
        await saveCmsDoc(adminToken, 'students', id, { ...payload, id, updatedAt: undefined });
        await refreshAllData();
        pushToast('success', `Data murid "${payload.fullName}" disimpan.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan data murid.');
      }
      return;
    }
    const ref = doc(db, 'students', id);
    try {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
      }
      await refreshAllData();
      pushToast('success', `Data murid "${payload.fullName}" disimpan.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `students/${id}`);
    }
  };

  const importStudentsBatch = async (
    rows: Array<{ nisn: string; fullName: string; grade: string; gender: 'L' | 'P'; status: 'aktif' | 'nonaktif' }>,
  ): Promise<number> => {
    if ((!user && !adminToken) || !isGuruOrAdmin || rows.length === 0) return 0;
    if (adminToken) {
      const items = rows
        .map((r) => {
          const cleanNisn = r.nisn.trim().replace(/\s+/g, '').slice(0, 40);
          if (!cleanNisn) return null;
          return {
            id: `std-${sanitizeId(cleanNisn)}`.slice(0, 128),
            nisn: cleanNisn,
            fullName: r.fullName.trim().slice(0, 120),
            grade: r.grade.trim().slice(0, 40),
            gender: r.gender === 'P' ? 'P' : 'L',
            status: r.status === 'nonaktif' ? 'nonaktif' : 'aktif',
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
      const count = await bulkSaveCmsStudents(adminToken, items);
      await refreshAllData();
      pushToast('success', `${count} data murid berhasil diimpor ke database.`);
      return count;
    }
    const chunkSize = 40;
    let imported = 0;
    try {
      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((r) => {
          const cleanNisn = r.nisn.trim().replace(/\s+/g, '').slice(0, 40);
          if (!cleanNisn) return;
          const id = `std-${sanitizeId(cleanNisn)}`.slice(0, 128);
          batch.set(doc(db, 'students', id), {
            nisn: cleanNisn,
            fullName: r.fullName.trim().slice(0, 120),
            grade: r.grade.trim().slice(0, 40),
            gender: r.gender === 'P' ? 'P' : 'L',
            status: r.status === 'nonaktif' ? 'nonaktif' : 'aktif',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          imported += 1;
        });
        await batch.commit();
      }
      await refreshAllData();
      pushToast('success', `${imported} data murid berhasil diimpor ke database.`);
      return imported;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'students/batch');
    }
  };

  const deleteStudent = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'students', id);
        addDeletedSeedId(id);
        setStudents((prev) => prev.filter((s) => s.id !== id));
        pushToast('info', 'Data murid dihapus dari database.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus data murid.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'students', id));
      setStudents((prev) => prev.filter((s) => s.id !== id));
      pushToast('info', 'Data murid dihapus dari database.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `students/${id}`);
    }
  };

  // --- Admin CMS: Assessments & Submissions ---
  const upsertAssessment = async (
    item: Partial<AssessmentItem> & { title: string; materialTopic: string },
  ) => {
    if (!user && !adminToken) return;
    const id = item.id || `ases-${sanitizeId(item.title)}-${Date.now().toString().slice(-4)}`.slice(0, 128);
    const safeQuestions = (item.questions || []).slice(0, 100);
    if (safeQuestions.length === 0) {
      pushToast('error', 'Asesmen harus memiliki minimal 1 soal.');
      return;
    }
    const payload = {
      title: item.title.trim().slice(0, 160),
      materialTopic: item.materialTopic.trim().slice(0, 120),
      description: (item.description || '').slice(0, 800),
      instructions: (item.instructions || '').slice(0, 1200),
      targetGrades: item.targetGrades && item.targetGrades.length > 0 ? item.targetGrades.slice(0, 40) : ['Semua Kelas'],
      startAt: (item.startAt || new Date().toISOString().slice(0, 16)).slice(0, 40),
      endAt: (item.endAt || '2027-12-31T23:59').slice(0, 40),
      durationMinutes: Math.max(1, Math.min(240, Number(item.durationMinutes) || 30)),
      requireToken: Boolean(item.requireToken),
      token: (item.token || '').trim().toUpperCase().slice(0, 32),
      passingScore: Math.max(0, Math.min(100, Number(item.passingScore) || 75)),
      shuffleQuestions: Boolean(item.shuffleQuestions),
      showScoreToStudent: item.showScoreToStudent !== false,
      allowReview: item.allowReview !== false,
      questions: safeQuestions,
      status: (item.status === 'draft' ? 'draft' : 'published') as 'published' | 'draft',
      updatedAt: serverTimestamp(),
    };
    if (adminToken) {
      try {
        removeDeletedSeedId(id);
        await saveCmsDoc(adminToken, 'assessments', id, { ...payload, id, authorId: `admin-${adminUsername || 'cms'}`, updatedAt: undefined });
        await refreshAllData();
        pushToast('success', `Asesmen "${payload.title}" berhasil disimpan.`);
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menyimpan asesmen.');
      }
      return;
    }
    const ref = doc(db, 'assessments', id);
    try {
      removeDeletedSeedId(id);
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { ...payload, authorId: user!.uid, createdAt: serverTimestamp() });
      }
      await refreshAllData();
      pushToast('success', `Asesmen "${payload.title}" berhasil disimpan.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `assessments/${id}`);
    }
  };

  const deleteAssessment = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'assessments', id);
        addDeletedSeedId(id);
        setAssessments((prev) => prev.filter((a) => a.id !== id));
        pushToast('info', 'Asesmen dihapus.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus asesmen.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'assessments', id));
      addDeletedSeedId(id);
      setAssessments((prev) => prev.filter((a) => a.id !== id));
      pushToast('info', 'Asesmen dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `assessments/${id}`);
    }
  };

  const deleteAssessmentSubmission = async (id: string) => {
    if (adminToken) {
      try {
        await deleteCmsDoc(adminToken, 'assessmentSubmissions', id);
        setAssessmentSubmissions((prev) => prev.filter((s) => s.id !== id));
        pushToast('info', 'Hasil asesmen dihapus. Murid dapat mengerjakan ulang.');
      } catch (err) {
        pushToast('error', err instanceof Error ? err.message : 'Gagal menghapus hasil asesmen.');
      }
      return;
    }
    try {
      await deleteDoc(doc(db, 'assessmentSubmissions', id));
      setAssessmentSubmissions((prev) => prev.filter((s) => s.id !== id));
      pushToast('info', 'Hasil asesmen dihapus. Murid dapat mengerjakan ulang.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `assessmentSubmissions/${id}`);
    }
  };

  const seedDatabaseWithDemoData = async () => {
    if (!user || !isGuruOrAdmin) return;
    try {
      const batch1 = writeBatch(db);
      if (isAdmin) {
        batch1.set(doc(db, 'siteSettings', 'main'), {
          ...DEFAULT_SITE_SETTINGS,
          updatedAt: serverTimestamp(),
        });
      }
      DEFAULT_CATEGORIES.forEach((cat) => {
        const { id, ...rest } = cat;
        batch1.set(doc(db, 'categories', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      DEFAULT_MATERIALS.forEach((mat) => {
        const { id, ...rest } = mat;
        batch1.set(doc(db, 'materials', id), {
          ...rest,
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch1.commit();

      const batch2 = writeBatch(db);
      DEFAULT_QUIZZES.forEach((q) => {
        const { id, ...rest } = q;
        batch2.set(doc(db, 'quizzes', id), {
          ...rest,
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      DEFAULT_NEWS.forEach((n) => {
        const { id, ...rest } = n;
        batch2.set(doc(db, 'news', id), {
          ...rest,
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      DEFAULT_EXTRACURRICULARS.forEach((e) => {
        const { id, ...rest } = e;
        batch2.set(doc(db, 'extracurriculars', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      DEFAULT_SPORT_SCIENCE.forEach((s) => {
        const { id, ...rest } = s;
        batch2.set(doc(db, 'sportScience', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      DEFAULT_TRAINING_PLANS.forEach((t) => {
        const { id, ...rest } = t;
        batch2.set(doc(db, 'trainingPlans', id), {
          ...rest,
          ownerId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      DEFAULT_NOTIFICATIONS.forEach((n) => {
        const { id, ...rest } = n;
        batch2.set(doc(db, 'notifications', id), {
          ...rest,
          createdAt: serverTimestamp(),
        });
      });
      DEFAULT_STUDENTS.forEach((st) => {
        const { id, ...rest } = st;
        batch2.set(doc(db, 'students', id), {
          ...rest,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      DEFAULT_ASSESSMENTS.forEach((as) => {
        const { id, ...rest } = as;
        batch2.set(doc(db, 'assessments', id), {
          ...rest,
          authorId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch2.commit();

      clearDeletedSeedIds();
      await refreshAllData();
      pushToast('success', 'Seluruh konten awal PJOK berhasil dimuat ke Firestore!');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seed');
    }
  };

  const exportBackupJson = () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      siteSettings,
      categories,
      materials,
      quizzes,
      news,
      extracurriculars,
      sportScience,
      trainingPlans,
      notifications,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pjok-digital-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Backup JSON berhasil diunduh.');
  };

  return (
    <AppContext.Provider
      value={{
        activeNav,
        setActiveNav,
        selectedMaterialId,
        setSelectedMaterialId,
        selectedMaterialCategory,
        setSelectedMaterialCategory,
        selectedNewsId,
        setSelectedNewsId,
        selectedQuizId,
        setSelectedQuizId,
        authReady,
        user,
        profile,
        isAdmin,
        isCustomAdmin,
        isGuruOrAdmin,
        adminUsername,
        adminAuthStatus,
        refreshAdminAuthStatus,
        setupAdminAccount,
        loginAsAdmin,
        changeAdminCredentials,
        logoutAdmin,
        loginWithGoogle,
        logout,
        updateOwnGrade,
        siteSettings,
        categories,
        materials,
        quizzes,
        news,
        extracurriculars,
        sportScience,
        trainingPlans,
        notifications,
        leaderboard,
        myAttempts,
        registrations,
        fitnessAssessments,
        allProfiles,
        students,
        assessments,
        assessmentSubmissions,
        studentSession,
        availableStudentGrades,
        usingSeedFallback,
        isLoadingData,
        refreshAllData,
        verifyStudentLogin,
        logoutStudentSession,
        fetchStudentSubmission,
        submitAssessmentResult,
        toggleBookmark,
        toggleCompleteMaterial,
        recordQuizAttempt,
        submitRegistration,
        saveTrainingPlan,
        deleteTrainingPlan,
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
        addFitnessAssessment,
        deleteFitnessAssessment,
        addNotification,
        deleteNotification,
        updateUserRole,
        upsertStudent,
        importStudentsBatch,
        deleteStudent,
        upsertAssessment,
        deleteAssessment,
        deleteAssessmentSubmission,
        seedDatabaseWithDemoData,
        exportBackupJson,
        toasts,
        pushToast,
        removeToast,
        searchOpen,
        setSearchOpen,
        aiDrawer,
        openAiDrawer,
        closeAiDrawer,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
