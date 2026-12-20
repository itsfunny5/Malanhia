import React, { useState } from 'react';
import { BookOpen, ChevronLeft, Clock, Lock, Play, Search } from 'lucide-react';
import { GRADES } from '../data/mockPlatform';
import { PrototypeState, Question, Unit } from '../types';

interface UnitsViewProps {
  state: PrototypeState;
  unitsForGrade: Unit[];
  allQuestions: Question[];
  onSelectGrade: (gradeId: string) => void;
  onOpenLesson: (unitId: string, lessonId: string) => void;
  onStartUnitQuiz: (unitId: string) => void;
  onToast?: (msg: string) => void;
}

export const UnitsView: React.FC<UnitsViewProps> = ({
  state,
  unitsForGrade,
  allQuestions,
  onSelectGrade,
  onOpenLesson,
  onStartUnitQuiz,
  onToast,
}) => {
  const [query, setQuery] = useState('');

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

  const filtered = unitsForGrade.filter((u) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.title.toLowerCase().includes(q) ||
      u.description.toLowerCase().includes(q) ||
      u.lessons.some((l) => l.title.toLowerCase().includes(q))
    );
  });

  const isUnitLocked = (unit: Unit) => {
    if (!state.settings.sequentialLock) return false;
    const groupUnits = unitsForGrade.filter((u) => u.groupTitle === unit.groupTitle);
    const idx = groupUnits.findIndex((u) => u.id === unit.id);
    if (idx <= 0) return false;
    return getUnitPct(groupUnits[idx - 1]) < 100;
  };

  const notifyLocked = () =>
    onToast?.('وضع القفل التسلسلي مفعّل: أكمل الوحدة السابقة أولاً (يمكنك إيقافه من إعدادات المعلم).');

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">الوحدات والدروس</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
            تصفح الدروس حسب الصف أو ابحث باسم الدرس مباشرة.
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search
            className="w-4 h-4 absolute top-1/2 -translate-y-1/2 right-3.5 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث عن درس أو وحدة..."
            className="w-full min-h-[44px] rounded-xl pr-10 pl-3.5 text-sm"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-hair)',
              color: 'var(--text-ink)',
            }}
          />
        </div>
      </div>

      {/* Grade selector tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
        {GRADES.map((g) => {
          const active = g.id === state.selectedGradeId;
          return (
            <button
              key={g.id}
              type="button"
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

      {/* Units with expandable/clean lesson rows */}
      {filtered.length === 0 ? (
        <div className="surface-card p-10 text-center space-y-2">
          <p className="text-base font-semibold">لا توجد نتائج مطابقة لبحثك</p>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            جرّب كلمة بحث مختلفة أو اختر صفاً دراسياً آخر.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((unit) => {
            const qCount = allQuestions.filter((q) => q.unitId === unit.id).length;
            const locked = isUnitLocked(unit);
            return (
              <section
                key={unit.id}
                className="surface-card overflow-hidden"
                style={{ opacity: locked ? 0.78 : 1 }}
              >
                <div
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{ borderBottom: '1px solid var(--border-hair)' }}
                >
                  <div className="space-y-1">
                    <div className="text-xs flex items-center gap-2 flex-wrap" style={{ color: 'var(--text-muted)' }}>
                      <span>{unit.groupTitle}</span>
                      <span>·</span>
                      <span>{qCount} سؤالاً معتمداً</span>
                      {locked && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1" style={{ color: 'var(--warn)' }}>
                            <Lock className="w-3.5 h-3.5" /> مغلقة بالتسلسل
                          </span>
                        </>
                      )}
                    </div>
                    <h2 className="text-xl font-bold">{unit.title}</h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => (locked ? notifyLocked() : onStartUnitQuiz(unit.id))}
                    className="min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: locked ? 'var(--text-muted)' : 'var(--brand)',
                      border: '1px solid var(--border-hair)',
                    }}
                  >
                    {locked ? <Lock className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>اختبار الوحدة</span>
                  </button>
                </div>

                {/* Clean tappable lesson rows */}
                <div className="divide-y" style={{ borderColor: 'var(--border-hair)' }}>
                  {unit.lessons.map((lesson, idx) => {
                    const prog = state.lessonProgress[lesson.id];
                    const done = Boolean(prog?.completed);
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => (locked ? notifyLocked() : onOpenLesson(unit.id, lesson.id))}
                        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-right cursor-pointer transition-colors hover:bg-[var(--bg-canvas)] min-h-[64px]"
                        style={{ borderColor: 'var(--border-hair)' }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold tabular-nums shrink-0"
                            style={{
                              backgroundColor: done ? 'var(--ok-soft)' : 'var(--bg-subtle)',
                              color: done ? 'var(--ok)' : locked ? 'var(--text-muted)' : 'var(--text-ink)',
                            }}
                          >
                            {locked ? <Lock className="w-3.5 h-3.5" /> : done ? '✓' : idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm sm:text-base font-semibold truncate">
                              {lesson.title}
                            </div>
                            <div className="text-xs flex items-center gap-2 mt-0.5 flex-wrap" style={{ color: 'var(--text-muted)' }}>
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Clock className="w-3 h-3" /> {lesson.durationMin} دقيقة
                              </span>
                              <span>·</span>
                              <span>{locked ? 'مغلق' : done ? 'مكتمل' : prog ? 'قيد الدراسة' : 'لم يبدأ'}</span>
                              {lesson.hasInteractiveLab && (
                                <>
                                  <span>·</span>
                                  <span style={{ color: 'var(--accent-gold)' }}>معمل تفاعلي</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <ChevronLeft
                          className="w-4.5 h-4.5 shrink-0"
                          style={{ color: 'var(--text-muted)' }}
                        />
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Subtle note clarifying sample non-official content */}
      <div className="flex items-center gap-2 text-xs px-1" style={{ color: 'var(--text-muted)' }}>
        <BookOpen className="w-3.5 h-3.5 shrink-0" />
        <span>
          المحتوى المعروض هنا عيّنة تجريبية غير رسمية لتجربة التصميم وسهولة التصفح (لا يمثّل المنهج الرسمي المعتمد أو قاعدة البيانات الفعلية).
        </span>
      </div>
    </div>
  );
};
