import React, { useEffect, useMemo, useState } from 'react';
import { LogOut, Moon, PenTool, Sun } from 'lucide-react';
import { loadCatalog, loadExportReport, loadGradeBundle, loadMediaMap } from './dataLoader';
import {
  applyAttemptToState,
  getEffectiveEssays,
  getEffectiveQuestions,
  loadState,
  resetState,
  resolveLoginCode,
  saveState,
} from './storage';
import type {
  AttemptRecord,
  EssayOverride,
  ExportReport,
  FullEssay,
  FullGradeBundle,
  FullLesson,
  FullQuestion,
  MediaAssetEntry,
  PlatformCatalog,
  PlatformSettings,
  PrototypeState,
  QuestionOverride,
} from './types';
import { LoginScreen } from './components/LoginScreen';
import { StudentHome } from './components/StudentHome';
import { LessonReader } from './components/LessonReader';
import { QuizRunner } from './components/QuizRunner';
import { TeacherPanel } from './components/TeacherPanel';
import { ScratchpadDrawer } from './components/ScratchpadDrawer';

interface ActiveQuiz {
  title: string;
  mode: 'practice' | 'exam' | 'weak_skills' | 'model';
  gradeId: string;
  gradeName: string;
  unitId: string;
  unitTitle: string;
  questions: FullQuestion[];
}

