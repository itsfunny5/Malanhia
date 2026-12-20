import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Pen, RotateCcw, Trash2, X } from 'lucide-react';
import { FormulaItem, Question } from '../types';
import { MathExpr } from './MathText';

interface BaseDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export const ResponsiveSheet: React.FC<BaseDrawerProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        aria-label="إغلاق اللوحة"
        onClick={onClose}
        className="fixed inset-0 bg-black/40 backdrop-blur-[2px] cursor-pointer"
      />
      <div
        className="relative z-10 w-full md:max-w-md max-h-[82dvh] md:max-h-full rounded-t-3xl md:rounded-none md:rounded-r-2xl flex flex-col animate-sheet md:animate-drawer"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-hair)',
          boxShadow: '0 -8px 32px rgba(0,0,0,0.18)',
        }}
      >
        {/* Drag affordance on mobile */}
        <div className="md:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1 rounded-full" style={{ backgroundColor: 'var(--border-hair)' }} />
        </div>

        <div
          className="flex items-start justify-between gap-3 px-5 py-3.5"
          style={{ borderBottom: '1px solid var(--border-hair)' }}
        >
          <div>
            <h3 className="text-lg font-bold">{title}</h3>
            {subtitle && (
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer transition-colors"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }}
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 px-5 py-4 pb-safe">{children}</div>
      </div>
    </div>
  );
};

interface FormulaDrawerProps {
  open: boolean;
  onClose: () => void;
  unitTitle: string;
  laws: FormulaItem[];
}

export const FormulaSheetDrawer: React.FC<FormulaDrawerProps> = ({
  open,
  onClose,
  unitTitle,
  laws,
}) => (
  <ResponsiveSheet
    open={open}
    onClose={onClose}
    title="ورقة القوانين السريعة"
    subtitle={unitTitle}
  >
    {laws.length === 0 ? (
      <p className="text-sm py-8 text-center" style={{ color: 'var(--text-muted)' }}>
        لا توجد قوانين مضافة لهذه الوحدة بعد.
      </p>
    ) : (
      <div className="space-y-4">
        {laws.map((law, i) => (
          <div
            key={law.id}
            className="pb-4 space-y-2"
            style={{
              borderBottom: i < laws.length - 1 ? '1px solid var(--border-hair)' : 'none',
            }}
          >
            <div className="text-sm font-semibold">
              {i + 1}. {law.name}
            </div>
            <MathExpr expr={law.formula} block />
            {law.note && (
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                {law.note}
              </p>
            )}
            {law.example && (
              <p className="text-xs" style={{ color: 'var(--text-ink)' }}>
                <span className="font-semibold" style={{ color: 'var(--ok)' }}>
                  مثال:{' '}
                </span>
                <span className="math-expr text-xs">{law.example}</span>
              </p>
            )}
          </div>
        ))}
      </div>
    )}
  </ResponsiveSheet>
);

interface ScratchpadDrawerProps {
  open: boolean;
  onClose: () => void;
}

interface Stroke {
  tool: 'pen' | 'highlighter' | 'eraser';
  color: string;
  points: [number, number, number][];
}

const PEN_COLORS = ['#0d4430', '#a97a1f', '#b0332a', '#1f5fbf'];

export const ScratchpadDrawer: React.FC<ScratchpadDrawerProps> = ({ open, onClose }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [color, setColor] = useState<string>(PEN_COLORS[0]);
  const strokesRef = useRef<Stroke[]>([]);
  const drawingRef = useRef<Stroke | null>(null);
  const sawStylusRef = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  const redraw = () => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const s of strokesRef.current) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (s.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = 24;
      } else if (s.tool === 'highlighter') {
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 18;
      } else {
        ctx.strokeStyle = s.color;
        const avgPressure = s.points[0]?.[2] ?? 0.5;
        ctx.lineWidth = Math.max(2.2, Math.min(5.2, avgPressure * 6));
      }
      ctx.beginPath();
      s.points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      if (s.points.length === 1) ctx.lineTo(s.points[0][0] + 0.2, s.points[0][1]);
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(redraw);
    return () => cancelAnimationFrame(id);
  }, [open]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>): [number, number, number] => {
    const rect = e.currentTarget.getBoundingClientRect();
    return [
      ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
      e.pressure || 0.5,
    ];
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'pen') sawStylusRef.current = true;
    // Basic palm rejection once a stylus pen is detected
    if (e.pointerType === 'touch' && sawStylusRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const stroke: Stroke = { tool, color, points: [getCoords(e)] };
    drawingRef.current = stroke;
    strokesRef.current.push(stroke);
    setHasInk(true);
    redraw();
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    if (e.pointerType === 'touch' && sawStylusRef.current) return;
    drawingRef.current.points.push(getCoords(e));
    redraw();
  };

  const handleUp = () => {
    drawingRef.current = null;
  };

  const undo = () => {
    strokesRef.current.pop();
    setHasInk(strokesRef.current.length > 0);
    redraw();
  };

  const clearAll = () => {
    strokesRef.current = [];
    setHasInk(false);
    redraw();
  };

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title="مسودة الحل الرقمية"
      subtitle="تدعم اللمس والقلم الإلكتروني (مع تجاهل راحة اليد تلقائياً عند استخدام القلم)"
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTool('pen')}
              className="min-h-[38px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={
                tool === 'pen'
                  ? { backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }
                  : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }
              }
            >
              <Pen className="w-3.5 h-3.5" /> قلم
            </button>
            <button
              type="button"
              onClick={() => setTool('highlighter')}
              className="min-h-[38px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={
                tool === 'highlighter'
                  ? { backgroundColor: 'var(--accent-gold)', color: '#fff' }
                  : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }
              }
            >
              تظليل
            </button>
            <button
              type="button"
              onClick={() => setTool('eraser')}
              className="min-h-[38px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
              style={
                tool === 'eraser'
                  ? { backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }
                  : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }
              }
            >
              <Eraser className="w-3.5 h-3.5" /> ممحاة
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {PEN_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label="اختيار لون القلم"
                onClick={() => {
                  setColor(c);
                  if (tool === 'eraser') setTool('pen');
                }}
                className="w-7 h-7 rounded-full cursor-pointer transition-transform"
                style={{
                  backgroundColor: c,
                  border:
                    color === c && tool !== 'eraser'
                      ? '2px solid var(--text-ink)'
                      : '2px solid transparent',
                  transform: color === c && tool !== 'eraser' ? 'scale(1.12)' : 'scale(1)',
                }}
              />
            ))}
          </div>
        </div>

        <div
          className="rounded-xl overflow-hidden math-grid-bg"
          style={{
            backgroundColor: '#fcfdfc',
            border: '1px solid var(--border-hair)',
          }}
        >
          <canvas
            ref={canvasRef}
            width={640}
            height={520}
            className="w-full aspect-[4/3.2] block touch-none cursor-crosshair"
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleUp}
          />
        </div>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={!hasInk}
            onClick={undo}
            className="min-h-[40px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer disabled:opacity-40"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" /> تراجع
          </button>
          <button
            type="button"
            disabled={!hasInk}
            onClick={clearAll}
            className="min-h-[40px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer disabled:opacity-40"
            style={{ backgroundColor: 'var(--bad-soft)', color: 'var(--bad)' }}
          >
            <Trash2 className="w-3.5 h-3.5" /> مسح المسودة
          </button>
        </div>
      </div>
    </ResponsiveSheet>
  );
};

