export type UserRole = 'student' | 'teacher';

export type ThemeMode = 'light' | 'dark';

export type AppView =
  | 'login'
  | 'home'
  | 'units'
  | 'lesson'
  | 'all_exams'
  | 'quiz_mode'
  | 'quiz'
  | 'quiz_result'
  | 'dashboard'
  | 'teacher';

export type QuizMode = 'practice' | 'exam';

export type QuestionType = 'mcq' | 'fill';

export type QuestionDifficulty = 'أساسي' | 'متوسط' | 'متقدم' | 'غير محدد';

export interface StructuredTable {
  headers?: string[];
  rows?: (string | number)[][];
  [key: string]: unknown;
}

export interface LegacyMediaRef {
  key: string;
  assetPath?: string;
  mimeType?: string;
  width?: number;
  height?: number;
  alt?: string;
}

export interface GradeInfo {
  id: string;
  name: string;
  shortName: string;
  termLabel: string;
}

export interface FormulaItem {
  id: string;
  name: string;
  formula: string;
  note?: string;
  example?: string;
}

export interface TryCheck {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonBlock {
  type: 'intro' | 'concept' | 'example' | 'tip' | 'reflection_lab' | 'try';
  title?: string;
  body?: string;
  math?: string;
  steps?: string[];
  tryCheck?: TryCheck;
}

export interface LessonAttachment {
  id: string;
  unitId: string;
  title: string;
  fileType: 'PDF' | 'صورة';
  sizeLabel: string;
  updatedAt: string;
}

export interface Lesson {
  id: string;
  unitId: string;
  title: string;
  durationMin: number;
  goals: string[];
  blocks: LessonBlock[];
  hasInteractiveLab?: boolean;
}

export interface Unit {
  id: string;
  gradeId: string;
  groupTitle: string;
  groupId?: string;
  bookLabel?: string;
  pages?: string;
  goals?: string[];
  title: string;
  description: string;
  accentColor: string;
  laws: FormulaItem[];
  lessons: Lesson[];
  skills: string[];
  skillIds?: string[];
  order?: number;
}

export interface Question {
  id: string;
  unitId: string;
  gradeId: string;
  lessonId?: string;
  skill: string;
  skillId?: string;
  type: QuestionType;
  text: string;
  math?: string;
  options?: string[];
  correctIndex?: number;
  answerText?: string;
  acceptedAnswers?: string[];
  solution: string;
  difficulty: QuestionDifficulty;
  status: 'approved' | 'pending';
  src?: string;
  reviewNotes?: string[];
  imgKeys?: string[];
  imgRef?: unknown;
  tbl?: StructuredTable | unknown;
  converted?: boolean;
  order?: number;
  sourceGradeId?: string;
  sourceGroupId?: string;
}

export interface QuizSession {
  id: string;
  title: string;
  unitId?: string;
  mode: QuizMode;
  recommendedMode: QuizMode;
  questions: Question[];
  currentIndex: number;
  answers: Record<string, string | number>;
  flagged: Record<string, boolean>;
  seen: Record<string, boolean>;
  startedAt: number;
  durationMinutes: number;
  screen: 'question' | 'review';
  isRetryMistakes?: boolean;
}

export interface AttemptRecord {
  id: string;
  title: string;
  unitId?: string;
  date: string;
  mode: QuizMode;
  score: number;
  total: number;
  pct: number;
  durationSec: number;
  wrongQuestionIds: string[];
  studentCode?: string;
}

export interface DemoStudentRow {
  id: string;
  code: string;
  name: string;
  gradeId: string;
  attemptsCount: number;
  avgPct: number;
  lastActive: string;
  status: 'متقدم' | 'مستقر' | 'يحتاج متابعة';
}

export interface DeviceRequest {
  id: string;
  studentName: string;
  studentCode: string;
  gradeName: string;
  requestedAt: string;
  note: string;
}

export interface EssayItem {
  id: string;
  unitId: string;
  gradeId?: string;
  unitTitle: string;
  gradeName: string;
  prompt: string;
  math?: string;
  suggestedAnswer: string;
  skill?: string;
  skillId?: string;
  src?: string;
  kind?: string;
  status?: 'approved' | 'pending';
  reviewNotes?: string[];
  imgKeys?: string[];
  imgRef?: unknown;
  tbl?: StructuredTable | unknown;
  order?: number;
  sourceGroupId?: string;
}

export interface PlatformSettings {
  sequentialLock: boolean;
  quizMinutes: number;
  passScore: number;
  weakThreshold: number;
  shuffleQuestions: boolean;
}

export interface PrototypeState {
  role: UserRole | null;
  studentName: string;
  studentCode: string;
  selectedGradeId: string;
  activeUnitId: string | null;
  activeLessonId: string | null;
  activeStation: number;
  lessonProgress: Record<string, { station: number; completed: boolean }>;
  exploredLab: boolean;
  attempts: AttemptRecord[];
  skillHistory: Record<string, boolean[]>;
  points: number;
  settings: PlatformSettings;
  pendingQuestionIds: string[];
  deletedQuestionIds: string[];
  editedQuestions: Record<string, Partial<Question>>;
  customQuestions: Question[];
  essayItems: EssayItem[];
  students: DemoStudentRow[];
  deviceRequests: DeviceRequest[];
  attachments: LessonAttachment[];
  theme: ThemeMode;
}
