import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  Clock,
  Flag,
  Grid2x2,
  PenTool,
  RotateCcw,
  Timer,
  XCircle,
} from 'lucide-react';
import { AttemptRecord, FormulaItem, QuizMode, QuizSession } from '../types';
import { ConfirmModal, FormulaSheetDrawer, QuestionMapDrawer, ScratchpadDrawer } from './Drawers';
import { MathExpr, MathSafeText } from './MathText';

const AR_LETTERS = ['أ', 'ب', 'ج', 'د'];

const formatTime = (sec: number) => {
  const safe = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
};

interface QuizModeSelectProps {
  title: string;
  questionCount: number;
  minutes: number;
  recommendedMode: QuizMode;
  onSelectMode: (mode: QuizMode) => void;
  onCancel: () => void;
}

export const QuizModeSelectView: React.FC<QuizModeSelectProps> = ({
  title,
  questionCount,
  minutes,
  recommendedMode,
  onSelectMode,
  onCancel,
}) => (
  <div className="max-w-2xl mx-auto space-y-6 animate-view py-2">
    <button
      type="button"
      onClick={onCancel}
      className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
      style={{
        backgroundColor: 'var(--bg-surface)',
        color: 'var(--text-ink)',
        border: '1px solid var(--border-hair)',
      }}
    >
      <ArrowRight className="w-4 h-4" />
      <span>رجوع</span>
    </button>

    <div className="space-y-1.5">
      <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
        {questionCount} سؤالاً · اختر طريقة الحل المناسبة لك
      </p>
      <h1 className="text-2xl sm:text-3xl font-bold">{title}</h1>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <button
        type="button"
        onClick={() => onSelectMode('practice')}
        className="surface-card p-6 text-right flex flex-col justify-between gap-4 cursor-pointer transition-transform hover:-translate-y-0.5"
        style={recommendedMode === 'practice' ? { borderColor: 'var(--brand)', borderWidth: '1.5px' } : undefined}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <BookMarked className="w-6 h-6" style={{ color: 'var(--ok)' }} />
            {recommendedMode === 'practice' && (
              <span className="text-xs font-semibold" style={{ color: 'var(--brand)' }}>
                مقترح
              </span>
            )}
          </div>
          <h2 className="text-xl font-bold">وضع التدريب</h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            تظهر الإجابة الصحيحة وشرح الحل بعد كل سؤال مباشرة، بدون وقت محدد، مع إمكانية فتح ورقة القوانين.
          </p>
        </div>
        <span className="text-sm font-semibold inline-flex items-center gap-1" style={{ color: 'var(--brand)' }}>
          ابدأ التدريب <ArrowLeft className="w-4 h-4" />
        </span>
      </button>

      <button
        type="button"
        onClick={() => onSelectMode('exam')}
        className="surface-card p-6 text-right flex flex-col justify-between gap-4 cursor-pointer transition-transform hover:-translate-y-0.5"
        style={recommendedMode === 'exam' ? { borderColor: 'var(--brand)', borderWidth: '1.5px' } : undefined}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Timer className="w-6 h-6" style={{ color: 'var(--accent-gold)' }} />
            {recommendedMode === 'exam' && (
              <span className="text-xs font-semibold" style={{ color: 'var(--brand)' }}>
                مقترح
              </span>
            )}
          </div>
          <h2 className="text-xl font-bold">وضع الامتحان</h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            لا تظهر الإجابات إلا بعد التسليم. المدة {minutes} دقيقة، مع مراجعة الأسئلة المتروكة قبل الإنهاء.
          </p>
        </div>
        <span className="text-sm font-semibold inline-flex items-center gap-1" style={{ color: 'var(--brand)' }}>
          ابدأ الامتحان <ArrowLeft className="w-4 h-4" />
        </span>
      </button>
    </div>
  </div>
);