interface QuestionMapDrawerProps {
  open: boolean;
  onClose: () => void;
  questions: Question[];
  currentIndex: number;
  answers: Record<string, string | number>;
  flagged: Record<string, boolean>;
  onSelect: (index: number) => void;
  onOpenReview: () => void;
}

export const QuestionMapDrawer: React.FC<QuestionMapDrawerProps> = ({
  open,
  onClose,
  questions,
  currentIndex,
  answers,
  flagged,
  onSelect,
  onOpenReview,
}) => {
  const answeredCount = questions.filter(
    (q) => answers[q.id] !== undefined && answers[q.id] !== ''
  ).length;

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title="خريطة الأسئلة"
      subtitle={`تمت الإجابة عن ${answeredCount} من ${questions.length}`}
    >
      <div className="grid grid-cols-5 gap-2.5 mb-5">
        {questions.map((q, idx) => {
          const isAnswered = answers[q.id] !== undefined && answers[q.id] !== '';
          const isCurrent = idx === currentIndex;
          const isFlagged = Boolean(flagged[q.id]);

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => {
                onSelect(idx);
                onClose();
              }}
              className="min-h-[48px] rounded-xl font-semibold text-sm tabular-nums cursor-pointer transition-colors relative"
              style={{
                backgroundColor: isCurrent
                  ? 'var(--brand)'
                  : isFlagged
                  ? 'var(--warn-soft)'
                  : isAnswered
                  ? 'var(--ok-soft)'
                  : 'var(--bg-subtle)',
                color: isCurrent
                  ? 'var(--on-brand)'
                  : isFlagged
                  ? 'var(--warn)'
                  : isAnswered
                  ? 'var(--ok)'
                  : 'var(--text-ink)',
                border: isCurrent
                  ? '1px solid var(--brand)'
                  : isFlagged
                  ? '1px solid var(--warn)'
                  : '1px solid var(--border-hair)',
              }}
            >
              {idx + 1}
              {isFlagged && (
                <span className="sr-only">معلّم للمراجعة</span>
              )}
            </button>
          );
        })}
      </div>

      <div
        className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs mb-5 pt-3"
        style={{ borderTop: '1px solid var(--border-hair)', color: 'var(--text-muted)' }}
      >
        <span>الأخضر: تمت الإجابة</span>
        <span>·</span>
        <span>الذهبي: للمراجعة</span>
        <span>·</span>
        <span>الرمادي: لم يُجب</span>
      </div>

      <button
        type="button"
        onClick={() => {
          onClose();
          onOpenReview();
        }}
        className="w-full min-h-[48px] rounded-xl font-semibold text-sm cursor-pointer"
        style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
      >
        مراجعة كل الإجابات قبل التسليم
      </button>
    </ResponsiveSheet>
  );
};

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        onClick={onCancel}
        aria-label="إلغاء"
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px] cursor-pointer"
      />
      <div
        className="relative z-10 w-full max-w-sm rounded-2xl p-5 space-y-4 animate-sheet"
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-hair)',
          boxShadow: '0 16px 48px rgba(0,0,0,0.22)',
        }}
      >
        <h3 className="text-lg font-bold">{title}</h3>
        <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {message}
        </p>
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--text-ink)',
              border: '1px solid var(--border-hair)',
            }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 min-h-[44px] rounded-xl text-sm font-semibold cursor-pointer"
            style={
              danger
                ? { backgroundColor: 'var(--bad)', color: '#ffffff' }
                : { backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }
            }
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
