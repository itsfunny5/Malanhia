import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronLeft,
  Clock,
  FileText,
  FlaskConical,
  Info,
  ListChecks,
  PenTool,
  Play,
  Scale,
  Video,
} from 'lucide-react';
import { RichMathText, SvgMedia } from '../../components/math';
import { resolveMediaSrc } from '../dataLoader';
import type {
  FullEssay,
  FullLesson,
  FullQuestion,
  FullUnit,
  LessonBlock,
  MediaAssetEntry,
} from '../types';
import { BoxPlotChart, RichTable, ScatterChart } from './RichTable';

export interface LessonReaderProps {
  gradeName: string;
  unit: FullUnit;
  unitQuestions: FullQuestion[];
  unitEssays: FullEssay[];
  mediaMap: Map<string, MediaAssetEntry>;
  initialLessonId?: string;
  completedLessons: Record<string, string>;
  includePendingInStudent: boolean;
  onBack: () => void;
  onMarkLessonComplete: (lessonId: string) => void;
  onVisitLesson: (lesson: FullLesson) => void;
  onStartQuiz: (questions: FullQuestion[], mode: 'practice' | 'exam' | 'model', title: string) => void;
  onOpenScratchpad?: (boardKey: string, title: string) => void;
}

type UnitTab = 'lessons' | 'laws' | 'examples' | 'models' | 'essays';

const CALC_LABELS: Record<string, string> = {
  pearson: 'حاسبة معامل ارتباط بيرسون (r)',
  spearman: 'حاسبة معامل ارتباط سبيرمان (رتب)',
  regress: 'حاسبة معادلة خط الانحدار',
  stem: 'مولّد مخطط الساق والأوراق',
  quart: 'حاسبة الربيعات والمدى الربيعي',
  grouped: 'حاسبة الوسط والانحراف المعياري للبيانات المبوبة',
  prob2: 'حاسبة الاحتمال الشرطي والاستقلال',
  disc: 'حاسبة المتغير العشوائي المتقطع والتوقع والتباين',
  geom: 'حاسبة التوزيع الهندسي',
  binom: 'حاسبة توزيع ذي الحدين',
  norm: 'حاسبة التوزيع الطبيعي القياسي (Z)',
  ci: 'حاسبة فترات الثقة',
};