interface ActiveQuizViewProps {
  session: QuizSession;
  unitLaws: FormulaItem[];
  onAnswer: (questionId: string, value: string | number) => void;
  onToggleFlag: (questionId: string) => void;
  onGoToIndex: (index: number) => void;
  onSetScreen: (screen: 'question' | 'review') => void;
  onSubmit: () => void;
  onExitConfirmed: () => void;
}

export const isAnswerCorrect = (
  q: QuizSession['questions'][number],
  ans: string | number | undefined
): boolean => {
  if (ans === undefined || ans === '') return false;
  if (q.type === 'mcq') return ans === q.correctIndex;
  const cleaned = String(ans).trim().replace(/\s+/g, '');
  const list = q.acceptedAnswers?.length ? q.acceptedAnswers : [q.answerText || ''];
  return list.some((a) => a.trim().replace(/\s+/g, '') === cleaned);
};

export const ActiveQuizView: React.FC<ActiveQuizViewProps> = ({
  session,
  unitLaws,
  onAnswer,
  onToggleFlag,
  onGoToIndex,
  onSetScreen,
  onSubmit,
  onExitConfirmed,
}) => {
  const [now, setNow] = useState(Date.now());
  const [fillInput, setFillInput] = useState('');
  const [showMap, setShowMap] = useState(false);
  const [showFormulas, setShowFormulas] = useState(false);
  const [showScratchpad, setShowScratchpad] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);

  const q = session.questions[session.currentIndex];
  const answer = session.answers[q.id];
  const hasAnswered = answer !== undefined && answer !== '';
  const isExam = session.mode === 'exam';
  const showFeedback = hasAnswered && !isExam;
  const correct = hasAnswered && isAnswerCorrect(q, answer);
  const isLast = session.currentIndex === session.questions.length - 1;
  const answeredCount = session.questions.filter(
    (item) => session.answers[item.id] !== undefined && session.answers[item.id] !== ''
  ).length;
  const progressPct = Math.round((answeredCount / session.questions.length) * 100);

  useEffect(() => {
    setFillInput(hasAnswered ? String(answer) : '');
  }, [q.id, hasAnswered, answer]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const elapsedSec = Math.floor((now - session.startedAt) / 1000);
  const remainingSec = Math.max(0, session.durationMinutes * 60 - elapsedSec);
  const timerLow = isExam && remainingSec < 120;

  useEffect(() => {
    if (isExam && remainingSec === 0) {
      onSubmit();
    }
  }, [isExam, remainingSec, onSubmit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (showMap || showFormulas || showScratchpad || confirmExit) return;
      if (e.key === 'ArrowLeft' && session.currentIndex < session.questions.length - 1) {
        onGoToIndex(session.currentIndex + 1);
      } else if (e.key === 'ArrowRight' && session.currentIndex > 0) {
        onGoToIndex(session.currentIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session.currentIndex, session.questions.length, onGoToIndex, showMap, showFormulas, showScratchpad, confirmExit]);

  const handleFillConfirm = () => {
    if (!fillInput.trim()) return;
    onAnswer(q.id, fillInput.trim());
  };

  if (session.screen === 'review') {
    const unanswered = session.questions.filter(
      (item) => session.answers[item.id] === undefined || session.answers[item.id] === ''
    ).length;

    return (
      <div className="max-w-3xl mx-auto space-y-5 animate-view">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-bold">مراجعة الإجابات قبل التسليم</h1>
          <span className="text-sm font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {isExam ? formatTime(remainingSec) : formatTime(elapsedSec)}
          </span>
        </div>

        <div className="surface-card p-5 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              تمت الإجابة: <b className="tabular-nums" style={{ color: 'var(--ok)' }}>{answeredCount}</b>
            </span>
            <span>·</span>
            <span>
              متروك: <b className="tabular-nums" style={{ color: unanswered ? 'var(--warn)' : 'var(--text-muted)' }}>{unanswered}</b>
            </span>
            <span>·</span>
            <span>الإجمالي: <b className="tabular-nums">{session.questions.length}</b></span>
          </div>
          {unanswered > 0 && (
            <button
              type="button"
              onClick={() => {
                const idx = session.questions.findIndex(
                  (item) => session.answers[item.id] === undefined || session.answers[item.id] === ''
                );
                if (idx >= 0) {
                  onGoToIndex(idx);
                  onSetScreen('question');
                }
              }}
              className="text-xs font-semibold cursor-pointer"
              style={{ color: 'var(--brand)' }}
            >
              اذهب لأول سؤال متروك
            </button>
          )}
        </div>

        <div className="surface-card divide-y overflow-hidden" style={{ borderColor: 'var(--border-hair)' }}>
          {session.questions.map((item, idx) => {
            const ans = session.answers[item.id];
            const done = ans !== undefined && ans !== '';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onGoToIndex(idx);
                  onSetScreen('question');
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-right cursor-pointer min-h-[60px] transition-colors hover:bg-[var(--bg-canvas)]"
                style={{ borderColor: 'var(--border-hair)' }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums shrink-0"
                    style={{
                      backgroundColor: done ? 'var(--ok-soft)' : 'var(--warn-soft)',
                      color: done ? 'var(--ok)' : 'var(--warn)',
                    }}
                  >
                    {idx + 1}
                  </span>
                  <span className="text-sm truncate">{item.text}</span>
                </div>
                <span
                  className="text-xs font-semibold whitespace-nowrap shrink-0"
                  style={{ color: done ? 'var(--ok)' : 'var(--warn)' }}
                >
                  {done
                    ? item.type === 'mcq'
                      ? `خيار ${AR_LETTERS[Number(ans)]}`
                      : String(ans)
                    : 'لم يُجب'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onSetScreen('question')}
            className="flex-1 min-h-[48px] rounded-xl text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-ink)',
              border: '1px solid var(--border-hair)',
            }}
          >
            العودة للأسئلة
          </button>
          <button
            type="button"
            onClick={onSubmit}
            className="flex-[1.5] min-h-[48px] rounded-xl text-sm font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            تسليم الاختبار الآن
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-4 animate-view">
      {/* Ultra-clean quiz bar (NO bottom nav bar competing for vertical space!) */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setConfirmExit(true)}
          className="min-h-[40px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-muted)',
            border: '1px solid var(--border-hair)',
          }}
        >
          خروج
        </button>

        {/* Compact question map trigger replacing crowded circles strip */}
        <button
          type="button"
          onClick={() => setShowMap(true)}
          className="min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-ink)',
            border: '1px solid var(--border-hair)',
          }}
        >
          <Grid2x2 className="w-4 h-4" style={{ color: 'var(--brand)' }} />
          <span>
            سؤال {session.currentIndex + 1} من {session.questions.length}
          </span>
        </button>

        <div
          className="min-h-[40px] px-3 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 tabular-nums"
          style={{
            backgroundColor: timerLow ? 'var(--bad-soft)' : 'var(--bg-surface)',
            color: timerLow ? 'var(--bad)' : 'var(--text-ink)',
            border: `1px solid ${timerLow ? 'var(--bad)' : 'var(--border-hair)'}`,
          }}
        >
          <Clock className="w-3.5 h-3.5" />
          <span className="math-expr text-xs sm:text-sm">
            {isExam ? formatTime(remainingSec) : formatTime(elapsedSec)}
          </span>
        </div>
      </div>

      {/* Hairline progress bar */}
      <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-subtle)' }}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${progressPct}%`, backgroundColor: 'var(--brand)' }}
        />
      </div>

      {/* Main Question Card with generous breathing room */}
      <section className="surface-card p-5 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {q.skill} · {q.difficulty} · {isExam ? 'وضع الامتحان' : 'وضع التدريب'}
          </div>
          <div className="flex items-center gap-1">
            {!isExam && unitLaws.length > 0 && (
              <button
                type="button"
                onClick={() => setShowFormulas(true)}
                aria-label="ورقة القوانين"
                title="ورقة القوانين"
                className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--brand)' }}
              >
                <BookMarked className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowScratchpad(true)}
              aria-label="مسودة حل"
              title="مسودة حل"
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }}
            >
              <PenTool className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleFlag(q.id)}
              aria-label="تحديد للمراجعة"
              title="تحديد للمراجعة"
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: session.flagged[q.id] ? 'var(--warn-soft)' : 'var(--bg-subtle)',
                color: session.flagged[q.id] ? 'var(--warn)' : 'var(--text-muted)',
              }}
            >
              <Flag className="w-4 h-4" />
            </button>
          </div>
        </div>

        <h2 className="text-lg sm:text-xl font-bold leading-relaxed">
          <MathSafeText text={q.text} />
        </h2>

        {q.math && <MathExpr expr={q.math} block />}

        {/* Options / Fill-in input */}
        {q.type === 'mcq' && q.options ? (
          <div className="grid grid-cols-1 gap-2.5 pt-1">
            {q.options.map((opt, idx) => {
              const selected = answer === idx;
              let bg = 'var(--bg-canvas)';
              let border = 'var(--border-hair)';
              let color = 'var(--text-ink)';

              if (showFeedback) {
                if (idx === q.correctIndex) {
                  bg = 'var(--ok-soft)';
                  border = 'var(--ok)';
                  color = 'var(--ok)';
                } else if (selected) {
                  bg = 'var(--bad-soft)';
                  border = 'var(--bad)';
                  color = 'var(--bad)';
                }
              } else if (isExam && selected) {
                bg = 'var(--accent-gold-soft)';
                border = 'var(--accent-gold)';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={showFeedback}
                  onClick={() => onAnswer(q.id, idx)}
                  className="w-full min-h-[56px] px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-right cursor-pointer transition-colors disabled:cursor-default"
                  style={{ backgroundColor: bg, border: `1.5px solid ${border}`, color }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold shrink-0"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-hair)',
                        color: 'var(--text-ink)',
                      }}
                    >
                      {AR_LETTERS[idx]}
                    </span>
                    <span className="math-expr text-base font-semibold truncate">{opt}</span>
                  </div>
                  {showFeedback && idx === q.correctIndex && <CheckCircle2 className="w-5 h-5 shrink-0" />}
                  {showFeedback && selected && idx !== q.correctIndex && <XCircle className="w-5 h-5 shrink-0" />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                dir="ltr"
                value={fillInput}
                disabled={showFeedback}
                onChange={(e) => setFillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleFillConfirm();
                  }
                }}
                placeholder="اكتب الإجابة..."
                className="flex-1 min-h-[52px] rounded-xl px-4 text-center text-lg font-semibold"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  border: '1.5px solid var(--border-hair)',
                  color: 'var(--text-ink)',
                }}
              />
              {!showFeedback && (
                <button
                  type="button"
                  onClick={handleFillConfirm}
                  className="min-h-[52px] px-6 rounded-xl text-sm font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                >
                  {isExam && hasAnswered ? 'تحديث' : 'تأكيد'}
                </button>
              )}
            </div>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              مثال: اكتب عدداً صحيحاً أو كسراً مثل 3/4.
            </p>
          </div>
        )}

        {/* Exam saved note with clear-answer action */}
        {isExam && hasAnswered && (
          <div
            className="rounded-xl px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }}
          >
            <span>تم حفظ إجابتك ويمكنك تغييرها قبل التسليم.</span>
            <button
              type="button"
              onClick={() => onAnswer(q.id, '')}
              className="font-semibold cursor-pointer underline underline-offset-4 whitespace-nowrap"
              style={{ color: 'var(--text-ink)' }}
            >
              مسح الإجابة
            </button>
          </div>
        )}

        {/* Instant feedback in practice mode */}
        {showFeedback && (
          <div
            className="rounded-xl p-4 space-y-1.5 text-sm"
            style={{
              backgroundColor: correct ? 'var(--ok-soft)' : 'var(--bad-soft)',
              color: 'var(--text-ink)',
            }}
          >
            <div className="font-bold flex items-center gap-1.5" style={{ color: correct ? 'var(--ok)' : 'var(--bad)' }}>
              {correct ? <CheckCircle2 className="w-4.5 h-4.5" /> : <XCircle className="w-4.5 h-4.5" />}
              <span>{correct ? 'إجابة صحيحة' : 'إجابة غير صحيحة'}</span>
            </div>
            {!correct && (
              <p className="text-xs sm:text-sm">
                الإجابة الصحيحة:{' '}
                <span className="math-expr font-semibold">
                  {q.type === 'mcq' && q.options ? q.options[q.correctIndex || 0] : q.answerText}
                </span>
              </p>
            )}
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-ink)' }}>
              <MathSafeText text={q.solution} />
            </p>
          </div>
        )}
      </section>

      {/* Single clean action bar at bottom of flow (no stacked fixed bars!) */}
      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          disabled={session.currentIndex === 0}
          onClick={() => onGoToIndex(session.currentIndex - 1)}
          className="flex-1 min-h-[48px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-ink)',
            border: '1px solid var(--border-hair)',
          }}
        >
          <ArrowRight className="w-4 h-4" />
          <span>السابق</span>
        </button>

        {isLast ? (
          <button
            type="button"
            onClick={() => onSetScreen('review')}
            className="flex-[1.5] min-h-[48px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            <span>مراجعة وتسليم</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onGoToIndex(session.currentIndex + 1)}
            className="flex-[1.5] min-h-[48px] rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            <span>{hasAnswered ? 'التالي' : 'تخطي'}</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        )}
      </div>

      <QuestionMapDrawer
        open={showMap}
        onClose={() => setShowMap(false)}
        questions={session.questions}
        currentIndex={session.currentIndex}
        answers={session.answers}
        flagged={session.flagged}
        onSelect={onGoToIndex}
        onOpenReview={() => onSetScreen('review')}
      />
      <FormulaSheetDrawer
        open={showFormulas}
        onClose={() => setShowFormulas(false)}
        unitTitle="قوانين مساعدة"
        laws={unitLaws}
      />
      <ScratchpadDrawer open={showScratchpad} onClose={() => setShowScratchpad(false)} />
      <ConfirmModal
        open={confirmExit}
        title="مغادرة الاختبار؟"
        message="إذا غادرت الآن فلن تُحفظ إجابات هذه المحاولة."
        confirmLabel="أغادر الآن"
        cancelLabel="متابعة الحل"
        danger
        onConfirm={() => {
          setConfirmExit(false);
          onExitConfirmed();
        }}
        onCancel={() => setConfirmExit(false)}
      />
    </div>
  );
};

