export type ContentStatus = 'approved' | 'pending';

export interface GradeCounts {
  groups: number;
  units: number;
  lessons: number;
  laws: number;
  examples: number;
  models: number;
  skills: number;
  questions: number;
  questionsApproved: number;
  questionsPending: number;
  questionsWithTbl: number;
  questionsWithImg: number;
  essays: number;
  essaysApproved: number;
  essaysPending: number;
  essaysWithTbl: number;
  essaysWithImg: number;
  fileBytes: number;
}

export interface CatalogGroup {
  id: string;
  title: string;
  unitIds: string[];
}

export interface CatalogUnitSummary {
  id: string;
  groupId: string;
  title: string;
  lessonsCount: number;
  lawsCount: number;
  examplesCount: number;
  questionsCount: number;
  essaysCount: number;
}

export interface CatalogGrade {
  id: string;
  name: string;
  shortName: string;
  hasNestedLessons: boolean;
  counts: GradeCounts;
  groups: CatalogGroup[];
  units: CatalogUnitSummary[];
}

export interface PlatformCatalog {
  generatedAt: string;
  sourcePlatform: string;
  totals: GradeCounts & {
    grades: number;
    mediaAssets: number;
    svgAssets: number;
    jpegAssets: number;
    totalAssetBytes: number;
  };
  grades: CatalogGrade[];
}

export interface MediaAssetEntry {
  key: string;
  assetPath: string;
  filename: string;
  mimeType: string;
  bytes: number;
  sha256: string;
  usedByQuestions: string[];
  usedByEssays: string[];
  usedByUnits: string[];
}

export interface ExportReport {
  generatedAt: string;
  totals: PlatformCatalog['totals'];
  gradeReports: Array<{
    id: string;
    name: string;
    counts: GradeCounts;
  }>;
  integrity: {
    failedQuestionsCount: number;
    failedQuestions: string[];
    failedEssaysCount: number;
    failedEssays: string[];
    missingMediaKeys: string[];
    undecodableMediaKeys: string[];
    unreferencedSourceImgsCount: number;
    unreferencedSourceImgs: string[];
    calcKeys: string[];
    katexTotal: number;
    katexPassed: number;
    katexFailedCount: number;
    katexFailuresSample: Array<{
      ctx: string;
      raw: string;
      error: string;
    }>;
  };
  incompleteItems: Array<{
    gradeId: string;
    unitId?: string;
    type: string;
    id?: string;
    note?: string;
  }>;
}

export interface FullLaw {
  id: string;
  name: string;
  formula?: string;
  note?: string;
  example?: string;
  src?: string;
}

export interface FullExample {
  id: string;
  title?: string;
  prompt: string;
  answer: string;
  src?: string;
}

export interface FullModel {
  id: string;
  name: string;
  questionIds: string[];
}

export interface FullSkill {
  id: string;
  unitId: string;
  gradeId: string;
  name: string;
  order: number;
}

export interface BoxPlotSeries {
  n?: string;
  min: number;
  q1: number;
  med: number;
  q3: number;
  max: number;
}

export interface StructuredTableData {
  head?: string[];
  rows?: Array<Array<string | number>>;
  rowh?: boolean;
  stem?: boolean;
  sl?: number | boolean;
  key?: string;
  scat?: {
    pts: Array<[number, number]>;
    title?: string;
    xl?: string;
    yl?: string;
  };
  box?: {
    list: BoxPlotSeries[];
    step?: number;
    lab?: boolean;
    title?: string;
  };
}

export type LessonBlock =
  | { t: 'h'; x: string }
  | { t: 'p'; x: string }
  | { t: 'def'; x: string }
  | { t: 'note'; x: string }
  | { t: 'end'; x: string }
  | { t: 'video'; x: string }
  | { t: 'calc'; k: string; title?: string }
  | { t: 'fig'; k: string; title?: string }
  | { t: 'law'; i: number }
  | {
      t: 'ex';
      title?: string;
      q: string;
      steps?: Array<{ x?: string; m?: string }>;
      ans?: string;
      img?: string;
    }
  | {
      t: 'try';
      q: string;
      opts: string[];
      ans: number;
      sol?: string;
    }
  | {
      t: 'scat';
      title?: string;
      pts: Array<[number, number]>;
      xl?: string;
      yl?: string;
    }
  | {
      t: 'box';
      title?: string;
      list: BoxPlotSeries[];
      step?: number;
      lab?: boolean;
    }
  | {
      t: 'stem';
      title?: string;
      tbl: StructuredTableData;
    };

