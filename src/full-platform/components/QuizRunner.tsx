import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  PenTool,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { RichMathText, SvgMedia } from '../../components/math';
import { resolveMediaSrc } from '../dataLoader';
import type { AttemptRecord, FullQuestion, MediaAssetEntry } from '../types';
import { RichTable } from './RichTable';

export interface QuizRunnerProps {
  title: string;
  mode: 'practice' | 'exam' | 'weak_skills' | 'model';
  gradeId: string;
  gradeName: string;
  unitId: string;
  unitTitle: string;
  studentCode: string;
  studentName: string;
  questions: FullQuestion[];
  examMinutes: number;
  passThreshold: number;
  mediaMap: Map<string, MediaAssetEntry>;
  onFinish: (attempt: AttemptRecord) => void;
  onExit: () => void;
  onOpenScratchpad?: (boardKey: string, title: string) => void;
}

const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ'];

export const QuizRunner: React.FC<QuizRunnerProps> = ({
  title,
  mode,
  gradeId,
  gradeName,
  unitId,
  unitTitle,
  studentCode,
  studentName,
  questions,
  examMinutes,
  passThreshold,
  mediaMap,
  onFinish,
  onExit,
  onOpenScratchpad,
}) => {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [remainingSec, setRemainingSec] = useState(mode === 'exam' ? examMinutes * 60 : 0);
  const startTimeRef = useRef<number>(Date.now());
  const finishedRef = useRef(false);

  const current = questions[idx];
  const isPractice = mode === 'practice' || mode === 'weak_skills' || mode === 'model';

  const submitAttempt = (finalAnswers: Record<string, number>) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const score = questions.reduce(
      (sum, q) => sum + (finalAnswers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    const total = questions.length;
    const percent = total > 0 ? Math.round((score / total) * 100) : 0;
    const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));

    const attempt: AttemptRecord = {
      id: `att_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentCode,
      studentName,
      gradeId,
      gradeName,
      unitId,
      unitTitle,
      mode,
      title,
      score,
      total,
      percent,
      passed: percent >= passThreshold,
      durationSec,
      completedAt: new Date().toISOString(),
      answers: { ...finalAnswers },
      questionIds: questions.map((q) => q.id),
    };
    setSubmitted(true);
    onFinish(attempt);
  };

  useEffect(() => {
    if (mode !== 'exam' || submitted) return;
    const timer = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          submitAttempt(answers);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, submitted, answers]);

  const stats = useMemo(() => {
    const score = questions.reduce(
      (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
      0
    );
    const answeredCount = Object.keys(answers).length;
    const percent = questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
    return { score, answeredCount, percent };
  }, [answers, questions]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (questions.length === 0) {
    return (
      <div className="surface-card p-8 text-center">
        <p className="text-sm text-[var(--text-muted)]">لا توجد أسئلة متاحة لهذا الاختبار حاليًا.</p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--on-brand)]"
        >
          العودة
        </button>
      </div>
    );
  }

  if (submitted) {
    const passed = stats.percent >= passThreshold;
    return (
      <div className="animate-view space-y-5">
        <div className="surface-card p-6 text-center">
          <div
            className={`mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl ${
              passed
                ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                : 'bg-[var(--bad-soft)] text-[var(--bad)]'
            }`}
          >
            {passed ? <CheckCircle2 className="h-8 w-8" /> : <XCircle className="h-8 w-8" />}
          </div>
          <h2 className="text-xl font-bold text-[var(--text-ink)]">
            {passed ? 'أحسنت! تم اجتياز المحاولة' : 'محاولة جيدة — راجع الأخطاء وجرّب مجددًا'}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-muted)]">{title}</p>

          <div className="mx-auto mt-5 grid max-w-md grid-cols-3 gap-3">
            <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-muted)]">النتيجة</p>
              <p className="text-lg font-bold tabular-nums text-[var(--text-ink)]">
                {stats.score} / {questions.length}
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-muted)]">النسبة</p>
              <p
                className={`text-lg font-bold tabular-nums ${
                  passed ? 'text-[var(--ok)]' : 'text-[var(--bad)]'
                }`}
              >
                {stats.percent}%
              </p>
            </div>
            <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
              <p className="text-[11px] text-[var(--text-muted)]">النجاح من</p>
              <p className="text-lg font-bold tabular-nums text-[var(--text-ink)]">
                {passThreshold}%
              </p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={onExit}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-xs font-semibold text-[var(--on-brand)] hover:bg-[var(--brand-hover)]"
            >
              <ArrowRight className="h-4 w-4" />
              <span>العودة للوحدة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                finishedRef.current = false;
                startTimeRef.current = Date.now();
                setAnswers({});
                setFlagged({});
                setIdx(0);
                setRemainingSec(mode === 'exam' ? examMinutes * 60 : 0);
                setSubmitted(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-5 py-2.5 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>إعادة المحاولة</span>
            </button>
          </div>
        </div>

        {/* Review List */}
        <div className="space-y-3">
          <h3 className="text-base font-bold text-[var(--text-ink)]">مراجعة الإجابات والحلول</h3>
          {questions.map((q, qIdx) => {
            const chosen = answers[q.id];
            const ok = chosen === q.correctIndex;
            return (
              <div key={q.id} className="surface-card p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[var(--brand)]">
                    سؤال {qIdx + 1} • {q.skill || 'عام'}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-semibold ${
                      ok
                        ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                        : 'bg-[var(--bad-soft)] text-[var(--bad)]'
                    }`}
                  >
                    {ok ? 'إجابة صحيحة' : chosen === undefined ? 'لم يُجب' : 'إجابة غير صحيحة'}
                  </span>
                </div>
                <div className="text-sm font-medium leading-7 text-[var(--text-ink)]">
                  <RichMathText text={q.text} />
                </div>
                {q.tbl && <RichTable tbl={q.tbl} />}
                <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {q.options.map((opt, oIdx) => {
                    let cls = 'border-[var(--border-hair)] bg-[var(--bg-canvas)]';
                    if (oIdx === q.correctIndex) {
                      cls = 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)] font-semibold';
                    } else if (oIdx === chosen) {
                      cls = 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]';
                    }
                    return (
                      <div key={oIdx} className={`rounded-lg border px-3 py-2 text-xs ${cls}`}>
                        <span className="ml-1 font-bold">{OPTION_LETTERS[oIdx] || oIdx + 1}.</span>
                        <RichMathText text={opt} />
                      </div>
                    );
                  })}
                </div>
                {q.solution && (
                  <div className="mt-2.5 rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs leading-6 text-[var(--text-ink)]">
                    <span className="ml-1 font-bold text-[var(--brand)]">الشرح:</span>
                    <RichMathText text={q.solution} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const chosenCurrent = answers[current.id];
  const showInstantFeedback = isPractice && chosenCurrent !== undefined;
  const isFlagged = Boolean(flagged[current.id]);

  return (
    <div className="animate-view space-y-4">
      {/* Top Quiz Header */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--brand)]"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>خروج</span>
          </button>
          <h2 className="truncate text-sm font-bold text-[var(--text-ink)] sm:text-base">{title}</h2>
        </div>

        <div className="flex items-center gap-2">
          {onOpenScratchpad && (
            <button
              type="button"
              onClick={() =>
                onOpenScratchpad(`q_${current.id}`, `مسودة سؤال ${idx + 1} (${current.id})`)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--brand)]/35 bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)] transition hover:bg-[var(--brand)] hover:text-[var(--on-brand)]"
            >
              <PenTool className="h-3.5 w-3.5" />
              <span>مسودة حل</span>
            </button>
          )}
          {mode === 'exam' && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold tabular-nums ${
                remainingSec < 120
                  ? 'bg-[var(--bad-soft)] text-[var(--bad)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-ink)]'
              }`}
              dir="ltr"
            >
              <Clock className="h-3.5 w-3.5" />
              {formatTimer(remainingSec)}
            </span>
          )}
          <span className="rounded-lg bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold tabular-nums text-[var(--text-ink)]">
            {idx + 1} / {questions.length}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        {/* Question Area */}
        <section className="surface-card p-5 sm:p-6 lg:col-span-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-semibold text-[var(--brand)]">
                {current.skill || 'مهارة عامة'}
              </span>
              {current.status === 'pending' && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[var(--warn-soft)] px-2 py-0.5 font-semibold text-[var(--warn)]">
                  <AlertTriangle className="h-3 w-3" />
                  قيد المراجعة
                </span>
              )}
              <span className="text-[11px] text-[var(--text-muted)]" dir="ltr">
                {current.id}
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                setFlagged((prev) => ({ ...prev, [current.id]: !prev[current.id] }))
              }
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                isFlagged
                  ? 'border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]'
                  : 'border-[var(--border-hair)] text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              <Flag className="h-3 w-3" />
              <span>{isFlagged ? 'مميز للمراجعة' : 'تمييز السؤال'}</span>
            </button>
          </div>

          <div className="text-base font-medium leading-8 text-[var(--text-ink)]">
            <RichMathText text={current.text} />
          </div>

          {current.tbl && <RichTable tbl={current.tbl} />}

          {current.imgKeys && current.imgKeys.length > 0 && (
            <div className="my-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {current.imgKeys.map((k) => {
                const src = resolveMediaSrc(k, mediaMap);
                return src ? <SvgMedia key={k} src={src} alt={`شكل السؤال ${current.id}`} /> : null;
              })}
            </div>
          )}

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {current.options.map((opt, oIdx) => {
              const isSelected = chosenCurrent === oIdx;
              let cls =
                'border-[var(--border-hair)] bg-[var(--bg-canvas)] text-[var(--text-ink)] hover:border-[var(--brand)]/50 hover:bg-[var(--bg-subtle)]';
              if (showInstantFeedback) {
                if (oIdx === current.correctIndex) {
                  cls = 'border-[var(--ok)] bg-[var(--ok-soft)] text-[var(--ok)] font-semibold';
                } else if (isSelected) {
                  cls = 'border-[var(--bad)] bg-[var(--bad-soft)] text-[var(--bad)]';
                }
              } else if (isSelected) {
                cls = 'border-[var(--brand)] bg-[var(--bg-subtle)] ring-2 ring-[var(--brand)]/25 font-semibold';
              }

              return (
                <button
                  key={oIdx}
                  type="button"
                  onClick={() =>
                    setAnswers((prev) => ({
                      ...prev,
                      [current.id]: oIdx,
                    }))
                  }
                  className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-right text-sm transition ${cls}`}
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--bg-surface)] text-xs font-bold shadow-xs">
                    {OPTION_LETTERS[oIdx] || oIdx + 1}
                  </span>
                  <div className="min-w-0 flex-1 leading-relaxed">
                    <RichMathText text={opt} />
                  </div>
                </button>
              );
            })}
          </div>

          {showInstantFeedback && (
            <div
              className={`mt-4 rounded-xl px-4 py-3 text-sm leading-7 ${
                chosenCurrent === current.correctIndex
                  ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                  : 'bg-[var(--bad-soft)] text-[var(--bad)]'
              }`}
            >
              <p className="font-bold">
                {chosenCurrent === current.correctIndex ? 'إجابة صحيحة!' : 'إجابة غير صحيحة'}
              </p>
              {current.solution && (
                <div className="mt-1 text-[var(--text-ink)]">
                  <RichMathText text={current.solution} />
                </div>
              )}
            </div>
          )}

          {/* Bottom Controls */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hair)] pt-4">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => setIdx((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hair)] px-4 py-2 text-xs font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)] disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
              <span>السابق</span>
            </button>

            <div className="flex items-center gap-2">
              {idx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 rounded-xl bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--on-brand)] hover:bg-[var(--brand-hover)]"
                >
                  <span>التالي</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => submitAttempt(answers)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-5 py-2 text-xs font-semibold text-[var(--on-brand)] hover:bg-[var(--brand-hover)]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>إنهاء وعرض النتيجة</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Question Map */}
        <aside className="surface-card h-fit p-4 lg:sticky lg:top-20">
          <div className="mb-3 flex items-center justify-between text-xs">
            <h3 className="font-bold text-[var(--text-ink)]">خريطة الأسئلة</h3>
            <span className="tabular-nums text-[var(--text-muted)]">
              أُجيب {stats.answeredCount} / {questions.length}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {questions.map((q, qIdx) => {
              const isCurr = qIdx === idx;
              const isAns = answers[q.id] !== undefined;
              const isFlg = Boolean(flagged[q.id]);
              let cls = 'bg-[var(--bg-subtle)] text-[var(--text-ink)]';
              if (isPractice && isAns) {
                cls =
                  answers[q.id] === q.correctIndex
                    ? 'bg-[var(--ok-soft)] text-[var(--ok)] font-bold'
                    : 'bg-[var(--bad-soft)] text-[var(--bad)] font-bold';
              } else if (isAns) {
                cls = 'bg-[var(--brand)] text-[var(--on-brand)] font-bold';
              }
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setIdx(qIdx)}
                  className={`relative flex h-9 items-center justify-center rounded-lg text-xs tabular-nums transition ${cls} ${
                    isCurr ? 'ring-2 ring-[var(--accent-gold)]' : ''
                  }`}
                >
                  {qIdx + 1}
                  {isFlg && (
                    <span className="absolute left-0.5 top-0.5 h-2 w-2 rounded-full bg-[var(--accent-gold)]" />
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => submitAttempt(answers)}
            className="mt-4 w-full rounded-xl border border-[var(--brand)]/40 bg-[var(--bg-canvas)] py-2 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--bg-subtle)]"
          >
            تسليم الآن
          </button>
        </aside>
      </div>
    </div>
  );
};