export const FullPlatformApp: React.FC = () => {
  const [state, setState] = useState<PrototypeState>(() => loadState());
  const [catalog, setCatalog] = useState<PlatformCatalog | null>(null);
  const [report, setReport] = useState<ExportReport | null>(null);
  const [mediaMap, setMediaMap] = useState<Map<string, MediaAssetEntry>>(new Map());
  const [gradeBundle, setGradeBundle] = useState<FullGradeBundle | null>(null);
  const [loadingBoot, setLoadingBoot] = useState(true);
  const [loadingGrade, setLoadingGrade] = useState(false);
  const [bootError, setBootError] = useState('');

  const [activeUnitId, setActiveUnitId] = useState<string | null>(null);
  const [initialLessonId, setInitialLessonId] = useState<string | undefined>(undefined);
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuiz | null>(null);
  const [scratchpad, setScratchpad] = useState<{ open: boolean; boardKey: string; title: string }>({
    open: false,
    boardKey: 'general',
    title: '',
  });

  const selectedGradeId = state.studentProgress.selectedGradeId || 'g7t2';

  // Persist isolated state
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Apply dark mode class cleanly on document root
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [state.settings.darkMode]);

  // Load catalog, report, and media manifest
  useEffect(() => {
    let active = true;
    Promise.all([loadCatalog(), loadExportReport(), loadMediaMap()])
      .then(([cat, rep, mMap]) => {
        if (!active) return;
        setCatalog(cat);
        setReport(rep);
        setMediaMap(mMap);
        setLoadingBoot(false);
      })
      .catch((err) => {
        if (!active) return;
        setBootError(err instanceof Error ? err.message : 'تعذر تحميل بيانات المنصة.');
        setLoadingBoot(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Lazy load active grade JSON whenever selectedGradeId changes
  useEffect(() => {
    if (!catalog) return;
    let active = true;
    setLoadingGrade(true);
    loadGradeBundle(selectedGradeId)
      .then((bundle) => {
        if (!active) return;
        setGradeBundle(bundle);
        setLoadingGrade(false);
      })
      .catch(() => {
        if (!active) return;
        setLoadingGrade(false);
      });
    return () => {
      active = false;
    };
  }, [catalog, selectedGradeId]);

  const effectiveQuestions = useMemo(
    () => (gradeBundle ? getEffectiveQuestions(gradeBundle, state.teacherOverlay) : []),
    [gradeBundle, state.teacherOverlay]
  );

  const effectiveEssays = useMemo(
    () => (gradeBundle ? getEffectiveEssays(gradeBundle, state.teacherOverlay) : []),
    [gradeBundle, state.teacherOverlay]
  );

  const activeUnit = useMemo(
    () =>
      activeUnitId && gradeBundle
        ? gradeBundle.units.find((u) => u.id === activeUnitId) ?? null
        : null,
    [activeUnitId, gradeBundle]
  );

  const questionsById = useMemo(() => {
    const map = new Map<string, FullQuestion>();
    for (const q of effectiveQuestions) map.set(q.id, q);
    return map;
  }, [effectiveQuestions]);

  const unitTitleById = useMemo(() => {
    const map = new Map<string, string>();
    if (gradeBundle) {
      for (const u of gradeBundle.units) map.set(u.id, u.title);
    }
    return map;
  }, [gradeBundle]);

  const handleLogin = (code: string, optionalName?: string) => {
    const session = resolveLoginCode(code, optionalName);
    if (!session) return;
    setState((prev) => ({
      ...prev,
      session,
    }));
    setActiveUnitId(null);
    setActiveQuiz(null);
  };

  const handleLogout = () => {
    setState((prev) => ({
      ...prev,
      session: null,
    }));
    setActiveUnitId(null);
    setActiveQuiz(null);
  };

  const handleSelectGrade = (gradeId: string) => {
    setActiveUnitId(null);
    setInitialLessonId(undefined);
    setActiveQuiz(null);
    setState((prev) => ({
      ...prev,
      studentProgress: {
        ...prev.studentProgress,
        selectedGradeId: gradeId,
      },
    }));
  };

  const handleOpenUnit = (unitId: string, lessonId?: string) => {
    setActiveUnitId(unitId);
    setInitialLessonId(lessonId);
    setActiveQuiz(null);
    const unit = gradeBundle?.units.find((u) => u.id === unitId);
    const lesson = lessonId ? unit?.lessons.find((l) => l.id === lessonId) : unit?.lessons[0];
    if (unit) {
      setState((prev) => ({
        ...prev,
        studentProgress: {
          ...prev.studentProgress,
          lastVisited: {
            gradeId: selectedGradeId,
            unitId,
            lessonId: lesson?.id,
            title: lesson ? `${unit.title} — ${lesson.title}` : unit.title,
            visitedAt: new Date().toISOString(),
          },
        },
      }));
    }
  };

  const handleVisitLesson = (lesson: FullLesson) => {
    const unit = gradeBundle?.units.find((u) => u.id === lesson.unitId);
    setState((prev) => ({
      ...prev,
      studentProgress: {
        ...prev.studentProgress,
        lastVisited: {
          gradeId: selectedGradeId,
          unitId: lesson.unitId,
          lessonId: lesson.id,
          title: unit ? `${unit.title} — ${lesson.title}` : lesson.title,
          visitedAt: new Date().toISOString(),
        },
      },
    }));
  };

  const handleMarkLessonComplete = (lessonId: string) => {
    setState((prev) => {
      if (prev.studentProgress.completedLessons[lessonId]) return prev;
      return {
        ...prev,
        studentProgress: {
          ...prev.studentProgress,
          points: prev.studentProgress.points + 15,
          completedLessons: {
            ...prev.studentProgress.completedLessons,
            [lessonId]: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleStartUnitQuiz = (unitId: string, mode: 'practice' | 'exam') => {
    if (!gradeBundle) return;
    const unit = gradeBundle.units.find((u) => u.id === unitId);
    if (!unit) return;
    const allUnitQs = effectiveQuestions.filter((q) => q.unitId === unitId);
    const approved = allUnitQs.filter((q) => q.status === 'approved');
    const pool = state.settings.includePendingInStudent
      ? allUnitQs
      : approved.length > 0
        ? approved
        : allUnitQs;
    const limit = mode === 'exam' ? 20 : 15;
    setActiveQuiz({
      title: `${mode === 'exam' ? 'اختبار' : 'تدريب'}: ${unit.title}`,
      mode,
      gradeId: gradeBundle.grade.id,
      gradeName: gradeBundle.grade.name,
      unitId: unit.id,
      unitTitle: unit.title,
      questions: pool.slice(0, Math.min(limit, pool.length)),
    });
  };

  const handleStartWeakSkillsQuiz = () => {
    if (!gradeBundle) return;
    const weakNames = new Set(
      Object.values(state.studentProgress.skillStats)
        .filter(
          (s) =>
            s.total > 0 &&
            Math.round((s.correct / s.total) * 100) < state.settings.weakSkillThreshold
        )
        .map((s) => s.skillName)
    );
    const matched = effectiveQuestions.filter((q) => q.skill && weakNames.has(q.skill));
    const pool = matched.length > 0 ? matched : effectiveQuestions.slice(0, 12);
    setActiveQuiz({
      title: 'مراجعة المهارات التي تحتاج تدريبًا',
      mode: 'weak_skills',
      gradeId: gradeBundle.grade.id,
      gradeName: gradeBundle.grade.name,
      unitId: 'weak_skills',
      unitTitle: 'تدريب مخصص',
      questions: pool.slice(0, Math.min(15, pool.length)),
    });
  };

  const handleFinishAttempt = (attempt: AttemptRecord) => {
    setState((prev) => applyAttemptToState(prev, attempt, questionsById, unitTitleById));
  };

  const handleUpdateQuestion = (id: string, patch: Omit<QuestionOverride, 'updatedAt'>) => {
    setState((prev) => ({
      ...prev,
      teacherOverlay: {
        ...prev.teacherOverlay,
        questionOverrides: {
          ...prev.teacherOverlay.questionOverrides,
          [id]: {
            ...(prev.teacherOverlay.questionOverrides[id] ?? {}),
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        },
      },
    }));
  };

  const handleAddQuestion = (q: FullQuestion) => {
    setState((prev) => ({
      ...prev,
      teacherOverlay: {
        ...prev.teacherOverlay,
        customQuestions: [q, ...prev.teacherOverlay.customQuestions],
      },
    }));
  };

  const handleDeleteQuestion = (id: string) => {
    setState((prev) => ({
      ...prev,
      teacherOverlay: {
        ...prev.teacherOverlay,
        deletedQuestionIds: {
          ...prev.teacherOverlay.deletedQuestionIds,
          [id]: true,
        },
      },
    }));
  };

  const handleUpdateEssay = (id: string, patch: Omit<EssayOverride, 'updatedAt'>) => {
    setState((prev) => ({
      ...prev,
      teacherOverlay: {
        ...prev.teacherOverlay,
        essayOverrides: {
          ...prev.teacherOverlay.essayOverrides,
          [id]: {
            ...(prev.teacherOverlay.essayOverrides[id] ?? {}),
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        },
      },
    }));
  };

  const handleAddEssay = (e: FullEssay) => {
    setState((prev) => ({
      ...prev,
      teacherOverlay: {
        ...prev.teacherOverlay,
        customEssays: [e, ...prev.teacherOverlay.customEssays],
      },
    }));
  };

  const handleDeleteEssay = (id: string) => {
    setState((prev) => ({
      ...prev,
      teacherOverlay: {
        ...prev.teacherOverlay,
        deletedEssayIds: {
          ...prev.teacherOverlay.deletedEssayIds,
          [id]: true,
        },
      },
    }));
  };

  const handleUpdateSettings = (patch: Partial<PlatformSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  };

  const handleResetPrototype = () => {
    const fresh = resetState();
    setState(fresh);
    setActiveUnitId(null);
    setActiveQuiz(null);
  };

  if (loadingBoot) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6 text-sm text-[var(--text-muted)]">
        جارٍ تجهيز منصة مالانهاية للرياضيات...
      </div>
    );
  }

  if (bootError || !catalog) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <div className="surface-card max-w-md space-y-2 p-6 text-center">
          <h1 className="text-lg font-bold text-[var(--bad)]">تعذر تحميل البيانات</h1>
          <p className="text-xs text-[var(--text-muted)]">{bootError}</p>
        </div>
      </div>
    );
  }

  if (!state.session) {
    return <LoginScreen catalog={catalog} onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-ink)]">
      {/* Calm Academic Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hair)] bg-[var(--bg-surface)]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <button
            type="button"
            onClick={() => {
              setActiveQuiz(null);
              setActiveUnitId(null);
            }}
            className="flex min-w-0 items-center gap-2.5 text-right"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand)] text-[var(--on-brand)]">
              <svg viewBox="0 0 64 64" className="h-5 w-5" aria-hidden="true">
                <path
                  d="M32 32c-4-7-9-12-15-12a12 12 0 0 0 0 24c6 0 11-5 15-12s9-12 15-12a12 12 0 0 1 0 24c-6 0-11-5-15-12z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold text-[var(--text-ink)]">
                مالانهاية للرياضيات
              </p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">
                {state.session.role === 'teacher' ? 'حساب معلم' : 'حساب طالب'} •{' '}
                {state.session.name}
              </p>
            </div>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            {state.session.role === 'student' && (
              <button
                type="button"
                onClick={() =>
                  setScratchpad({
                    open: true,
                    boardKey: activeQuiz
                      ? `quiz_${activeQuiz.unitId}`
                      : activeUnitId
                        ? `unit_${activeUnitId}`
                        : `grade_${selectedGradeId}`,
                    title: activeQuiz
                      ? activeQuiz.title
                      : activeUnit
                        ? activeUnit.title
                        : 'مسودة حرة للحل بالقلم',
                  })
                }
                aria-label="فتح مسودة الحل بالقلم"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--brand)]/30 bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--brand)] transition hover:bg-[var(--brand)] hover:text-[var(--on-brand)]"
              >
                <PenTool className="h-3.5 w-3.5" />
                <span>مسودة</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => handleUpdateSettings({ darkMode: !state.settings.darkMode })}
              aria-label="تبديل المظهر"
              className="rounded-xl border border-[var(--border-hair)] p-2 text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)]"
            >
              {state.settings.darkMode ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hair)] px-3 py-2 text-xs font-semibold text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 pb-16">
        {state.session.role === 'teacher' ? (
          <TeacherPanel
            catalog={catalog}
            report={report}
            selectedGradeId={selectedGradeId}
            gradeBundle={gradeBundle}
            loadingGrade={loadingGrade}
            mediaMap={mediaMap}
            effectiveQuestions={effectiveQuestions}
            effectiveEssays={effectiveEssays}
            overlay={state.teacherOverlay}
            attempts={state.studentProgress.attempts}
            skillStats={state.studentProgress.skillStats}
            settings={state.settings}
            onSelectGrade={handleSelectGrade}
            onUpdateQuestion={handleUpdateQuestion}
            onAddQuestion={handleAddQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onUpdateEssay={handleUpdateEssay}
            onAddEssay={handleAddEssay}
            onDeleteEssay={handleDeleteEssay}
            onUpdateSettings={handleUpdateSettings}
            onResetPrototype={handleResetPrototype}
          />
        ) : activeQuiz ? (
          <QuizRunner
            title={activeQuiz.title}
            mode={activeQuiz.mode}
            gradeId={activeQuiz.gradeId}
            gradeName={activeQuiz.gradeName}
            unitId={activeQuiz.unitId}
            unitTitle={activeQuiz.unitTitle}
            studentCode={state.session.code}
            studentName={state.session.name}
            questions={activeQuiz.questions}
            examMinutes={state.settings.examMinutes}
            passThreshold={state.settings.passThreshold}
            mediaMap={mediaMap}
            onFinish={handleFinishAttempt}
            onExit={() => setActiveQuiz(null)}
            onOpenScratchpad={(boardKey, label) =>
              setScratchpad({ open: true, boardKey, title: label })
            }
          />
        ) : activeUnit && gradeBundle ? (
          <LessonReader
            gradeName={gradeBundle.grade.name}
            unit={activeUnit}
            unitQuestions={effectiveQuestions.filter((q) => q.unitId === activeUnit.id)}
            unitEssays={effectiveEssays.filter((e) => e.unitId === activeUnit.id)}
            mediaMap={mediaMap}
            initialLessonId={initialLessonId}
            completedLessons={state.studentProgress.completedLessons}
            includePendingInStudent={state.settings.includePendingInStudent}
            onBack={() => setActiveUnitId(null)}
            onMarkLessonComplete={handleMarkLessonComplete}
            onVisitLesson={handleVisitLesson}
            onStartQuiz={(questions, mode, title) =>
              setActiveQuiz({
                title,
                mode,
                gradeId: gradeBundle.grade.id,
                gradeName: gradeBundle.grade.name,
                unitId: activeUnit.id,
                unitTitle: activeUnit.title,
                questions,
              })
            }
            onOpenScratchpad={(boardKey, label) =>
              setScratchpad({ open: true, boardKey, title: label })
            }
          />
        ) : (
          <StudentHome
            catalog={catalog}
            selectedGradeId={selectedGradeId}
            gradeBundle={gradeBundle}
            loadingGrade={loadingGrade}
            completedLessons={state.studentProgress.completedLessons}
            lastVisited={state.studentProgress.lastVisited}
            points={state.studentProgress.points}
            attempts={state.studentProgress.attempts}
            skillStats={state.studentProgress.skillStats}
            settings={state.settings}
            onSelectGrade={handleSelectGrade}
            onOpenUnit={handleOpenUnit}
            onStartUnitQuiz={handleStartUnitQuiz}
            onStartWeakSkillsQuiz={handleStartWeakSkillsQuiz}
          />
        )}
      </main>

      <ScratchpadDrawer
        open={scratchpad.open}
        onClose={() => setScratchpad((prev) => ({ ...prev, open: false }))}
        boardKey={scratchpad.boardKey}
        title={scratchpad.title}
      />
    </div>
  );
};
