export type UserRole = 'siswa' | 'guru' | 'super_admin';

export type NavSection =
  | 'dashboard'
  | 'materi'
  | 'kuis'
  | 'asesmen'
  | 'news'
  | 'ekskul'
  | 'science'
  | 'admin';

export interface SiteSettings {
  siteName: string;
  tagline: string;
  logoText: string;
  primaryColor: string;
  accentColor: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroImageUrl: string;
  scienceHeroImageUrl?: string;
  heroCtaPrimary: string;
  heroCtaSecondary: string;
  footerDescription: string;
  schoolName: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  socialInstagram: string;
  socialYoutube: string;
  socialTiktok: string;
  showLeaderboard: boolean;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  grade?: string;
  points: number;
  quizCount: number;
  bestScore: number;
  avgScore: number;
  badges: string[];
  completedMaterialIds: string[];
  bookmarkedMaterialIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  grade?: string;
  points: number;
  quizCount: number;
  badgeCount: number;
  updatedAt?: unknown;
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  iconKey: string;
  colorHex: string;
  type: 'quick_access' | 'material' | 'news' | 'extracurricular';
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MaterialItem {
  id: string;
  title: string;
  category: string;
  sportTag: string;
  grade: 'Kelas VII' | 'Kelas VIII' | 'Kelas IX' | 'Semua Kelas';
  semester: 'Ganjil' | 'Genap' | 'Keduanya';
  curriculum: string;
  difficulty: 'Pemula' | 'Menengah' | 'Lanjutan';
  durationMinutes: number;
  thumbnailUrl?: string;
  videoUrl?: string;
  summary: string;
  learningObjectives: string[];
  competencies: string[];
  coreContent: string;
  basicConcepts: string;
  techniqueExplanation: string;
  executionSteps: string[];
  commonMistakes: string[];
  gameRules: string;
  safetyTips: string;
  benefits: string;
  reflection: string;
  references: string[];
  galleryUrls?: string[];
  allowDownload: boolean;
  status: 'published' | 'draft';
  sortOrder: number;
  authorId: string;
  authorName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type QuestionType =
  | 'multiple_choice'
  | 'true_false'
  | 'short_answer'
  | 'case_based'
  | 'image_id'
  | 'matching';

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  difficulty: 'Mudah' | 'Sedang' | 'Menantang';
  imageUrl?: string;
  visualCue?: string;
}

export interface QuizItem {
  id: string;
  title: string;
  description: string;
  category: string;
  grade: 'Kelas VII' | 'Kelas VIII' | 'Kelas IX' | 'Semua Kelas';
  difficulty: 'Mudah' | 'Sedang' | 'Menantang';
  timeLimitMinutes: number;
  enableTimer: boolean;
  instructions: string;
  recommendedMaterialId?: string;
  questions: QuizQuestion[];
  status: 'published' | 'draft';
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface QuizAttemptItem {
  id: string;
  userId: string;
  userName?: string;
  quizId: string;
  quizTitle: string;
  category: string;
  score: number;
  correctCount: number;
  totalQuestions: number;
  durationSeconds: number;
  createdAt?: unknown;
}

export interface NewsArticle {
  id: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  thumbnailUrl?: string;
  authorName: string;
  authorId: string;
  readMinutes: number;
  isHero: boolean;
  isInspiration: boolean;
  referenceSource?: string;
  status: 'published' | 'draft';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExtracurricularItem {
  id: string;
  name: string;
  category: string;
  description: string;
  objective: string;
  advisorName: string;
  coachName: string;
  schedule: string;
  location: string;
  requirements: string;
  trainingProgram: string;
  achievements: string[];
  thumbnailUrl?: string;
  galleryUrls?: string[];
  isOpen: boolean;
  status: 'published' | 'draft';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExtracurricularRegistration {
  id: string;
  userId: string;
  studentName: string;
  grade: string;
  nis?: string;
  extracurricularId: string;
  extracurricularName: string;
  parentContact?: string;
  parentConsent: boolean;
  status: 'pending' | 'verifying' | 'accepted' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SportScienceModule {
  id: string;
  title: string;
  category: string;
  summary: string;
  content: string;
  keyFormula?: string;
  exampleActivity: string;
  safetyNote: string;
  iconKey: string;
  colorHex: string;
  thumbnailUrl?: string;
  sortOrder: number;
  status: 'published' | 'draft';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FitnessAssessment {
  id: string;
  recordedBy: string;
  studentName: string;
  grade: string;
  testType: string;
  metricValue: number;
  metricUnit: string;
  ageContext?: string;
  notes?: string;
  testDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TrainingPlan {
  id: string;
  ownerId: string;
  title: string;
  sportType: string;
  goal: string;
  physicalComponent: string;
  durationMinutes: number;
  frequencyPerWeek: number;
  intensity: string;
  method: string;
  warmup: string;
  mainActivity: string;
  cooldown: string;
  safetyNotes: string;
  isTemplate: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  linkView?: NavSection;
  isGlobal: boolean;
  targetUserId?: string;
  createdAt?: unknown;
}

export interface BadgeDefinition {
  id: string;
  label: string;
  description: string;
  colorHex: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'gemini' | 'simulation';
  timestamp: string;
}

/* ============================================================
 * MODUL ASESMEN & DATABASE MURID
 * ============================================================ */
export interface StudentRecord {
  id: string;
  nisn: string;
  fullName: string;
  grade: string;
  gender: 'L' | 'P';
  status: 'aktif' | 'nonaktif';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentSession {
  studentId: string;
  nisn: string;
  fullName: string;
  grade: string;
  loggedInAt: string;
}

export type AssessmentQuestionType =
  | 'pg'
  | 'pg_kompleks'
  | 'menjodohkan'
  | 'benar_salah';

export interface MatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface AssessmentQuestion {
  id: string;
  type: AssessmentQuestionType;
  prompt: string;
  points: number;
  // For 'pg' & 'pg_kompleks'
  options?: string[];
  // For 'pg': single exact option string
  correctOption?: string;
  // For 'pg_kompleks': array of correct option strings
  correctOptions?: string[];
  // For 'benar_salah': true = Benar, false = Salah
  correctBoolean?: boolean;
  // For 'menjodohkan': array of correct { id, left, right } pairs
  pairs?: MatchingPair[];
  explanation?: string;
}

export interface AssessmentItem {
  id: string;
  title: string;
  materialTopic: string;
  description: string;
  instructions: string;
  targetGrades: string[];
  startAt: string; // ISO or datetime-local string e.g. '2026-12-29T07:00'
  endAt: string;   // ISO or datetime-local string e.g. '2026-12-31T23:59'
  durationMinutes: number;
  requireToken: boolean;
  token: string;
  passingScore: number;
  shuffleQuestions: boolean;
  showScoreToStudent: boolean;
  allowReview: boolean;
  questions: AssessmentQuestion[];
  status: 'published' | 'draft';
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AssessmentAnswerValue =
  | string                    // pg
  | string[]                  // pg_kompleks
  | boolean                   // benar_salah
  | Record<string, string>;   // menjodohkan: { [pairId]: selectedRightText }

export interface AssessmentSubmission {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  materialTopic: string;
  studentId: string;
  nisn: string;
  studentName: string;
  grade: string;
  answersJson: string;
  earnedPoints: number;
  maxPoints: number;
  score: number;
  passed: boolean;
  correctQuestionCount: number;
  totalQuestions: number;
  durationSeconds: number;
  submittedAtIso: string;
  createdAt?: unknown;
}
