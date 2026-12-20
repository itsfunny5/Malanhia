import React from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  Clock,
  Lock,
  MessageCircle,
  Sparkles,
  Target,
} from 'lucide-react';
import { GRADES, TEACHER_PROFILE } from '../data/mockPlatform';
import { PrototypeState, Question, Unit } from '../types';

interface StudentHomeViewProps {
  state: PrototypeState;
  unitsForGrade: Unit[];
  allQuestions: Question[];
  onSelectGrade: (gradeId: string) => void;
  onOpenUnit: (unitId: string, lessonId?: string) => void;
  onStartQuickQuiz: (unitId?: string) => void;
  onStartWeakSkillReview: (skill: string) => void;
  onNavigateDashboard: () => void;
  onToast: (msg: string) => void;
}

export const StudentHomeView: React.FC<StudentHomeViewProps> = ({
  state,
  unitsForGrade,
  allQuestions,
  onSelectGrade,
  onOpenUnit,
  onStartQuickQuiz,
  onStartWeakSkillReview,
  onNavigateDashboard,
  onToast,
}) => {
  const activeGrade = GRADES.find((g) => g.id === state.selectedGradeId) || GRADES[0];

  // Determine the best "Continue where you left off" lesson
  const continueUnit =
    unitsForGrade.find((u) => u.id === state.activeUnitId) || unitsForGrade[0];
  const continueLesson =
    continueUnit?.lessons.find((l) => l.id === state.activeLessonId) ||
    continueUnit?.lessons[0];

  // Unit mastery calculation from lesson progress & skill history
  const getUnitPct = (unit: Unit) => {
    if (!unit.lessons.length) return 0;
    const totalStations = unit.lessons.length * 4;
    const earned = unit.lessons.reduce((sum, l) => {
      const p = state.lessonProgress[l.id];
      if (!p) return sum;
      return sum + (p.completed ? 4 : Math.min(3, p.station));
    }, 0);
    return Math.round((earned / totalStations) * 100);
  };

  // Overall progress across current grade
  const overallPct = unitsForGrade.length
    ? Math.round(unitsForGrade.reduce((s, u) => s + getUnitPct(u), 0) / unitsForGrade.length)
    : 0;

  const completedLessonsCount = unitsForGrade.reduce(
    (sum, u) => sum + u.lessons.filter((l) => state.lessonProgress[l.id]?.completed).length,
    0
  );

  const weakThreshold = state.settings.weakThreshold ?? 70;
  // Weak skills from history
  const weakSkills = Object.entries(state.skillHistory)
    .map(([skill, arr]) => {
      const pct = arr.length ? Math.round((arr.filter(Boolean).length / arr.length) * 100) : 100;
      return { skill, pct, count: arr.length };
    })
    .filter((s) => s.pct < weakThreshold)
    .sort((a, b) => a.pct - b.pct);

  // Group units by groupTitle
  const groupedUnits: { group: string; items: Unit[] }[] = [];
  unitsForGrade.forEach((u) => {
    const existing = groupedUnits.find((g) => g.group === u.groupTitle);
    if (existing) existing.items.push(u);
    else groupedUnits.push({ group: u.groupTitle, items: [u] });
  });

  const firstName = state.studentName.split(' ')[0] || 'يا بطل';

  return (
    <div className="space-y-6 sm:space-y-8 animate-view">
      {/* 1. Compact Focal Hero: Continue Learning right at the top (no teacher card pushing units down!) */}
      <section className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-4 items-stretch">
        <div
          className="surface-card p-5 sm:p-7 flex flex-col justify-between gap-5 relative overflow-hidden"
        >
          <div className="space-y-2 relative z-10">
            <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              {activeGrade.name}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold">
              أهلاً {firstName} — لنواصل التقدم
            </h1>
            {continueLesson && continueUnit && (
              <p className="text-sm sm:text-base" style={{ color: 'var(--text-muted)' }}>
                توقفت عند درس:{' '}
                <span className="font-semibold" style={{ color: 'var(--text-ink)' }}>
                  {continueLesson.title}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 relative z-10">
            {continueUnit && continueLesson ? (
              <button
                type="button"
                onClick={() => onOpenUnit(continueUnit.id, continueLesson.id)}
                className="min-h-[48px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
                style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
              >
                <span>أكمل الدرس</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onStartQuickQuiz()}
                className="min-h-[48px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
              >
                <span>ابدأ اختباراً سريعاً</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onStartQuickQuiz()}
              className="min-h-[48px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-ink)',
                border: '1px solid var(--border-hair)',
              }}
            >
              <span>اختبار شامل</span>
            </button>
          </div>
        </div>

        {/* Clean 2x2 progress overview (never cramped 3-col on narrow phones!) */}
        <div className="grid grid-cols-2 gap-3">
          <div className="surface-card p-4 flex flex-col justify-between">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              تقدمك في الصف
            </span>
            <div className="mt-2">
              <div className="text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: 'var(--brand)' }}>
                {overallPct}٪
              </div>
              <div className="h-1.5 rounded-full mt-2 overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${overallPct}%`, backgroundColor: 'var(--accent-gold)' }}
                />
              </div>
            </div>
          </div>

          <div className="surface-card p-4 flex flex-col justify-between">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              الدروس المكتملة
            </span>
            <div className="mt-2">
              <div className="text-2xl sm:text-3xl font-bold tabular-nums">
                {completedLessonsCount}
              </div>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                من {unitsForGrade.reduce((s, u) => s + u.lessons.length, 0)} دروس
              </span>
            </div>
          </div>

          <div className="surface-card p-4 flex flex-col justify-between">
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              نقاطك الحالية
            </span>
            <div className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: 'var(--accent-gold)' }}>
              {state.points}
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateDashboard}
            className="surface-card p-4 flex flex-col justify-between text-right cursor-pointer transition-colors hover:opacity-95"
          >
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              المحاولات المسجلة
            </span>
            <div className="mt-2 flex items-end justify-between">
              <span className="text-2xl sm:text-3xl font-bold tabular-nums">
                {state.attempts.length}
              </span>
              <span className="text-xs font-medium inline-flex items-center gap-0.5" style={{ color: 'var(--brand)' }}>
                التفاصيل
                <ChevronLeft className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* 2. Clean Grade / Term selector strip right above Units */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-xl font-bold">الوحدات الدراسية</h2>

          <div
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-4 px-4 sm:mx-0 sm:px-0"
            role="tablist"
            aria-label="اختيار الصف الدراسي"
          >
            {GRADES.map((g) => {
              const active = g.id === state.selectedGradeId;
              return (
                <button
                  key={g.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectGrade(g.id)}
                  className="min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  style={
                    active
                      ? { backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }
                      : {
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-muted)',
                          border: '1px solid var(--border-hair)',
                        }
                  }
                >
                  {g.shortName}
                </button>
              );
            })}
          </div>
        </div>

        {/* Grouped units with generous whitespace & single-level elevation */}
        <div className="space-y-6">
          {groupedUnits.map((group, gIdx) => (
            <div key={group.group} className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
                <span className="tabular-nums">{gIdx + 1}.</span>
                <span>{group.group}</span>
                <span aria-hidden="true">·</span>
                <span className="font-normal">
                  {group.items.length} {group.items.length > 1 ? 'وحدات' : 'وحدة'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {group.items.map((unit, uIdx) => {
                  const pct = getUnitPct(unit);
                  const qCount = allQuestions.filter((q) => q.unitId === unit.id).length;
                  const locked =
                    state.settings.sequentialLock &&
                    uIdx > 0 &&
                    getUnitPct(group.items[uIdx - 1]) < 100;
                  const totalMin = unit.lessons.reduce((s, l) => s + l.durationMin, 0);

                  return (
                    <button
                      key={unit.id}
                      type="button"
                      onClick={() =>
                        locked
                          ? onToast('وضع القفل التسلسلي مفعّل: أكمل الوحدة السابقة أولاً (من إعدادات المعلم).')
                          : onOpenUnit(unit.id)
                      }
                      className="surface-card p-5 text-right flex flex-col justify-between gap-4 cursor-pointer transition-transform hover:-translate-y-0.5 active:translate-y-0"
                      style={{ opacity: locked ? 0.72 : 1 }}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                          <span>
                            {unit.lessons.length} {unit.lessons.length === 1 ? 'درس' : 'دروس'} · {qCount} سؤالاً
                          </span>
                          {locked ? (
                            <Lock className="w-4 h-4 shrink-0" />
                          ) : (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Clock className="w-3.5 h-3.5" />
                              {totalMin} د
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg font-bold">{unit.title}</h3>
                        <p className="text-xs sm:text-sm leading-relaxed line-clamp-2" style={{ color: 'var(--text-muted)' }}>
                          {unit.description}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span style={{ color: 'var(--text-muted)' }}>نسبة الإتقان</span>
                          <span className="font-semibold tabular-nums" style={{ color: 'var(--text-ink)' }}>
                            {pct}٪
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: pct === 100 ? 'var(--ok)' : 'var(--brand)',
                            }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Smart Suggested Review for Weak Skills (clean unboxed rows) */}
      {weakSkills.length > 0 && (
        <section className="surface-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Target className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            <h2 className="text-lg font-bold">مراجعة سريعة مقترحة</h2>
          </div>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
            بناءً على إجاباتك التجريبية السابقة، ركّز 5 دقائق على هذه المهارات لرفع نتيجتك:
          </p>
          <div className="divide-y" style={{ borderColor: 'var(--border-hair)' }}>
            {weakSkills.slice(0, 3).map((item) => (
              <div
                key={item.skill}
                className="py-3 flex flex-wrap items-center justify-between gap-2"
                style={{ borderColor: 'var(--border-hair)' }}
              >
                <div>
                  <span className="text-sm font-semibold">{item.skill}</span>
                  <span className="text-xs mr-2 tabular-nums" style={{ color: 'var(--bad)' }}>
                    ({item.pct}٪ دقة)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onStartWeakSkillReview(item.skill)}
                  className="min-h-[38px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--brand)',
                    border: '1px solid var(--border-hair)',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>تدريب سريع</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Single calm teacher footer (eliminates 3x repeated WhatsApp + FAB overlap!) */}
      <footer
        className="pt-6 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{ borderTop: '1px solid var(--border-hair)' }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--brand)',
              border: '1px solid var(--border-hair)',
            }}
          >
            م.ح
          </div>
          <div>
            <div className="text-sm font-bold">{TEACHER_PROFILE.name}</div>
            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {TEACHER_PROFILE.platformName} · {TEACHER_PROFILE.title}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onToast('في المنصة الأصلية يفتح هذا الزر محادثة واتساب المعلم مباشرة (تم إخفاء الزر العائم لمنع تغطية المحتوى).')
          }
          className="min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-ink)',
            border: '1px solid var(--border-hair)',
          }}
        >
          <MessageCircle className="w-4 h-4" style={{ color: '#14804a' }} />
          <span>{TEACHER_PROFILE.whatsappLabel}</span>
        </button>
      </footer>
    </div>
  );
};
