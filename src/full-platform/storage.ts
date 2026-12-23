import type {
  AttemptRecord,
  EssayOverride,
  FullEssay,
  FullGradeBundle,
  FullQuestion,
  PlatformSettings,
  PrototypeState,
  QuestionOverride,
  UserSession,
} from './types';

export const STORAGE_KEY = 'malanhaya_full_proto_v1';

export const DEFAULT_SETTINGS: PlatformSettings = {
  examMinutes: 20,
  passThreshold: 60,
  weakSkillThreshold: 65,
  sequentialLock: false,
  includePendingInStudent: false,
  darkMode: false,
};

export function createInitialState(): PrototypeState {
  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)').matches;

  return {
    version: 1,
    session: null,
    settings: {
      ...DEFAULT_SETTINGS,
      darkMode: Boolean(prefersDark),
    },
    studentProgress: {
      selectedGradeId: 'g7t2',
      completedLessons: {},
      lastVisited: null,
      points: 0,
      attempts: [],
      skillStats: {},
    },
    teacherOverlay: {
      questionOverrides: {},
      customQuestions: [],
      deletedQuestionIds: {},
      essayOverrides: {},
      customEssays: [],
      deletedEssayIds: {},
    },
  };
}

export function loadState(): PrototypeState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<PrototypeState>;
    const base = createInitialState();
    return {
      version: 1,
      session: parsed.session ?? null,
      settings: {
        ...base.settings,
        ...(parsed.settings ?? {}),
      },
      studentProgress: {
        ...base.studentProgress,
        ...(parsed.studentProgress ?? {}),
        completedLessons: parsed.studentProgress?.completedLessons ?? {},
        attempts: Array.isArray(parsed.studentProgress?.attempts)
          ? parsed.studentProgress.attempts
          : [],
        skillStats: parsed.studentProgress?.skillStats ?? {},
      },
      teacherOverlay: {
        questionOverrides: parsed.teacherOverlay?.questionOverrides ?? {},
        customQuestions: Array.isArray(parsed.teacherOverlay?.customQuestions)
          ? parsed.teacherOverlay.customQuestions
          : [],
        deletedQuestionIds: parsed.teacherOverlay?.deletedQuestionIds ?? {},
        essayOverrides: parsed.teacherOverlay?.essayOverrides ?? {},
        customEssays: Array.isArray(parsed.teacherOverlay?.customEssays)
          ? parsed.teacherOverlay.customEssays
          : [],
        deletedEssayIds: parsed.teacherOverlay?.deletedEssayIds ?? {},
      },
    };
  } catch {
    return createInitialState();
  }
}

export function saveState(state: PrototypeState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetState(): PrototypeState {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return createInitialState();
}

/**
 * Single unified login resolver — auto-detects role strictly from entered code.
 * No separate Student/Teacher entry buttons are shown in the login screen.
 */
export function resolveLoginCode(rawCode: string, optionalName?: string): UserSession | null {
  const cleaned = rawCode.trim();
  if (!cleaned) return null;
  const upper = cleaned.toUpperCase();

  const isTeacher =
    upper === 'TCH-2026' ||
    upper === 'TEACHER' ||
    upper === 'ADMIN' ||
    upper === 'معلم' ||
    upper.startsWith('TCH-') ||
    upper.startsWith('ADM-');

  const safeName = optionalName?.trim();

  if (isTeacher) {
    return {
      role: 'teacher',
      code: upper,
      name: safeName || 'الأستاذ / مشرف المحتوى',
      selectedGradeId: 'g7t2',
      loginAt: new Date().toISOString(),
    };
  }

  return {
    role: 'student',
    code: upper,
    name:
      safeName ||
      (upper === 'DEMO-101' || upper === '101'
        ? 'طالب تجريبي (DEMO-101)'
        : `طالب ${upper}`),
    selectedGradeId: 'g7t2',
    loginAt: new Date().toISOString(),
  };
}

/**
 * Merges base read-only exported questions with isolated teacher overlay edits/additions/deletions.
 */
export function getEffectiveQuestions(
  bundle: FullGradeBundle,
  overlay: PrototypeState['teacherOverlay']
): FullQuestion[] {
  const result: FullQuestion[] = [];
  for (const q of bundle.questions) {
    if (overlay.deletedQuestionIds[q.id]) continue;
    const patch: QuestionOverride | undefined = overlay.questionOverrides[q.id];
    result.push(patch ? { ...q, ...patch } : q);
  }
  for (const cq of overlay.customQuestions) {
    if (cq.gradeId !== bundle.grade.id) continue;
    if (overlay.deletedQuestionIds[cq.id]) continue;
    const patch = overlay.questionOverrides[cq.id];
    result.push(patch ? { ...cq, ...patch } : cq);
  }
  return result;
}

export function getEffectiveEssays(
  bundle: FullGradeBundle,
  overlay: PrototypeState['teacherOverlay']
): FullEssay[] {
  const result: FullEssay[] = [];
  for (const e of bundle.essays) {
    if (overlay.deletedEssayIds[e.id]) continue;
    const patch: EssayOverride | undefined = overlay.essayOverrides[e.id];
    result.push(patch ? { ...e, ...patch } : e);
  }
  for (const ce of overlay.customEssays) {
    if (ce.gradeId !== bundle.grade.id) continue;
    if (overlay.deletedEssayIds[ce.id]) continue;
    const patch = overlay.essayOverrides[ce.id];
    result.push(patch ? { ...ce, ...patch } : ce);
  }
  return result;
}

export function applyAttemptToState(
  prev: PrototypeState,
  attempt: AttemptRecord,
  questionsById: Map<string, FullQuestion>,
  unitTitleById: Map<string, string>
): PrototypeState {
  const nextSkillStats = { ...prev.studentProgress.skillStats };

  for (const qId of attempt.questionIds) {
    const q = questionsById.get(qId);
    if (!q) continue;
    const chosen = attempt.answers[qId];
    if (typeof chosen !== 'number') continue;
    const isCorrect = chosen === q.correctIndex;
    const skillName = q.skill?.trim() || 'مهارة عامة';
    const key = `${q.gradeId}::${q.unitId}::${skillName}`;
    const existing = nextSkillStats[key];
    nextSkillStats[key] = {
      skillKey: key,
      skillName,
      gradeId: q.gradeId,
      unitId: q.unitId,
      unitTitle: unitTitleById.get(q.unitId) || attempt.unitTitle,
      correct: (existing?.correct ?? 0) + (isCorrect ? 1 : 0),
      total: (existing?.total ?? 0) + 1,
      lastAttemptAt: attempt.completedAt,
    };
  }

  const earnedPoints = attempt.score * 10 + (attempt.passed ? 25 : 0);

  return {
    ...prev,
    studentProgress: {
      ...prev.studentProgress,
      points: prev.studentProgress.points + earnedPoints,
      attempts: [attempt, ...prev.studentProgress.attempts].slice(0, 80),
      skillStats: nextSkillStats,
    },
  };
}