interface QuizResultViewProps {
  session: QuizSession;
  attempt: AttemptRecord;
  passScore: number;
  onRetryMistakes: () => void;
  onBackHome: () => void;
}

export const QuizResultView: React.FC<QuizResultViewProps> = ({
  session,
  attempt,
  passScore,
  onRetryMistakes,
  onBackHome,
}) => {
  const [filter, setFilter] = useState<'all' | 'wrong' | 'right'>('all');
  const [copiedSummary, setCopiedSummary] = useState(false);
  const passed = attempt.pct >= passScore;

  const rows = session.questions.map((q) => {
    const ans = session.answers[q.id];
    const ok = isAnswerCorrect(q, ans);
    return { q, ans, ok };
  });

  const shown = rows.filter((r) =>
    filter === 'all' ? true : filter === 'wrong' ? !r.ok : r.ok
  );
  const wrongCount = rows.filter((r) => !r.ok).length;

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-view">
      <section className="surface-card p-6 sm:p-8 flex flex-col sm:flex-row items-center gap-6">
        {/* Clean SVG progress ring */}
        <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
            <circle cx="50" cy="50" r="42" fill="none" stroke="var(--bg-subtle)" strokeWidth="9" />
            <circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke={passed ? 'var(--ok)' : 'var(--accent-gold)'}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 42}`}
              strokeDashoffset={`${2 * Math.PI * 42 * (1 - attempt.pct / 100)}`}
            />
          </svg>
          <span className="absolute text-2xl font-bold tabular-nums">{attempt.pct}٪</span>
        </div>

        <div className="flex-1 text-center sm:text-right space-y-2">
          <p className="text-xs font-semibold" style={{ color: passed ? 'var(--ok)' : 'var(--warn)' }}>
            {passed ? 'أداء ممتاز — اجتزت الحد المطلوب' : 'خطوة جيدة — راجع الأخطاء وجرّب مرة أخرى'}
          </p>
          <h1 className="text-2xl font-bold">{attempt.title}</h1>
          <div className="flex flex-wrap justify-center sm:justify-start gap-x-4 gap-y-1 text-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
            <span>
              الصحيح: <b style={{ color: 'var(--ok)' }}>{attempt.score}</b>
            </span>
            <span>·</span>
            <span>
              الأخطاء: <b style={{ color: 'var(--bad)' }}>{wrongCount}</b>
            </span>
            <span>·</span>
            <span>الزمن: {formatTime(attempt.durationSec)}</span>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap gap-2.5">
        {wrongCount > 0 && (
          <button
            type="button"
            onClick={onRetryMistakes}
            className="flex-1 sm:flex-none min-h-[48px] px-5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
          >
            <RotateCcw className="w-4 h-4" />
            <span>أعد تدريب الأخطاء فقط ({wrongCount})</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            const msg = `أنهيت «${attempt.title}» ونتيجتي ${attempt.pct}٪ (${attempt.score} من ${attempt.total}) — نسخة تجريبية.`;
            navigator.clipboard?.writeText(msg).catch(() => {});
            setCopiedSummary(true);
            setTimeout(() => setCopiedSummary(false), 2500);
          }}
          className="flex-1 sm:flex-none min-h-[48px] px-4 rounded-xl text-sm font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-ink)',
            border: '1px solid var(--border-hair)',
          }}
        >
          {copiedSummary ? 'تم نسخ الملخص ✓' : 'نسخ ملخص النتيجة'}
        </button>
        <button
          type="button"
          onClick={onBackHome}
          className="flex-1 sm:flex-none min-h-[48px] px-5 rounded-xl text-sm font-semibold cursor-pointer"
          style={{
            backgroundColor: 'var(--bg-surface)',
            color: 'var(--text-ink)',
            border: '1px solid var(--border-hair)',
          }}
        >
          العودة للرئيسية
        </button>
      </div>

      {/* Review filter tabs */}
      <div className="space-y-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          {(
            [
              ['all', `الكل (${rows.length})`],
              ['wrong', `الأخطاء (${wrongCount})`],
              ['right', `الصحيح (${attempt.score})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className="min-h-[38px] px-3.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={
                filter === id
                  ? { backgroundColor: 'var(--bg-surface)', color: 'var(--brand)' }
                  : { color: 'var(--text-muted)' }
              }
            >
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {shown.map(({ q, ans, ok }, i) => (
            <article key={q.id} className="surface-card p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span style={{ color: 'var(--text-muted)' }}>سؤال {i + 1} · {q.skill}</span>
                <span className="font-semibold" style={{ color: ok ? 'var(--ok)' : 'var(--bad)' }}>
                  {ok ? 'إجابة صحيحة' : ans === undefined || ans === '' ? 'متروك' : 'غير صحيحة'}
                </span>
              </div>
              <p className="text-sm sm:text-base font-semibold">
                <MathSafeText text={q.text} />
              </p>
              {q.math && <MathExpr expr={q.math} block />}
              <div className="text-xs sm:text-sm space-y-1 pt-1">
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>الإجابة الصحيحة: </span>
                  <span className="math-expr font-semibold" style={{ color: 'var(--ok)' }}>
                    {q.type === 'mcq' && q.options ? q.options[q.correctIndex || 0] : q.answerText}
                  </span>
                </div>
                <p className="leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  <MathSafeText text={q.solution} />
                </p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
};