export interface FullLesson {
  id: string;
  unitId: string;
  title: string;
  blocks: LessonBlock[];
  order: number;
}

export interface FullUnit {
  id: string;
  gradeId: string;
  groupId: string;
  groupTitle: string;
  bookLabel?: string;
  pages?: string;
  title: string;
  goals?: string[];
  laws: FullLaw[];
  examples: FullExample[];
  lessons: FullLesson[];
  models: FullModel[];
  skills: string[];
  skillIds: string[];
  order: number;
}

export interface FullQuestion {
  id: string;
  unitId: string;
  gradeId: string;
  skill?: string;
  skillId?: string;
  type: string;
  text: string;
  options: string[];
  correctIndex: number;
  solution?: string;
  difficulty?: string;
  status: ContentStatus;
  reviewNotes?: string[];
  src?: string;
  imgKeys?: string[];
  tbl?: StructuredTableData;
  order: number;
  isCustom?: boolean;
}

export interface FullEssay {
  id: string;
  unitId: string;
  gradeId: string;
  unitTitle?: string;
  gradeName?: string;
  skill?: string;
  skillId?: string;
  kind?: string;
  src?: string;
  prompt: string;
  suggestedAnswer: string;
  status: ContentStatus;
  reviewNotes?: string[];
  imgKeys?: string[];
  tbl?: StructuredTableData;
  order: number;
  isCustom?: boolean;
}

export interface FullGradeBundle {
  grade: {
    id: string;
    name: string;
    shortName?: string;
    hasNestedLessons?: boolean;
  };
  units: FullUnit[];
  skills: FullSkill[];
  questions: FullQuestion[];
  essays: FullEssay[];
}

export type UserRole = 'student' | 'teacher';

export interface UserSession {
  role: UserRole;
  code: string;
  name: string;
  selectedGradeId: string;
  loginAt: string;
}

export interface AttemptRecord {
  id: string;
  studentCode: string;
  studentName: string;
  gradeId: string;
  gradeName: string;
  unitId: string;
  unitTitle: string;
  mode: 'practice' | 'exam' | 'weak_skills' | 'model';
  title: string;
  score: number;
  total: number;
  percent: number;
  passed: boolean;
  durationSec: number;
  completedAt: string;
  answers: Record<string, number>;
  questionIds: string[];
}

export interface SkillStat {
  skillKey: string;
  skillName: string;
  gradeId: string;
  unitId: string;
  unitTitle: string;
  correct: number;
  total: number;
  lastAttemptAt: string;
}

export interface PlatformSettings {
  examMinutes: number;
  passThreshold: number;
  weakSkillThreshold: number;
  sequentialLock: boolean;
  includePendingInStudent: boolean;
  darkMode: boolean;
}

export interface QuestionOverride {
  text?: string;
  options?: string[];
  correctIndex?: number;
  solution?: string;
  status?: ContentStatus;
  skill?: string;
  difficulty?: string;
  reviewNotes?: string[];
  updatedAt: string;
}

export interface EssayOverride {
  prompt?: string;
  suggestedAnswer?: string;
  status?: ContentStatus;
  skill?: string;
  kind?: string;
  reviewNotes?: string[];
  updatedAt: string;
}

export interface PrototypeState {
  version: 1;
  session: UserSession | null;
  settings: PlatformSettings;
  studentProgress: {
    selectedGradeId: string;
    completedLessons: Record<string, string>; // lessonId -> ISO date
    lastVisited: {
      gradeId: string;
      unitId: string;
      lessonId?: string;
      title: string;
      visitedAt: string;
    } | null;
    points: number;
    attempts: AttemptRecord[];
    skillStats: Record<string, SkillStat>;
  };
  teacherOverlay: {
    questionOverrides: Record<string, QuestionOverride>;
    customQuestions: FullQuestion[];
    deletedQuestionIds: Record<string, boolean>;
    essayOverrides: Record<string, EssayOverride>;
    customEssays: FullEssay[];
    deletedEssayIds: Record<string, boolean>;
  };
}
