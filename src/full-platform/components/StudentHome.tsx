import React from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  Clock,
  FileText,
  Lock,
  Play,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  AttemptRecord,
  CatalogGrade,
  CatalogUnitSummary,
  FullGradeBundle,
  PlatformCatalog,
  PlatformSettings,
  SkillStat,
} from '../types';

export interface StudentHomeProps {
  catalog: PlatformCatalog;
  selectedGradeId: string;
  gradeBundle: FullGradeBundle | null;
  loadingGrade: boolean;
  completedLessons: Record<string, string>;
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
  settings: PlatformSettings;
  onSelectGrade: (gradeId: string) => void;
  onOpenUnit: (unitId: string, lessonId?: string) => void;
  onStartUnitQuiz: (unitId: string, mode: 'practice' | 'exam') => void;
  onStartWeakSkillsQuiz: () => void;
}

export const StudentHome: React.FC<StudentHomeProps> = ({
  catalog,
  selectedGradeId,
  gradeBundle,
  loadingGrade,
  completedLessons,
  lastVisited,
  points,
  attempts,
  skillStats,
  settings,
  onSelectGrade,
  onOpenUnit,
  onStartUnitQuiz,
  onStartWeakSkillsQuiz,
}) => {
  const activeGrade: CatalogGrade | undefined = catalog.grades.find(
    (g) => g.id === selectedGradeId
  );

  const weakSkills = Object.values(skillStats)
    .filter((s) => s.total > 0 && Math.round((s.correct / s.total) * 100) < settings.weakSkillThreshold)
    .sort((a, b) => a.correct / a.total - b.correct / b.total)
    .slice(0, 6);

  const gradeAttempts = attempts.filter((a) => a.gradeId === selectedGradeId);
  const completedInGrade = gradeBundle
    ? gradeBundle.units.reduce(
        (sum, u) => sum + u.lessons.filter((l) => Boolean(completedLessons[l.id])).length,
        0
      )
    : 0;
  const totalLessonsInGrade = activeGrade?.counts.lessons ?? 0;

  const isUnitPassed = (unitId: string) =>
    attempts.some((a) => a.unitId === unitId && a.passed);

  const isUnitLocked = (unitSummary: CatalogUnitSummary, flatIndex: number, allUnits: CatalogUnitSummary[]) => {
    if (!settings.sequentialLock || flatIndex === 0) return false;
    const prevUnit = allUnits[flatIndex - 1];
    if (!prevUnit) return false;
    const prevDone = isUnitPassed(prevUnit.id);
    if (prevDone) return false;
    if (gradeBundle) {
      const prevFull = gradeBundle.units.find((u) => u.id === prevUnit.id);
      if (prevFull && prevFull.lessons.length > 0) {
        return !prevFull.lessons.every((l) => Boolean(completedLessons[l.id]));
      }
    }
    return true;
  };

  return (
    <div className="animate-view space-y-6">
      {/* Compact Stats & Resume Row */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="surface-card flex flex-col justify-between gap-4 p-5 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-[var(--text-muted)]">الصف المختار حاليًا</p>
              <h2 className="mt-1 text-xl font-bold text-[var(--text-ink)] sm:text-2xl">
                {activeGrade?.name || 'اختر صفًا دراسيًا'}
              </h2>
              {activeGrade && !activeGrade.hasNestedLessons && (
                <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-[var(--warn-soft)] px-2.5 py-1 text-xs font-medium text-[var(--warn)]">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    المصدر الأصلي لهذا الصف يحتوي على القوانين والأمثلة وبنك الأسئلة بدون دروس تفصيلية متداخلة.
                  </span>
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-[var(--accent-gold-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-gold)]">
              <Award className="h-4 w-4" />
              <span className="tabular-nums">{points} نقطة</span>
            </div>
          </div>

          {lastVisited && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-hair)] bg-[var(--bg-subtle)] p-3.5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[var(--text-muted)]">استكمل من حيث توقفت</p>
                <p className="truncate text-sm font-semibold text-[var(--text-ink)]">
                  {lastVisited.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (lastVisited.gradeId !== selectedGradeId) {
                    onSelectGrade(lastVisited.gradeId);
                  }
                  onOpenUnit(lastVisited.unitId, lastVisited.lessonId);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-[var(--on-brand)] transition hover:bg-[var(--brand-hover)]"
              >
                <Play className="h-3.5 w-3.5" />
                <span>متابعة</span>
              </button>
            </div>
          )}

          {totalLessonsInGrade > 0 && (
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>تقدم الدروس في هذا الصف</span>
                <span className="font-semibold tabular-nums text-[var(--text-ink)]">
                  {completedInGrade} / {totalLessonsInGrade}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                <div
                  className="h-full rounded-full bg-[var(--brand)] transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.round((completedInGrade / totalLessonsInGrade) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Weak Skills Quick Card */}
        <div className="surface-card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-[var(--accent-gold)]" />
              <h3 className="text-base font-bold text-[var(--text-ink)]">المهارات التي تحتاج تدريبًا</h3>
            </div>
            {weakSkills.length === 0 ? (
              <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                لا توجد مهارات ضعيفة مسجلة بعد. ابدأ أي تدريب أو اختبار ليقوم النظام بتحليل أدائك تلقائيًا واقتراح مراجعة مخصصة.
              </p>
            ) : (
              <ul className="mt-3 space-y-2">
                {weakSkills.slice(0, 3).map((sk) => {
                  const pct = Math.round((sk.correct / sk.total) * 100);
                  return (
                    <li
                      key={sk.skillKey}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-[var(--text-ink)]">{sk.skillName}</span>
                      <span className="shrink-0 rounded-md bg-[var(--bad-soft)] px-1.5 py-0.5 font-bold tabular-nums text-[var(--bad)]">
                        {pct}%
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <button
            type="button"
            disabled={weakSkills.length === 0}
            onClick={onStartWeakSkillsQuiz}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2.5 text-xs font-semibold text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
            <span>بدء مراجعة المهارات الضعيفة</span>
          </button>
        </div>
      </section>

      {/* Grade Switcher Strip */}
      <section aria-label="اختيار الصف الدراسي">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {catalog.grades.map((grade) => {
            const isSelected = grade.id === selectedGradeId;
            return (
              <button
                key={grade.id}
                type="button"
                onClick={() => onSelectGrade(grade.id)}
                className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  isSelected
                    ? 'border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)] shadow-sm'
                    : 'border-[var(--border-hair)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                {grade.shortName}
              </button>
            );
          })}
        </div>
      </section>

      {/* Units Grouped */}
      {loadingGrade && !gradeBundle ? (
        <div className="surface-card p-10 text-center text-sm text-[var(--text-muted)]">
          جارٍ تحميل محتوى الصف...
        </div>
      ) : activeGrade ? (
        <section className="space-y-6">
          {(() => {
            const allUnits = activeGrade.units;
            let flatCounter = 0;
            return activeGrade.groups.map((grp) => {
              const groupUnits = grp.unitIds
                .map((id) => allUnits.find((u) => u.id === id))
                .filter((u): u is CatalogUnitSummary => Boolean(u));

              return (
                <div key={grp.id} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[var(--text-ink)] sm:text-lg">
                      {grp.title}
                    </h3>
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {groupUnits.length} {groupUnits.length === 1 ? 'وحدة' : 'وحدات'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {groupUnits.map((unit) => {
                      const idx = flatCounter++;
                      const locked = isUnitLocked(unit, idx, allUnits);
                      const passed = isUnitPassed(unit.id);
                      const fullUnit = gradeBundle?.units.find((u) => u.id === unit.id);
                      const doneLessons = fullUnit
                        ? fullUnit.lessons.filter((l) => Boolean(completedLessons[l.id])).length
                        : 0;
                      const pct =
                        unit.lessonsCount > 0
                          ? Math.round((doneLessons / unit.lessonsCount) * 100)
                          : passed
                            ? 100
                            : 0;

                      return (
                        <article
                          key={unit.id}
                          className={`surface-card flex flex-col justify-between gap-3 p-4 transition ${
                            locked ? 'opacity-70' : 'hover:border-[var(--brand)]/50'
                          }`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="text-sm font-bold leading-snug text-[var(--text-ink)] sm:text-base">
                                {unit.title}
                              </h4>
                              {locked ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                                  <Lock className="h-3 w-3" />
                                  مقفلة
                                </span>
                              ) : passed ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[var(--ok-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ok)]">
                                  <CheckCircle2 className="h-3 w-3" />
                                  مجتازة
                                </span>
                              ) : null}
                            </div>

                            <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--text-muted)] tabular-nums">
                              {unit.lessonsCount > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <BookOpen className="h-3.5 w-3.5" />
                                  {unit.lessonsCount} دروس
                                </span>
                              )}
                              <span>{unit.lawsCount} قانون</span>
                              <span>{unit.questionsCount} سؤال</span>
                              {unit.essaysCount > 0 && (
                                <span className="inline-flex items-center gap-1">
                                  <FileText className="h-3.5 w-3.5" />
                                  {unit.essaysCount} مقالي
                                </span>
                              )}
                            </div>

                            {unit.lessonsCount > 0 && (
                              <div className="mt-3">
                                <div className="h-1.5 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                                  <div
                                    className="h-full rounded-full bg-[var(--brand)] transition-all"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              disabled={locked}
                              onClick={() => onOpenUnit(unit.id)}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[var(--on-brand)] transition hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <span>فتح الوحدة</span>
                              <ChevronLeft className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={locked || unit.questionsCount === 0}
                              onClick={() => onStartUnitQuiz(unit.id, 'practice')}
                              className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              تدريب
                            </button>
                            <button
                              type="button"
                              disabled={locked || unit.questionsCount === 0}
                              onClick={() => onStartUnitQuiz(unit.id, 'exam')}
                              className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-semibold text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              اختبار
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              );
            });
          })()}
        </section>
      ) : null}

      {/* Recent Attempts */}
      {gradeAttempts.length > 0 && (
        <section className="surface-card p-5">
          <div className="mb-3 flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--brand)]" />
            <h3 className="text-base font-bold text-[var(--text-ink)]">آخر المحاولات في هذا الصف</h3>
          </div>
          <div className="divide-y divide-[var(--border-hair)]">
            {gradeAttempts.slice(0, 5).map((att) => (
              <div key={att.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--text-ink)]">{att.title}</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {att.unitTitle} • {new Date(att.completedAt).toLocaleDateString('ar-EG')}
                  </p>
                </div>
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${
                    att.passed
                      ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                      : 'bg-[var(--bad-soft)] text-[var(--bad)]'
                  }`}
                >
                  {att.score} / {att.total} ({att.percent}%)
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
