import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Eraser,
  Maximize2,
  Minimize2,
  Pause,
  Pen,
  Play,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Lesson, Unit } from '../types';
import { InteractiveReflectionLab } from './InteractiveReflectionLab';
import { MathExpr, MathSafeText } from './MathText';

interface ClassroomOverlayProps {
  open: boolean;
  unit: Unit;
  lesson: Lesson;
  onClose: () => void;
}

interface BoardStroke {
  tool: 'pen' | 'highlighter' | 'eraser';
  color: string;
  points: [number, number][];
}

const BOARD_COLORS = ['#c0392b', '#1f5fbf', '#0d4430', '#111111'];

export const ClassroomOverlay: React.FC<ClassroomOverlayProps> = ({
  open,
  unit,
  lesson,
  onClose,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [penActive, setPenActive] = useState(false);
  const [tool, setTool] = useState<'pen' | 'highlighter' | 'eraser'>('pen');
  const [color, setColor] = useState(BOARD_COLORS[0]);
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesBySlide = useRef<Record<number, BoardStroke[]>>({});
  const curStroke = useRef<BoardStroke | null>(null);
  const sawStylus = useRef(false);

  const slides: { title: string; content: React.ReactNode }[] = [
    {
      title: 'خريطة الدرس والأهداف',
      content: (
        <div className="space-y-4">
          <p className="text-base" style={{ color: 'var(--text-muted)' }}>
            {unit.title}
          </p>
          <ul className="space-y-3">
            {lesson.goals.map((g, i) => (
              <li key={i} className="flex items-start gap-3">
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold shrink-0"
                  style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--brand)' }}
                >
                  {i + 1}
                </span>
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </div>
      ),
    },
    ...lesson.blocks
      .filter((b) => b.type !== 'try')
      .map((b, i) => ({
        title: b.title || `فقرة ${i + 1}`,
        content:
          b.type === 'reflection_lab' ? (
            <InteractiveReflectionLab />
          ) : (
            <div className="space-y-4">
              {b.body && (
                <p className="leading-relaxed">
                  <MathSafeText text={b.body} />
                </p>
              )}
              {b.math && <MathExpr expr={b.math} block />}
              {b.steps && (
                <ol className="space-y-2.5 pt-2">
                  {b.steps.map((st, si) => (
                    <li key={si} className="flex items-start gap-3">
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold shrink-0 mt-1"
                        style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
                      >
                        {si + 1}
                      </span>
                      <span>
                        <MathSafeText text={st} />
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ),
      })),
    {
      title: 'ملخص قوانين الوحدة',
      content: (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {unit.laws.map((law, i) => (
            <div key={law.id} className="surface-card p-5 space-y-2.5">
              <div className="font-bold text-base">
                {i + 1}. {law.name}
              </div>
              <MathExpr expr={law.formula} block />
              {law.note && (
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  <MathSafeText text={law.note} />
                </p>
              )}
            </div>
          ))}
        </div>
      ),
    },
  ];

  const redraw = () => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const list = strokesBySlide.current[slideIdx] || [];
    for (const s of list) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (s.tool === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.lineWidth = 30;
      } else if (s.tool === 'highlighter') {
        ctx.globalAlpha = 0.3;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 22;
      } else {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3.6;
      }
      ctx.beginPath();
      s.points.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      if (s.points.length === 1) ctx.lineTo(s.points[0][0] + 0.2, s.points[0][1]);
      ctx.stroke();
      ctx.restore();
    }
  };

  useEffect(() => {
    if (!open || !timerRunning) return;
    const id = setInterval(() => setTimerSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [open, timerRunning]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') setSlideIdx((i) => Math.min(slides.length - 1, i + 1));
      else if (e.key === 'ArrowRight') setSlideIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, slides.length, onClose]);

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(redraw);
    return () => cancelAnimationFrame(id);
  }, [open, slideIdx]);

  if (!open) return null;

  const fmtTime = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      ((e.clientX - r.left) / r.width) * e.currentTarget.width,
      ((e.clientY - r.top) / r.height) * e.currentTarget.height,
    ];
  };

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    }
  };

  const activeSlide = slides[slideIdx];

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
      role="dialog"
      aria-modal="true"
      aria-label="وضع العرض التفاعلي للحصة"
    >
      {/* Top projector control bar */}
      <div
        className="px-3 sm:px-5 py-2.5 flex flex-wrap items-center gap-2 text-white"
        style={{ backgroundColor: '#0d4430' }}
      >
        <div className="flex-1 min-w-[160px] truncate font-bold text-sm sm:text-base">
          {lesson.title}
        </div>

        <button
          type="button"
          onClick={() => setTimerRunning((v) => !v)}
          className="min-h-[38px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer tabular-nums"
          style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}
        >
          {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span className="math-expr text-xs">{fmtTime(timerSec)}</span>
        </button>

        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.1).toFixed(2))))}
          aria-label="تصغير النص"
          className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center cursor-pointer"
          style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.1).toFixed(2))))}
          aria-label="تكبير النص"
          className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center cursor-pointer"
          style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setPenActive((v) => !v)}
          className="min-h-[38px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: penActive ? '#dfb353' : 'rgba(255,255,255,0.16)', color: penActive ? '#0f2119' : '#fff' }}
        >
          <Pen className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">قلم الشرح</span>
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label="ملء الشاشة"
          className="hidden sm:flex min-w-[38px] min-h-[38px] rounded-lg items-center justify-center cursor-pointer"
          style={{ backgroundColor: 'rgba(255,255,255,0.16)' }}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[38px] px-3 rounded-lg inline-flex items-center gap-1 text-xs font-semibold cursor-pointer"
          style={{ backgroundColor: 'rgba(255,255,255,0.22)' }}
        >
          <X className="w-4 h-4" />
          <span>إغلاق</span>
        </button>
      </div>

      {/* Pen Toolbar when active */}
      {penActive && (
        <div
          className="px-4 py-2 flex flex-wrap items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--bg-subtle)', borderBottom: '1px solid var(--border-hair)' }}
        >
          <div className="flex items-center gap-1.5">
            {(['pen', 'highlighter', 'eraser'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTool(t)}
                className="min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                style={
                  tool === t
                    ? { backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }
                    : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-ink)' }
                }
              >
                {t === 'pen' ? <Pen className="w-3 h-3" /> : t === 'eraser' ? <Eraser className="w-3 h-3" /> : null}
                <span>{t === 'pen' ? 'قلم' : t === 'highlighter' ? 'تظليل' : 'ممحاة'}</span>
              </button>
            ))}
            <div className="flex items-center gap-1.5 mr-2">
              {BOARD_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setColor(c);
                    if (tool === 'eraser') setTool('pen');
                  }}
                  aria-label="لون القلم"
                  className="w-6 h-6 rounded-full cursor-pointer"
                  style={{
                    backgroundColor: c,
                    border: color === c && tool !== 'eraser' ? '2px solid var(--brand)' : '2px solid #fff',
                  }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                (strokesBySlide.current[slideIdx] || []).pop();
                redraw();
              }}
              className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer inline-flex items-center gap-1"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-ink)' }}
            >
              <RotateCcw className="w-3 h-3" /> تراجع
            </button>
            <button
              type="button"
              onClick={() => {
                strokesBySlide.current[slideIdx] = [];
                redraw();
              }}
              className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer inline-flex items-center gap-1"
              style={{ backgroundColor: 'var(--bad-soft)', color: 'var(--bad)' }}
            >
              <Trash2 className="w-3 h-3" /> مسح الشريحة
            </button>
          </div>
        </div>
      )}

      {/* Slide pills strip */}
      <div
        className="px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        style={{ backgroundColor: 'var(--bg-surface)', borderBottom: '1px solid var(--border-hair)' }}
      >
        {slides.map((s, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setSlideIdx(i)}
            className="min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            style={
              slideIdx === i
                ? { backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }
                : { backgroundColor: 'var(--bg-subtle)', color: 'var(--text-muted)' }
            }
          >
            {i + 1}. {s.title}
          </button>
        ))}
      </div>

      {/* Main slide canvas with transparent drawing overlay */}
      <div className="flex-1 overflow-y-auto relative p-5 sm:p-10">
        <div
          className="max-w-4xl mx-auto surface-card p-6 sm:p-10 space-y-5"
          style={{ fontSize: `${zoom * 1.05}rem` }}
        >
          <div className="text-xs font-semibold tabular-nums" style={{ color: 'var(--accent-gold)' }}>
            شريحة {slideIdx + 1} من {slides.length}
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold">{activeSlide.title}</h2>
          <div>{activeSlide.content}</div>
        </div>

        <canvas
          ref={canvasRef}
          width={1400}
          height={900}
          className={`absolute inset-0 w-full h-full z-10 ${
            penActive ? 'pointer-events-auto touch-none cursor-crosshair' : 'pointer-events-none'
          }`}
          onPointerDown={(e) => {
            if (!penActive) return;
            if (e.pointerType === 'pen') sawStylus.current = true;
            if (e.pointerType === 'touch' && sawStylus.current) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const st: BoardStroke = { tool, color, points: [getPt(e)] };
            curStroke.current = st;
            strokesBySlide.current[slideIdx] = [...(strokesBySlide.current[slideIdx] || []), st];
            redraw();
          }}
          onPointerMove={(e) => {
            if (!curStroke.current) return;
            if (e.pointerType === 'touch' && sawStylus.current) return;
            curStroke.current.points.push(getPt(e));
            redraw();
          }}
          onPointerUp={() => {
            curStroke.current = null;
          }}
          onPointerCancel={() => {
            curStroke.current = null;
          }}
        />
      </div>

      {/* Bottom Slide Navigation */}
      <div
        className="px-4 py-3 pb-safe flex items-center justify-between gap-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderTop: '1px solid var(--border-hair)' }}
      >
        <button
          type="button"
          disabled={slideIdx === 0}
          onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
          className="min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }}
        >
          <ArrowRight className="w-4 h-4" /> السابقة
        </button>

        <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {slideIdx + 1} / {slides.length}
        </span>

        <button
          type="button"
          disabled={slideIdx === slides.length - 1}
          onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
          className="min-h-[44px] px-4 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
        >
          التالية <ArrowLeft className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