const TryBlockWidget: React.FC<{ block: Extract<LessonBlock, { t: 'try' }> }> = ({ block }) => {
  const [selected, setSelected] = useState<number | null>(null);
  const answered = selected !== null;
  const isCorrect = selected === block.ans;

  return (
    <div className="my-4 rounded-xl border border-[var(--accent-gold)]/40 bg-[var(--accent-gold-soft)]/35 p-4">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[var(--accent-gold)]">
        <FlaskConical className="h-3.5 w-3.5" />
        جرّب بنفسك
      </p>
      <div className="mb-3 text-sm font-medium leading-relaxed text-[var(--text-ink)]">
        <RichMathText text={block.q} />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {block.opts.map((opt, idx) => {
          let cls =
            'border-[var(--border-hair)] bg-[var(--bg-surface)] text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]';
          if (answered) {
            if (idx === block.ans) {
              cls = 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)] font-semibold';
            } else if (idx === selected) {
              cls = 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]';
            }
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelected(idx)}
              className={`rounded-lg border px-3 py-2 text-right text-sm transition ${cls}`}
            >
              <RichMathText text={opt} />
            </button>
          );
        })}
      </div>
      {answered && (
        <div
          className={`mt-3 rounded-lg px-3 py-2 text-xs leading-relaxed ${
            isCorrect
              ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
              : 'bg-[var(--bad-soft)] text-[var(--bad)]'
          }`}
        >
          <p className="font-bold">{isCorrect ? 'إجابة صحيحة!' : 'حاول مراجعة خطوات الحل:'}</p>
          {block.sol && (
            <div className="mt-1 text-[var(--text-ink)]">
              <RichMathText text={block.sol} />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const LessonReader: React.FC<LessonReaderProps> = ({
  gradeName,
  unit,
  unitQuestions,
  unitEssays,
  mediaMap,
  initialLessonId,
  completedLessons,
  includePendingInStudent,
  onBack,
  onMarkLessonComplete,
  onVisitLesson,
  onStartQuiz,
  onOpenScratchpad,
}) => {
  const hasLessons = unit.lessons.length > 0;
  const defaultTab: UnitTab = hasLessons
    ? 'lessons'
    : unit.laws.length > 0
      ? 'laws'
      : unit.examples.length > 0
        ? 'examples'
        : 'models';

  const [tab, setTab] = useState<UnitTab>(defaultTab);
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    initialLessonId && unit.lessons.some((l) => l.id === initialLessonId)
      ? initialLessonId
      : unit.lessons[0]?.id ?? ''
  );
  const [revealedEssays, setRevealedEssays] = useState<Record<string, boolean>>({});

  const activeLesson = useMemo(
    () => unit.lessons.find((l) => l.id === selectedLessonId) || unit.lessons[0] || null,
    [unit.lessons, selectedLessonId]
  );

  const visibleEssays = useMemo(
    () =>
      includePendingInStudent
        ? unitEssays
        : unitEssays.filter((e) => e.status === 'approved' || e.status === 'pending'),
    [includePendingInStudent, unitEssays]
  );

  const approvedQuestions = useMemo(
    () => unitQuestions.filter((q) => q.status === 'approved'),
    [unitQuestions]
  );

  const playableQuestions = useMemo(
    () => (includePendingInStudent ? unitQuestions : approvedQuestions.length > 0 ? approvedQuestions : unitQuestions),
    [includePendingInStudent, approvedQuestions, unitQuestions]
  );

  const questionsById = useMemo(() => {
    const map = new Map<string, FullQuestion>();
    for (const q of unitQuestions) map.set(q.id, q);
    return map;
  }, [unitQuestions]);

  const handleSelectLesson = (lesson: FullLesson) => {
    setSelectedLessonId(lesson.id);
    onVisitLesson(lesson);
  };

  const activeLessonIndex = activeLesson
    ? unit.lessons.findIndex((l) => l.id === activeLesson.id)
    : -1;
  const nextLesson =
    activeLessonIndex >= 0 && activeLessonIndex + 1 < unit.lessons.length
      ? unit.lessons[activeLessonIndex + 1]
      : null;

  const renderLessonBlock = (block: LessonBlock, idx: number) => {
    switch (block.t) {
      case 'h':
        return (
          <h4 key={idx} className="mt-5 mb-2 text-base font-bold text-[var(--brand)] sm:text-lg">
            <RichMathText text={block.x} />
          </h4>
        );
      case 'p':
        return (
          <div key={idx} className="my-2 text-sm leading-8 text-[var(--text-ink)] sm:text-[15px]">
            <RichMathText text={block.x} />
          </div>
        );
      case 'def':
        return (
          <div
            key={idx}
            className="my-3 rounded-xl border-r-4 border-[var(--brand)] bg-[var(--bg-subtle)] px-4 py-3 text-sm leading-7 text-[var(--text-ink)]"
          >
            <span className="mb-1 block text-xs font-bold text-[var(--brand)]">تعريف</span>
            <RichMathText text={block.x} />
          </div>
        );
      case 'note':
        return (
          <div
            key={idx}
            className="my-3 flex items-start gap-2.5 rounded-xl border border-[var(--warn)]/35 bg-[var(--warn-soft)] px-4 py-3 text-sm leading-7 text-[var(--text-ink)]"
          >
            <Info className="mt-1 h-4 w-4 shrink-0 text-[var(--warn)]" />
            <div>
              <RichMathText text={block.x} />
            </div>
          </div>
        );
      case 'law': {
        const law = unit.laws[block.i];
        if (!law) return null;
        return (
          <div
            key={idx}
            className="my-3 rounded-xl border border-[var(--brand)]/25 bg-[var(--bg-surface)] p-4 shadow-sm"
          >
            <p className="text-xs font-bold text-[var(--brand)]">
              <Scale className="ml-1 inline h-3.5 w-3.5" />
              {law.name}
            </p>
            {law.formula && (
              <div className="math-katex-framed mt-2 overflow-x-auto">
                <RichMathText text={`$$${law.formula}$$`} />
              </div>
            )}
            {law.note && (
              <div className="mt-2 text-xs leading-6 text-[var(--text-muted)]">
                <RichMathText text={law.note} />
              </div>
            )}
          </div>
        );
      }
      case 'ex': {
        const imgSrc = resolveMediaSrc(block.img, mediaMap);
        return (
          <div
            key={idx}
            className="my-4 rounded-xl border border-[var(--border-hair)] bg-[var(--bg-surface)] p-4"
          >
            <p className="mb-2 text-xs font-bold text-[var(--brand)]">
              {block.title || 'مثال محلول'}
            </p>
            <div className="text-sm font-medium leading-7 text-[var(--text-ink)]">
              <RichMathText text={block.q} />
            </div>
            {imgSrc && (
              <div className="mt-3">
                <SvgMedia src={imgSrc} alt={block.title || 'شكل المثال'} caption={block.title} />
              </div>
            )}
            {block.steps && block.steps.length > 0 && (
              <ol className="mt-3 space-y-2 border-t border-[var(--border-hair)] pt-3">
                {block.steps.map((st, sIdx) => (
                  <li key={sIdx} className="flex gap-2.5 text-sm leading-7">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[11px] font-bold tabular-nums text-[var(--brand)]">
                      {sIdx + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      {st.x && (
                        <div>
                          <RichMathText text={st.x} />
                        </div>
                      )}
                      {st.m && (
                        <div className="overflow-x-auto rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5">
                          <RichMathText text={`$${st.m}$`} />
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {block.ans && (
              <div className="mt-3 rounded-lg bg-[var(--ok-soft)] px-3 py-2 text-sm font-medium text-[var(--ok)]">
                <RichMathText text={block.ans} />
              </div>
            )}
          </div>
        );
      }
      case 'try':
        return <TryBlockWidget key={idx} block={block} />;
      case 'fig': {
        const src = resolveMediaSrc(block.k, mediaMap);
        if (!src) {
          return (
            <div
              key={idx}
              className="my-3 rounded-xl border border-dashed border-[var(--border-hair)] bg-[var(--bg-subtle)] p-4 text-center text-xs text-[var(--text-muted)]"
            >
              الشكل ({block.k}) غير متاح في الأصول المصدرة.
            </div>
          );
        }
        return (
          <div key={idx} className="my-4">
            <SvgMedia src={src} alt={block.title || block.k} caption={block.title} />
          </div>
        );
      }
      case 'scat':
        return (
          <ScatterChart
            key={idx}
            pts={block.pts}
            title={block.title}
            xl={block.xl}
            yl={block.yl}
          />
        );
      case 'box':
        return (
          <BoxPlotChart
            key={idx}
            list={block.list}
            step={block.step}
            lab={block.lab}
            title={block.title}
          />
        );
      case 'stem':
        return <RichTable key={idx} tbl={block.tbl} title={block.title} />;
      case 'video':
        return (
          <div
            key={idx}
            className="my-3 flex items-center gap-3 rounded-xl border border-dashed border-[var(--border-hair)] bg-[var(--bg-subtle)] p-4 text-sm text-[var(--text-muted)]"
          >
            <Video className="h-5 w-5 shrink-0 text-[var(--brand)]" />
            <div>
              <p className="font-semibold text-[var(--text-ink)]">عنصر فيديو تعليمي (قيد الإضافة)</p>
              <p className="text-xs">{block.x}</p>
            </div>
          </div>
        );
      case 'calc':
        return (
          <div
            key={idx}
            className="my-3 flex items-center gap-3 rounded-xl border border-[var(--border-hair)] bg-[var(--bg-subtle)] p-4 text-sm"
          >
            <Calculator className="h-5 w-5 shrink-0 text-[var(--accent-gold)]" />
            <div>
              <p className="font-semibold text-[var(--text-ink)]">
                {CALC_LABELS[block.k] || `أداة حاسبة تفاعلية (${block.k})`}
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                أداة مساندة مذكورة في المصدر الأصلي بالمفتاح <code dir="ltr">{block.k}</code> — سيتم ربطها بواجهة تفاعلية لاحقًا.
              </p>
            </div>
          </div>
        );
      case 'end':
        return (
          <div
            key={idx}
            className="mt-5 rounded-xl bg-[var(--ok-soft)] px-4 py-3 text-sm font-medium text-[var(--ok)]"
          >
            <RichMathText text={block.x} />
          </div>
        );
      default:
        return null;
    }
  };

  const tabs: Array<{ id: UnitTab; label: string; count: number }> = [
    ...(hasLessons ? [{ id: 'lessons' as UnitTab, label: 'الدروس والشرح', count: unit.lessons.length }] : []),
    { id: 'laws', label: 'القوانين', count: unit.laws.length },
    { id: 'examples', label: 'الأمثلة', count: unit.examples.length },
    { id: 'models', label: 'النماذج', count: unit.models.length },
    { id: 'essays', label: 'الأسئلة المقالية', count: visibleEssays.length },
  ];

  return (
    <div className="animate-view space-y-5">
      {/* Breadcrumb & Header */}
      <div className="surface-card p-5">
        <button
          type="button"
          onClick={onBack}
          className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)] hover:underline"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          <span>العودة إلى {gradeName}</span>
        </button>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs text-[var(--text-muted)]">
              {unit.groupTitle}
              {unit.pages ? ` • ${unit.pages}` : ''}
            </p>
            <h2 className="mt-1 text-xl font-bold text-[var(--text-ink)] sm:text-2xl">
              {unit.title}
            </h2>
            {!hasLessons && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[var(--warn-soft)] px-2.5 py-1 text-xs font-medium text-[var(--warn)]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                لا توجد دروس شرح متداخلة في المصدر لهذه الوحدة — يمكنك دراسة القوانين والأمثلة وحل التدريبات.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={playableQuestions.length === 0}
              onClick={() =>
                onStartQuiz(
                  playableQuestions.slice(0, Math.min(15, playableQuestions.length)),
                  'practice',
                  `تدريب: ${unit.title}`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--on-brand)] transition hover:bg-[var(--brand-hover)] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>تدريب فوري</span>
            </button>
            <button
              type="button"
              disabled={playableQuestions.length === 0}
              onClick={() =>
                onStartQuiz(
                  playableQuestions.slice(0, Math.min(20, playableQuestions.length)),
                  'exam',
                  `اختبار: ${unit.title}`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] transition hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <ListChecks className="h-3.5 w-3.5" />
              <span>اختبار مؤقت</span>
            </button>
            {onOpenScratchpad && (
              <button
                type="button"
                onClick={() =>
                  onOpenScratchpad(
                    activeLesson ? `lesson_${activeLesson.id}` : `unit_${unit.id}`,
                    activeLesson ? `${unit.title} — ${activeLesson.title}` : unit.title
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--brand)]/35 bg-[var(--bg-subtle)] px-4 py-2 text-xs font-semibold text-[var(--brand)] transition hover:bg-[var(--brand)] hover:text-[var(--on-brand)]"
              >
                <PenTool className="h-3.5 w-3.5" />
                <span>مسودة الحل</span>
              </button>
            )}
          </div>
        </div>

        {/* Unit Tabs */}
        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto border-t border-[var(--border-hair)] pt-3">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === item.id
                  ? 'bg-[var(--brand)] text-[var(--on-brand)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-ink)] hover:bg-[var(--border-hair)]'
              }`}
            >
              <span>{item.label}</span>
              <span className="tabular-nums opacity-80">({item.count})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Lessons Tab */}
      {tab === 'lessons' && hasLessons && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <aside className="surface-card h-fit p-3 lg:sticky lg:top-20">
            <h3 className="mb-2 px-2 text-xs font-bold text-[var(--text-muted)]">قائمة الدروس</h3>
            <nav className="space-y-1">
              {unit.lessons.map((lesson, i) => {
                const isActive = activeLesson?.id === lesson.id;
                const isDone = Boolean(completedLessons[lesson.id]);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => handleSelectLesson(lesson)}
                    className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-right text-xs transition sm:text-sm ${
                      isActive
                        ? 'bg-[var(--brand)] font-semibold text-[var(--on-brand)]'
                        : 'text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          isActive ? 'text-[var(--on-brand)]' : 'text-[var(--ok)]'
                        }`}
                      />
                    ) : (
                      <span className="mt-0.5 w-4 shrink-0 text-center text-[11px] tabular-nums opacity-75">
                        {i + 1}
                      </span>
                    )}
                    <span className="min-w-0 flex-1 leading-snug">{lesson.title}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <article className="surface-card p-5 sm:p-6 lg:col-span-3">
            {activeLesson && (
              <>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hair)] pb-3">
                  <div>
                    <p className="text-[11px] text-[var(--text-muted)]" dir="ltr">
                      ID: {activeLesson.id}
                    </p>
                    <h3 className="text-lg font-bold text-[var(--text-ink)] sm:text-xl">
                      {activeLesson.title}
                    </h3>
                  </div>
                  {completedLessons[activeLesson.id] && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--ok-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--ok)]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      مكتمل
                    </span>
                  )}
                </div>

                <div>{activeLesson.blocks.map((block, i) => renderLessonBlock(block, i))}</div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hair)] pt-4">
                  <button
                    type="button"
                    onClick={() => onMarkLessonComplete(activeLesson.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                      completedLessons[activeLesson.id]
                        ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                        : 'bg-[var(--brand)] text-[var(--on-brand)] hover:bg-[var(--brand-hover)]'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>
                      {completedLessons[activeLesson.id]
                        ? 'تم إنهاء هذا الدرس'
                        : 'تحديد الدرس كمكتمل (+15 نقطة)'}
                    </span>
                  </button>

                  {nextLesson && (
                    <button
                      type="button"
                      onClick={() => handleSelectLesson(nextLesson)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-4 py-2.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
                    >
                      <span>الدرس التالي: {nextLesson.title}</span>
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </>
            )}
          </article>
        </div>
      )}

      {/* Laws Tab */}
      {tab === 'laws' && (
        <div className="space-y-3">
          {unit.laws.length === 0 ? (
            <div className="surface-card p-8 text-center text-sm text-[var(--text-muted)]">
              لا توجد قوانين مسجلة لهذه الوحدة في المصدر.
            </div>
          ) : (
            unit.laws.map((law) => (
              <div key={law.id} className="surface-card p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[var(--text-ink)] sm:text-base">{law.name}</h4>
                  {law.src && (
                    <span className="text-[11px] text-[var(--text-muted)]">{law.src}</span>
                  )}
                </div>
                {law.formula && (
                  <div className="math-katex-framed mt-3 overflow-x-auto">
                    <RichMathText text={`$$${law.formula}$$`} />
                  </div>
                )}
                {law.note && (
                  <div className="mt-2.5 text-sm leading-7 text-[var(--text-muted)]">
                    <RichMathText text={law.note} />
                  </div>
                )}
                {law.example && (
                  <div className="mt-2 rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs leading-6 text-[var(--text-ink)]">
                    <span className="ml-1 font-bold text-[var(--brand)]">مثال:</span>
                    <RichMathText text={law.example} />
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Examples Tab */}
      {tab === 'examples' && (
        <div className="space-y-3">
          {unit.examples.length === 0 ? (
            <div className="surface-card p-8 text-center text-sm text-[var(--text-muted)]">
              لا توجد أمثلة إضافية منفصلة لهذه الوحدة في المصدر الأصلي.
            </div>
          ) : (
            unit.examples.map((ex, i) => (
              <div key={ex.id} className="surface-card p-4 sm:p-5">
                <div className="mb-2 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <span className="font-bold text-[var(--brand)]">مثال {i + 1}</span>
                  <span>{ex.src || ex.id}</span>
                </div>
                <div className="text-sm font-medium leading-7 text-[var(--text-ink)]">
                  <RichMathText text={ex.prompt} />
                </div>
                {ex.answer && (
                  <div className="mt-3 rounded-xl bg-[var(--ok-soft)] px-4 py-3 text-sm leading-7 text-[var(--text-ink)]">
                    <span className="mb-1 block text-xs font-bold text-[var(--ok)]">الحل</span>
                    <RichMathText text={ex.answer} />
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Models Tab */}
      {tab === 'models' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {unit.models.length === 0 ? (
            <div className="surface-card p-8 text-center text-sm text-[var(--text-muted)] sm:col-span-2 lg:col-span-3">
              لا توجد نماذج اختبار جاهزة لهذه الوحدة.
            </div>
          ) : (
            unit.models.map((model) => {
              const modelQuestions = model.questionIds
                .map((id) => questionsById.get(id))
                .filter((q): q is FullQuestion => Boolean(q));
              return (
                <div key={model.id} className="surface-card flex flex-col justify-between gap-3 p-4">
                  <div>
                    <h4 className="text-sm font-bold text-[var(--text-ink)]">{model.name}</h4>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-muted)] tabular-nums">
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>{modelQuestions.length} سؤال اختيار من متعدد</span>
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={modelQuestions.length === 0}
                      onClick={() =>
                        onStartQuiz(modelQuestions, 'model', `${unit.title} — ${model.name}`)
                      }
                      className="flex-1 rounded-lg bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[var(--on-brand)] hover:bg-[var(--brand-hover)] disabled:opacity-50"
                    >
                      ابدأ النموذج
                    </button>
                    <button
                      type="button"
                      disabled={modelQuestions.length === 0}
                      onClick={() =>
                        onStartQuiz(modelQuestions, 'exam', `اختبار ${model.name} — ${unit.title}`)
                      }
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-hair)] px-3 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] disabled:opacity-50"
                    >
                      <Clock className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Essays Tab */}
      {tab === 'essays' && (
        <div className="space-y-3">
          {visibleEssays.length === 0 ? (
            <div className="surface-card p-8 text-center text-sm text-[var(--text-muted)]">
              لا توجد أسئلة مقالية مسجلة لهذه الوحدة.
            </div>
          ) : (
            visibleEssays.map((essay) => {
              const revealed = Boolean(revealedEssays[essay.id]);
              const isEmptyAnswer = !essay.suggestedAnswer || !essay.suggestedAnswer.trim();
              return (
                <article key={essay.id} className="surface-card p-4 sm:p-5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-bold text-[var(--brand)]">
                        <FileText className="h-3.5 w-3.5" />
                        {essay.kind || 'سؤال مقالي'}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          essay.status === 'approved'
                            ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                            : 'bg-[var(--warn-soft)] text-[var(--warn)]'
                        }`}
                      >
                        {essay.status === 'approved' ? 'معتمد' : 'قيد المراجعة (pending)'}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)]" dir="ltr">
                      {essay.id}
                    </span>
                  </div>

                  <div className="text-sm font-medium leading-7 text-[var(--text-ink)]">
                    <RichMathText text={essay.prompt} />
                  </div>

                  {essay.tbl && <RichTable tbl={essay.tbl} />}

                  {essay.imgKeys && essay.imgKeys.length > 0 && (
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {essay.imgKeys.map((key) => {
                        const src = resolveMediaSrc(key, mediaMap);
                        return src ? (
                          <SvgMedia key={key} src={src} alt={`شكل السؤال ${essay.id}`} />
                        ) : null;
                      })}
                    </div>
                  )}

                  {essay.reviewNotes && essay.reviewNotes.length > 0 && (
                    <div className="mt-3 rounded-lg bg-[var(--warn-soft)] px-3 py-2 text-xs text-[var(--warn)]">
                      ملاحظة مراجعة المصدر: {essay.reviewNotes.join(' — ')}
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedEssays((prev) => ({ ...prev, [essay.id]: !prev[essay.id] }))
                      }
                      className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
                    >
                      {revealed ? 'إخفاء الحل المقترح' : 'عرض الحل المقترح'}
                    </button>
                    {onOpenScratchpad && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenScratchpad(`essay_${essay.id}`, `مسودة السؤال المقالي (${essay.id})`)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--brand)]/30 bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--brand)] hover:text-[var(--on-brand)]"
                      >
                        <PenTool className="h-3.5 w-3.5" />
                        <span>حل في المسودة</span>
                      </button>
                    )}
                  </div>

                  {revealed && (
                    <div className="mt-3 rounded-xl bg-[var(--bg-subtle)] px-4 py-3 text-sm leading-7 text-[var(--text-ink)]">
                      {isEmptyAnswer ? (
                        <p className="text-xs font-medium text-[var(--warn)]">
                          الإجابة المقترحة غير متوفرة في المصدر الأصلي وتحتاج إضافة/حل المعلم.
                        </p>
                      ) : (
                        <RichMathText text={essay.suggestedAnswer} />
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
