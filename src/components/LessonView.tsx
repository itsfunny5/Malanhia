import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  FileText,
  PenTool,
  Presentation,
  XCircle,
} from 'lucide-react';
import { LESSON_STATIONS } from '../data/mockPlatform';
import { EssayItem, Lesson, LessonAttachment, Question, Unit } from '../types';
import { ClassroomOverlay } from './ClassroomOverlay';
import { FormulaSheetDrawer, ScratchpadDrawer } from './Drawers';
import { InteractiveReflectionLab } from './InteractiveReflectionLab';
import { MathExpr, MathSafeText } from './MathText';

interface LessonViewProps {
  unit: Unit;
  lesson: Lesson;
  station: number;
  attachments: LessonAttachment[];
  essayItems: EssayItem[];
  unitQuestions: Question[];
  isCompleted: boolean;
  onBack: () => void;
  onSwitchLesson: (lessonId: string) => void;
  onChangeStation: (station: number) => void;
  onCompleteLesson: () => void;
  onLabInteract: () => void;
  onStartUnitQuiz: (mode: 'practice' | 'exam', customTitle?: string) => void;
  onToast: (msg: string) => void;
}

export const LessonView: React.FC<LessonViewProps> = ({
  unit,
  lesson,
  station,
  attachments,
  essayItems,
  unitQuestions,
  isCompleted,
  onBack,
  onSwitchLesson,
  onChangeStation,
  onCompleteLesson,
  onLabInteract,
  onStartUnitQuiz,
  onToast,
}) => {
  const [unitTab, setUnitTab] = useState<'lesson' | 'laws' | 'essay' | 'models'>('lesson');
  const [tryAnswers, setTryAnswers] = useState<Record<number, number>>({});
  const [revealedSteps, setRevealedSteps] = useState<Record<number, number>>({});
  const [revealedEssays, setRevealedEssays] = useState<Record<string, boolean>>({});
  const [showFormulas, setShowFormulas] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);
  const [showClassroom, setShowClassroom] = useState(false);

  useEffect(() => {
    setTryAnswers({});
    setRevealedSteps({});
    setUnitTab('lesson');
  }, [lesson.id]);

  const unitAttachments = attachments.filter((a) => a.unitId === unit.id);
  const unitEssays = essayItems.filter((e) => e.unitId === unit.id);
  const tryBlocks = lesson.blocks.filter((b) => b.type === 'try' && b.tryCheck);
  const explainBlocks = lesson.blocks.filter((b) => b.type !== 'try');

  const renderTryCard = (blockIdx: number, prompt: string, options: string[], correctIdx: number, explanation: string) => {
    const picked = tryAnswers[blockIdx];
    const hasPicked = picked !== undefined;
    const isRight = picked === correctIdx;

    return (
      <div key={blockIdx} className="surface-card p-5 space-y-4">
        <div className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
          تحقّق سريع
        </div>
        <p className="text-base font-semibold leading-relaxed">
          <MathSafeText text={prompt} />
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {options.map((opt, oi) => {
            const chosen = picked === oi;
            let bg = 'var(--bg-canvas)';
            let border = 'var(--border-hair)';
            let color = 'var(--text-ink)';
            if (hasPicked && oi === correctIdx) {
              bg = 'var(--ok-soft)';
              border = 'var(--ok)';
              color = 'var(--ok)';
            } else if (chosen && !isRight) {
              bg = 'var(--bad-soft)';
              border = 'var(--bad)';
              color = 'var(--bad)';
            }
            return (
              <button
                key={oi}
                type="button"
                disabled={hasPicked}
                onClick={() => setTryAnswers((p) => ({ ...p, [blockIdx]: oi }))}
                className="min-h-[48px] px-4 rounded-xl text-sm font-medium text-right flex items-center justify-between gap-2 cursor-pointer transition-colors disabled:cursor-default"
                style={{ backgroundColor: bg, border: `1.5px solid ${border}`, color }}
              >
                <span className="math-expr">{opt}</span>
                {hasPicked && oi === correctIdx && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                {chosen && !isRight && <XCircle className="w-4 h-4 shrink-0" />}
              </button>
            );
          })}
        </div>
        {hasPicked && (
          <div
            className="rounded-xl p-3.5 text-sm leading-relaxed"
            style={{
              backgroundColor: isRight ? 'var(--ok-soft)' : 'var(--bad-soft)',
              color: 'var(--text-ink)',
            }}
          >
            <div className="font-bold mb-1" style={{ color: isRight ? 'var(--ok)' : 'var(--bad)' }}>
              {isRight ? 'إجابة صحيحة — ممتاز!' : 'ليست الإجابة الصحيحة، لنراجع السبب:'}
            </div>
            <p>
              <MathSafeText text={explanation} />
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 animate-view">
      {/* Compact top navigation bar inside lesson */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-ink)',
            border: '1px solid var(--border-hair)',
          }}
        >
          <ArrowRight className="w-4 h-4" />
          <span>الوحدات</span>
        </button>

        {/* Quick tools: Classroom mode, Formula sheet & Scratchpad */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowClassroom(true)}
            className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--accent-gold)',
              border: '1px solid var(--border-hair)',
            }}
          >
            <Presentation className="w-4 h-4" />
            <span className="hidden sm:inline">وضع العرض</span>
          </button>
          <button
            type="button"
            onClick={() => setShowFormulas(true)}
            className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--brand)',
              border: '1px solid var(--border-hair)',
            }}
          >
            <BookMarked className="w-4 h-4" />
            <span>القوانين</span>
          </button>
          <button
            type="button"
            onClick={() => setShowScratchpad(true)}
            className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-ink)',
              border: '1px solid var(--border-hair)',
            }}
          >
            <PenTool className="w-4 h-4" />
            <span>مسودة حل</span>
          </button>
        </div>
      </div>

      {/* Title & Clean Unit-level Tabs preserving every original unit capability */}
      <header className="space-y-3">
        <div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {unit.title} · {lesson.durationMin} دقيقة {isCompleted ? '· مكتمل' : ''}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-1">{lesson.title}</h1>
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-xl overflow-x-auto no-scrollbar"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
          role="tablist"
          aria-label="أقسام الوحدة"
        >
          {(
            [
              ['lesson', 'الدرس والرحلة'],
              ['laws', `القوانين (${unit.laws.length})`],
              ['essay', `تدريبات مقالية (${unitEssays.length})`],
              ['models', 'نماذج الاختبار'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={unitTab === id}
              onClick={() => setUnitTab(id)}
              className="flex-1 min-w-[90px] min-h-[40px] px-3 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all"
              style={
                unitTab === id
                  ? {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--brand)',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                    }
                  : { color: 'var(--text-muted)' }
              }
            >
              {label}
            </button>
          ))}
        </div>

        {unitTab === 'lesson' && (
          <div
            className="flex items-center gap-1 p-1 rounded-xl overflow-x-auto no-scrollbar"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-hair)' }}
            role="tablist"
            aria-label="محطات الدرس"
          >
            {LESSON_STATIONS.map((st, idx) => {
              const active = station === idx;
              return (
                <button
                  key={st.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangeStation(idx)}
                  className="flex-1 min-w-[68px] min-h-[38px] px-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-all"
                  style={
                    active
                      ? { backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }
                      : { color: 'var(--text-muted)' }
                  }
                >
                  <span className="tabular-nums ml-1 opacity-75">{idx + 1}.</span>
                  <span className="hidden sm:inline">{st.label}</span>
                  <span className="sm:hidden">{st.shortLabel}</span>
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Split 2-column desktop workspace (65% main content / 35% contextual summary & laws) */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.65fr_1fr] gap-5 items-start">
        {/* Main Tab Content */}
        <div className="space-y-4 min-w-0">
          {unitTab === 'laws' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {unit.laws.map((law, i) => (
                <article key={law.id} className="surface-card p-5 space-y-3">
                  <div className="text-sm font-bold">
                    {i + 1}. {law.name}
                  </div>
                  <MathExpr expr={law.formula} block />
                  {law.note && (
                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      {law.note}
                    </p>
                  )}
                  {law.example && (
                    <p className="text-xs">
                      <span className="font-semibold" style={{ color: 'var(--ok)' }}>مثال: </span>
                      <MathExpr expr={law.example} />
                    </p>
                  )}
                </article>
              ))}
            </div>
          )}

          {unitTab === 'essay' && (
            <section className="surface-card p-5 space-y-4">
              <div>
                <h2 className="text-xl font-bold">تدريبات مقالية للمراجعة</h2>
                <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                  حل المسألة في كراستك أو في مسودة الحل أولاً، ثم اضغط «اعرض الحل المقترح» لمقارنة خطواتك.
                </p>
              </div>
              {unitEssays.length === 0 ? (
                <p className="text-sm py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                  لا توجد مسائل مقالية مضافة لهذه الوحدة حالياً. يمكنك إضافتها من «لوحة المعلم ← المحتوى والأسئلة ← مسائل مقالية».
                </p>
              ) : (
                <div className="space-y-3">
                  {unitEssays.map((es, idx) => {
                    const openSol = Boolean(revealedEssays[es.id]);
                    return (
                      <article
                        key={es.id}
                        className="rounded-xl p-4 space-y-3"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          border: '1px solid var(--border-hair)',
                        }}
                      >
                        <div className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
                          مسألة {idx + 1}
                        </div>
                        <p className="text-sm sm:text-base font-semibold leading-relaxed">
                          <MathSafeText text={es.prompt} />
                        </p>
                        {es.math && <MathExpr expr={es.math} block />}
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedEssays((p) => ({ ...p, [es.id]: !p[es.id] }))
                          }
                          className="min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
                          style={{
                            backgroundColor: openSol ? 'var(--bg-surface)' : 'var(--brand)',
                            color: openSol ? 'var(--text-ink)' : 'var(--on-brand)',
                            border: openSol ? '1px solid var(--border-hair)' : 'none',
                          }}
                        >
                          {openSol ? 'أخفِ الحل المقترح' : 'اعرض الحل المقترح'}
                        </button>
                        {openSol && (
                          <div
                            className="rounded-xl p-3.5 text-sm leading-relaxed animate-view"
                            style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--text-ink)' }}
                          >
                            <span className="font-bold" style={{ color: 'var(--ok)' }}>الحل المقترح: </span>
                            <MathSafeText text={es.suggestedAnswer} />
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {unitTab === 'models' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="surface-card p-5 space-y-3">
                <div className="text-xs font-semibold" style={{ color: 'var(--ok)' }}>
                  تدريب تفاعلي
                </div>
                <h2 className="text-lg font-bold">نموذج التدريب الفوري</h2>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                  {unitQuestions.length} سؤالاً معتمداً مع شرح الخطوات بعد كل إجابة مباشرة.
                </p>
                <button
                  type="button"
                  onClick={() => onStartUnitQuiz('practice', `نموذج تدريب: ${unit.title}`)}
                  className="w-full min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                >
                  ابدأ التدريب
                </button>
              </div>
              <div className="surface-card p-5 space-y-3">
                <div className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
                  تقييم شامل
                </div>
                <h2 className="text-lg font-bold">نموذج اختبار الوحدة</h2>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
                  {unitQuestions.length} سؤالاً معتمداً في وضع الامتحان بدون كشف الإجابات قبل التسليم.
                </p>
                <button
                  type="button"
                  onClick={() => onStartUnitQuiz('exam', `اختبار وحدة: ${unit.title}`)}
                  className="w-full min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--brand)',
                    border: '1px solid var(--border-hair)',
                  }}
                >
                  ابدأ الامتحان
                </button>
              </div>
            </div>
          )}

          {unitTab === 'lesson' && (
            <>
              {station === 0 && (
                <section className="surface-card p-5 sm:p-7 space-y-5">
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
                      المحطة 1 من 5 · تمهيد
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold">ماذا ستتعلم في هذا الدرس؟</h2>
                  </div>

                  <ul className="space-y-3">
                    {lesson.goals.map((goal, i) => (
                      <li key={i} className="flex items-start gap-3 text-sm sm:text-base">
                        <span
                          className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold tabular-nums shrink-0 mt-0.5"
                          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--brand)' }}
                        >
                          {i + 1}
                        </span>
                        <span className="leading-relaxed">{goal}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="text-xs sm:text-sm pt-3" style={{ color: 'var(--text-muted)', borderTop: '1px solid var(--border-hair)' }}>
                    صُمّم الدرس في خطوات قصيرة ومريحة: نقرأ الفكرة، نجرّبها بأنفسنا، ثم نثبّتها بتدريب سريع واختبار قصير.
                  </p>
                </section>
              )}

              {station === 1 && (
                <div className="space-y-4">
                  {explainBlocks.map((block, i) => {
                    if (block.type === 'reflection_lab') {
                      return <InteractiveReflectionLab key={i} onInteract={onLabInteract} />;
                    }
                    return (
                      <article key={i} className="surface-card p-5 sm:p-6 space-y-3.5">
                        {block.title && (
                          <div className="space-y-1">
                            <div
                              className="text-xs font-semibold"
                              style={{
                                color:
                                  block.type === 'tip'
                                    ? 'var(--warn)'
                                    : block.type === 'example'
                                    ? 'var(--ok)'
                                    : 'var(--accent-gold)',
                              }}
                            >
                              {block.type === 'intro'
                                ? 'الفكرة الأساسية'
                                : block.type === 'concept'
                                ? 'القاعدة'
                                : block.type === 'example'
                                ? 'مثال محلول'
                                : 'ملاحظة مهمة'}
                            </div>
                            <h2 className="text-lg sm:text-xl font-bold">{block.title}</h2>
                          </div>
                        )}

                        {block.body && (
                          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-ink)' }}>
                            <MathSafeText text={block.body} />
                          </p>
                        )}

                        {block.math && <MathExpr expr={block.math} block />}

                        {block.steps && (() => {
                          const shown = revealedSteps[i] ?? 1;
                          const totalSteps = block.steps.length;
                          return (
                            <div className="space-y-3 pt-1">
                              <ol className="space-y-2">
                                {block.steps.slice(0, shown).map((step, si) => (
                                  <li
                                    key={si}
                                    className="flex items-start gap-2.5 text-sm leading-relaxed animate-view"
                                  >
                                    <span
                                      className="w-5 h-5 rounded-md flex items-center justify-center text-xs font-bold tabular-nums shrink-0 mt-0.5"
                                      style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
                                    >
                                      {si + 1}
                                    </span>
                                    <span>
                                      <MathSafeText text={step} />
                                    </span>
                                  </li>
                                ))}
                              </ol>
                              <div className="flex flex-wrap items-center gap-2">
                                {shown < totalSteps ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRevealedSteps((prev) => ({ ...prev, [i]: shown + 1 }))
                                      }
                                      className="min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer"
                                      style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                                    >
                                      أظهر الخطوة التالية ({shown}/{totalSteps})
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRevealedSteps((prev) => ({ ...prev, [i]: totalSteps }))
                                      }
                                      className="min-h-[38px] px-3 rounded-lg text-xs font-medium cursor-pointer"
                                      style={{
                                        backgroundColor: 'var(--bg-subtle)',
                                        color: 'var(--text-ink)',
                                      }}
                                    >
                                      إظهار الحل كاملاً
                                    </button>
                                  </>
                                ) : totalSteps > 1 ? (
                                  <button
                                    type="button"
                                    onClick={() => setRevealedSteps((prev) => ({ ...prev, [i]: 1 }))}
                                    className="min-h-[36px] px-3 rounded-lg text-xs font-medium cursor-pointer"
                                    style={{
                                      backgroundColor: 'var(--bg-subtle)',
                                      color: 'var(--text-muted)',
                                    }}
                                  >
                                    إعادة إخفاء الخطوات للتدريب
                                  </button>
                                ) : null}
                              </div>
                            </div>
                          );
                        })()}
                      </article>
                    );
                  })}
                </div>
              )}

              {station === 2 && (
                <div className="space-y-4">
                  {lesson.hasInteractiveLab && <InteractiveReflectionLab onInteract={onLabInteract} />}
                  {tryBlocks.length > 0 ? (
                    tryBlocks.map((b, i) =>
                      b.tryCheck
                        ? renderTryCard(
                            i,
                            b.tryCheck.prompt,
                            b.tryCheck.options,
                            b.tryCheck.correctIndex,
                            b.tryCheck.explanation
                          )
                        : null
                    )
                  ) : (
                    <div className="surface-card p-6 text-center space-y-2">
                      <h2 className="text-lg font-bold">جرّب باستخدام المسودة الرقمية</h2>
                      <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                        افتح مسودة الحل من الزر بالأعلى وحل المثال المحلول بخطواتك، ثم انتقل إلى التدريب المباشر.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {station === 3 && (
                <section className="surface-card p-6 sm:p-7 space-y-4">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold" style={{ color: 'var(--ok)' }}>
                      المحطة 4 من 5 · تدريب موجه
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold">وضع التدريب مع الشرح الفوري</h2>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      يضم {unitQuestions.length} أسئلة معتمدة مرتبطة بالوحدة. تظهر لك الإجابة الصحيحة وخطوات الحل بعد كل سؤال مباشرة دون ضغط وقت.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartUnitQuiz('practice')}
                    className="min-h-[48px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                    style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                  >
                    <span>ابدأ التدريب الآن</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                </section>
              )}

              {station === 4 && (
                <section className="surface-card p-6 sm:p-7 space-y-4">
                  <div className="space-y-1">
                    <div className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
                      المحطة 5 من 5 · اختبار قصير
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold">قيّم فهمك بوضع الامتحان</h2>
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                      لا تظهر الإجابات إلا بعد التسليم، مع إمكانية تخطي الأسئلة ومراجعتها قبل الإنهاء، وشريط سفلي مخفي على الهاتف للتركيز الكامل.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => onStartUnitQuiz('exam')}
                      className="min-h-[48px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                      style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                    >
                      <span>ابدأ الاختبار القصير</span>
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onCompleteLesson}
                      className="min-h-[48px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                      style={{
                        backgroundColor: isCompleted ? 'var(--ok-soft)' : 'var(--bg-subtle)',
                        color: isCompleted ? 'var(--ok)' : 'var(--text-ink)',
                        border: '1px solid var(--border-hair)',
                      }}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isCompleted ? 'الدرس مكتمل' : 'تحديد كمكتمل'}</span>
                    </button>
                  </div>
                </section>
              )}

              {/* Clean Prev / Next station controls */}
              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  disabled={station === 0}
                  onClick={() => onChangeStation(station - 1)}
                  className="min-h-[46px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-ink)',
                    border: '1px solid var(--border-hair)',
                  }}
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>السابق</span>
                </button>

                {station < LESSON_STATIONS.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => onChangeStation(station + 1)}
                    className="min-h-[46px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                  >
                    <span>التالي: {LESSON_STATIONS[station + 1].shortLabel}</span>
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onCompleteLesson}
                    className="min-h-[46px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{ backgroundColor: 'var(--ok)', color: '#ffffff' }}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>إنهاء الدرس</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Desktop Companion Rail: Key Formulas & Lesson Notes */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          {unit.lessons.length > 1 && (
            <div className="surface-card p-5 space-y-2.5">
              <h3 className="text-base font-bold">دروس الوحدة</h3>
              <div className="space-y-1.5">
                {unit.lessons.map((l, idx) => {
                  const active = l.id === lesson.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onSwitchLesson(l.id)}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl text-right text-xs sm:text-sm font-medium flex items-center gap-2 cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--brand)' : 'var(--bg-canvas)',
                        color: active ? 'var(--on-brand)' : 'var(--text-ink)',
                        border: active ? '1px solid var(--brand)' : '1px solid var(--border-hair)',
                      }}
                    >
                      <span className="tabular-nums opacity-75">{idx + 1}.</span>
                      <span className="truncate">{l.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="surface-card p-5 space-y-3">
            <h3 className="text-base font-bold">ملخص قوانين الوحدة</h3>
            <div className="space-y-3">
              {unit.laws.slice(0, 3).map((law) => (
                <div
                  key={law.id}
                  className="pb-3 space-y-1.5 last:pb-0"
                  style={{ borderBottom: '1px solid var(--border-hair)' }}
                >
                  <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    {law.name}
                  </div>
                  <div className="text-sm font-semibold" style={{ color: 'var(--brand)' }}>
                    <MathExpr expr={law.formula} />
                  </div>
                </div>
              ))}
            </div>
            {unit.laws.length > 0 && (
              <button
                type="button"
                onClick={() => setShowFormulas(true)}
                className="w-full min-h-[40px] rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--brand)' }}
              >
                عرض كل القوانين والأمثلة ({unit.laws.length})
              </button>
            )}
          </div>

          {unitAttachments.length > 0 && (
            <div className="surface-card p-5 space-y-2.5">
              <h3 className="text-base font-bold">مذكرة الدرس</h3>
              {unitAttachments.map((att) => (
                <button
                  key={att.id}
                  type="button"
                  onClick={() =>
                    onToast(`في النسخة المتصلة يفتح الملف: «${att.title}» (${att.sizeLabel}).`)
                  }
                  className="w-full p-3 rounded-xl flex items-center gap-3 text-right cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    border: '1px solid var(--border-hair)',
                  }}
                >
                  <FileText className="w-4.5 h-4.5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{att.title}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {att.fileType} · {att.sizeLabel}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </aside>
      </div>

      <FormulaSheetDrawer
        open={showFormulas}
        onClose={() => setShowFormulas(false)}
        unitTitle={unit.title}
        laws={unit.laws}
      />
      <ScratchpadDrawer open={showScratchpad} onClose={() => setShowScratchpad(false)} />
      <ClassroomOverlay
        open={showClassroom}
        unit={unit}
        lesson={lesson}
        onClose={() => setShowClassroom(false)}
      />
    </div>
  );
};
