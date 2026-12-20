import React, { useState } from 'react';
import { Award, ChevronLeft, RotateCcw, TrendingUp } from 'lucide-react';
import { PrototypeState, Unit } from '../types';
import { ConfirmModal } from './Drawers';

interface StudentDashboardViewProps {
  state: PrototypeState;
  unitsForGrade: Unit[];
  onStartWeakSkillReview: (skill: string) => void;
  onOpenUnit: (unitId: string) => void;
  onResetDemo: () => void;
}

export const StudentDashboardView: React.FC<StudentDashboardViewProps> = ({
  state,
  unitsForGrade,
  onStartWeakSkillReview,
  onOpenUnit,
  onResetDemo,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const weakThreshold = state.settings.weakThreshold ?? 70;

  const skillsSummary = Object.entries(state.skillHistory)
    .map(([skill, arr]) => ({
      skill,
      total: arr.length,
      pct: arr.length ? Math.round((arr.filter(Boolean).length / arr.length) * 100) : 0,
    }))
    .sort((a, b) => a.pct - b.pct);

  const avgScore = state.attempts.length
    ? Math.round(state.attempts.reduce((s, a) => s + a.pct, 0) / state.attempts.length)
    : 0;

  const completedLessons = Object.values(state.lessonProgress).filter((p) => p.completed).length;

  const badges = [
    { id: 'b1', title: 'أول درس مكتمل', earned: completedLessons >= 1, hint: 'أنهِ درساً واحداً في رحلة التعلم' },
    { id: 'b2', title: 'أول اختبار ناجح', earned: state.attempts.some((a) => a.pct >= state.settings.passScore), hint: `احصل على ${state.settings.passScore}٪ في أي اختبار` },
    { id: 'b3', title: 'مستكشف المعمل', earned: state.exploredLab, hint: 'جرّب تحريك المثلث في معمل الانعكاس' },
    { id: 'b4', title: 'علامة كاملة', earned: state.attempts.some((a) => a.pct === 100), hint: 'احصل على 100٪ في اختبار' },
  ];
  const earnedCount = badges.filter((b) => b.earned).length;

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">لوحتي</h1>
          <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
            {state.studentName} · كود العرض: <span className="math-expr text-xs">{state.studentCode}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-muted)',
            border: '1px solid var(--border-hair)',
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>إعادة ضبط بيانات العرض</span>
        </button>
      </div>

      {/* KPI Strip (2 columns on mobile, 4 on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="surface-card p-4 space-y-1">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>متوسط الدرجات</div>
          <div className="text-2xl font-bold tabular-nums" style={{ color: 'var(--brand)' }}>
            {avgScore}٪
          </div>
        </div>
        <div className="surface-card p-4 space-y-1">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>عدد المحاولات</div>
          <div className="text-2xl font-bold tabular-nums">{state.attempts.length}</div>
        </div>
        <div className="surface-card p-4 space-y-1">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>النقاط</div>
          <div className="text-2xl font-bold tabular-nums" style={{ color: 'var(--accent-gold)' }}>
            {state.points}
          </div>
        </div>
        <div className="surface-card p-4 space-y-1">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>الشارات المكتسبة</div>
          <div className="text-2xl font-bold tabular-nums">
            {earnedCount} / {badges.length}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        {/* Diagnostic Skill Review Plan */}
        <section className="surface-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5" style={{ color: 'var(--brand)' }} />
              <h2 className="text-lg font-bold">خطة التحسين حسب المهارة</h2>
            </div>
            <span className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
              الحد: {weakThreshold}٪
            </span>
          </div>

          {skillsSummary.length === 0 ? (
            <p className="text-sm py-4" style={{ color: 'var(--text-muted)' }}>
              حل اختباراً واحداً لتظهر لك نقاط القوة والمهارات التي تحتاج مراجعة.
            </p>
          ) : (
            <div className="space-y-3.5">
              {skillsSummary.map((item) => {
                const isWeak = item.pct < weakThreshold;
                return (
                  <div key={item.skill} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium truncate">{item.skill}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className="text-xs font-semibold tabular-nums"
                          style={{ color: isWeak ? 'var(--bad)' : 'var(--ok)' }}
                        >
                          {item.pct}٪
                        </span>
                        {isWeak && (
                          <button
                            type="button"
                            onClick={() => onStartWeakSkillReview(item.skill)}
                            className="text-xs font-semibold cursor-pointer underline underline-offset-4"
                            style={{ color: 'var(--brand)' }}
                          >
                            تدرّب
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${item.pct}%`,
                          backgroundColor: isWeak ? 'var(--bad)' : 'var(--ok)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Units quick links + dynamic badges */}
        <div className="space-y-4">
          <section className="surface-card p-5 space-y-3">
            <h2 className="text-lg font-bold">الوحدات النشطة</h2>
            <div className="divide-y" style={{ borderColor: 'var(--border-hair)' }}>
              {unitsForGrade.map((unit) => (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => onOpenUnit(unit.id)}
                  className="w-full py-3 flex items-center justify-between gap-2 text-right cursor-pointer min-h-[48px]"
                  style={{ borderColor: 'var(--border-hair)' }}
                >
                  <span className="text-sm font-medium">{unit.title}</span>
                  <ChevronLeft className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                </button>
              ))}
            </div>
          </section>

          <section className="surface-card p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
              <h2 className="text-lg font-bold">الشارات ({earnedCount}/{badges.length})</h2>
            </div>
            <div className="divide-y text-sm" style={{ borderColor: 'var(--border-hair)' }}>
              {badges.map((b) => (
                <div
                  key={b.id}
                  className="py-2.5 flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--border-hair)' }}
                >
                  <div>
                    <div className="font-semibold" style={{ color: b.earned ? 'var(--text-ink)' : 'var(--text-muted)' }}>
                      {b.title}
                    </div>
                    <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                      {b.hint}
                    </div>
                  </div>
                  <span
                    className="text-xs font-semibold shrink-0"
                    style={{ color: b.earned ? 'var(--ok)' : 'var(--text-muted)' }}
                  >
                    {b.earned ? 'مكتسبة ✓' : 'قيد الإنجاز'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      <ConfirmModal
        open={confirmReset}
        title="إعادة ضبط بيانات العرض؟"
        message="سيتم مسح المحاولات والتغييرات التجريبية المحفوظة في متصفحك والعودة للحالة الافتراضية."
        confirmLabel="نعم، أعد الضبط"
        cancelLabel="إلغاء"
        danger
        onConfirm={() => {
          setConfirmReset(false);
          onResetDemo();
        }}
        onCancel={() => setConfirmReset(false)}
      />

      {/* Responsive Attempts History (stacked cards on phone, clean table on desktop!) */}
      <section className="surface-card overflow-hidden">
        <div className="p-5" style={{ borderBottom: '1px solid var(--border-hair)' }}>
          <h2 className="text-lg font-bold">سجل المحاولات السابقة</h2>
        </div>

        {state.attempts.length === 0 ? (
          <p className="p-6 text-sm text-center" style={{ color: 'var(--text-muted)' }}>
            لا توجد محاولات مسجلة بعد.
          </p>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="md:hidden divide-y" style={{ borderColor: 'var(--border-hair)' }}>
              {state.attempts.map((a) => (
                <div key={a.id} className="p-4 flex items-center justify-between gap-3" style={{ borderColor: 'var(--border-hair)' }}>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{a.title}</div>
                    <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      {new Date(a.date).toLocaleDateString('ar-EG')} · {a.mode === 'exam' ? 'امتحان' : 'تدريب'}
                    </div>
                  </div>
                  <div className="text-left shrink-0 tabular-nums">
                    <div
                      className="text-base font-bold"
                      style={{ color: a.pct >= state.settings.passScore ? 'var(--ok)' : 'var(--bad)' }}
                    >
                      {a.pct}٪
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {a.score} من {a.total}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm tabular-nums">
                <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
                  <tr>
                    <th className="py-3 px-5 text-right font-semibold text-xs">الاختبار</th>
                    <th className="py-3 px-5 text-right font-semibold text-xs">النوع</th>
                    <th className="py-3 px-5 text-right font-semibold text-xs">التاريخ</th>
                    <th className="py-3 px-5 text-center font-semibold text-xs">الدرجة</th>
                    <th className="py-3 px-5 text-center font-semibold text-xs">النسبة</th>
                  </tr>
                </thead>
                <tbody>
                  {state.attempts.map((a) => (
                    <tr key={a.id} style={{ borderTop: '1px solid var(--border-hair)' }}>
                      <td className="py-3.5 px-5 font-medium">{a.title}</td>
                      <td className="py-3.5 px-5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {a.mode === 'exam' ? 'وضع الامتحان' : 'وضع التدريب'}
                      </td>
                      <td className="py-3.5 px-5 text-xs" style={{ color: 'var(--text-muted)' }}>
                        {new Date(a.date).toLocaleDateString('ar-EG')}
                      </td>
                      <td className="py-3.5 px-5 text-center">
                        {a.score} / {a.total}
                      </td>
                      <td
                        className="py-3.5 px-5 text-center font-bold"
                        style={{ color: a.pct >= state.settings.passScore ? 'var(--ok)' : 'var(--bad)' }}
                      >
                        {a.pct}٪
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
