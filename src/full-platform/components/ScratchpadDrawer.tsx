import React, { useEffect, useRef, useState } from 'react';
import {
  Eraser,
  Maximize2,
  Minimize2,
  Pen,
  Redo2,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';

export interface ScratchpadDrawerProps {
  open: boolean;
  onClose: () => void;
  /** Logical board ID (e.g., question ID or lesson ID) so drafts stay separate per item during session. */
  boardKey: string;
  title?: string;
}

type Tool = 'pen' | 'highlighter' | 'eraser';
type PaperStyle = 'grid' | 'lined' | 'plain';

interface StrokePoint {
  x: number;
  y: number;
  p: number;
}

interface Stroke {
  tool: Tool;
  color: string;
  size: number;
  points: StrokePoint[];
}

const PEN_COLORS = [
  { hex: '#0d4430', label: 'أخضر' },
  { hex: '#1f5fbf', label: 'أزرق' },
  { hex: '#b0332a', label: 'أحمر' },
  { hex: '#a97a1f', label: 'ذهبي' },
  { hex: '#1e293b', label: 'أسود' },
];

const PEN_SIZES = [
  { value: 2.4, label: 'رفيع' },
  { value: 3.8, label: 'متوسط' },
  { value: 6, label: 'عريض' },
];

function drawStrokeOnCtx(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number) {
  if (s.points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (s.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';
    ctx.lineWidth = s.size * 6.5;
  } else if (s.tool === 'highlighter') {
    ctx.globalAlpha = 0.28;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.size * 4.8;
  } else {
    ctx.strokeStyle = s.color;
    const avgP =
      s.points.reduce((acc, pt) => acc + (pt.p || 0.5), 0) / s.points.length;
    const pressureFactor = Math.max(0.65, Math.min(1.45, avgP * 1.4));
    ctx.lineWidth = s.size * pressureFactor;
  }

  const px = (nx: number) => nx * w;
  const py = (ny: number) => ny * h;

  if (s.points.length === 1) {
    const pt = s.points[0];
    ctx.beginPath();
    ctx.moveTo(px(pt.x), py(pt.y));
    ctx.lineTo(px(pt.x) + 0.3, py(pt.y) + 0.3);
    ctx.stroke();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(px(s.points[0].x), py(s.points[0].y));
  for (let i = 1; i < s.points.length - 1; i++) {
    const midX = (px(s.points[i].x) + px(s.points[i + 1].x)) / 2;
    const midY = (py(s.points[i].y) + py(s.points[i + 1].y)) / 2;
    ctx.quadraticCurveTo(px(s.points[i].x), py(s.points[i].y), midX, midY);
  }
  const last = s.points[s.points.length - 1];
  ctx.lineTo(px(last.x), py(last.y));
  ctx.stroke();
  ctx.restore();
}

export const ScratchpadDrawer: React.FC<ScratchpadDrawerProps> = ({
  open,
  onClose,
  boardKey,
  title,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boardsRef = useRef<Map<string, Stroke[]>>(new Map());
  const redoRef = useRef<Map<string, Stroke[]>>(new Map());
  const drawingRef = useRef<Stroke | null>(null);

  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState<string>(PEN_COLORS[0].hex);
  const [size, setSize] = useState<number>(PEN_SIZES[1].value);
  const [paper, setPaper] = useState<PaperStyle>('grid');
  const [expanded, setExpanded] = useState<boolean>(false);
  const [stylusOnly, setStylusOnly] = useState<boolean>(false);
  const [sawStylus, setSawStylus] = useState<boolean>(false);
  const [counts, setCounts] = useState<{ ink: number; redo: number }>({ ink: 0, redo: 0 });

  const getStrokes = () => {
    let arr = boardsRef.current.get(boardKey);
    if (!arr) {
      arr = [];
      boardsRef.current.set(boardKey, arr);
    }
    return arr;
  };

  const getRedo = () => {
    let arr = redoRef.current.get(boardKey);
    if (!arr) {
      arr = [];
      redoRef.current.set(boardKey, arr);
    }
    return arr;
  };

  const syncCounts = () => {
    setCounts({ ink: getStrokes().length, redo: getRedo().length });
  };

  const redraw = () => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (const s of getStrokes()) {
      drawStrokeOnCtx(ctx, s, cv.width, cv.height);
    }
  };

  useEffect(() => {
    if (!open) return;
    syncCounts();
    const id = requestAnimationFrame(redraw);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, boardKey, expanded, onClose]);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>): StrokePoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / (rect.width || 1),
      y: (e.clientY - rect.top) / (rect.height || 1),
      p: e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.5,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'pen' && !sawStylus) {
      setSawStylus(true);
      setStylusOnly(true);
    }
    // Palm rejection when stylus mode is active
    if (e.pointerType === 'touch' && stylusOnly) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const stroke: Stroke = {
      tool,
      color,
      size,
      points: [getCoords(e)],
    };
    drawingRef.current = stroke;
    getStrokes().push(stroke);
    redoRef.current.set(boardKey, []);
    syncCounts();
    redraw();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    if (e.pointerType === 'touch' && stylusOnly) return;
    e.preventDefault();
    drawingRef.current.points.push(getCoords(e));
    redraw();
  };

  const handlePointerUp = () => {
    drawingRef.current = null;
  };

  const undo = () => {
    const strokes = getStrokes();
    if (strokes.length === 0) return;
    const removed = strokes.pop();
    if (removed) getRedo().push(removed);
    syncCounts();
    redraw();
  };

  const redo = () => {
    const r = getRedo();
    if (r.length === 0) return;
    const restored = r.pop();
    if (restored) getStrokes().push(restored);
    syncCounts();
    redraw();
  };

  const clearAll = () => {
    boardsRef.current.set(boardKey, []);
    redoRef.current.set(boardKey, []);
    syncCounts();
    redraw();
  };

  if (!open) return null;

  const paperBgStyle: React.CSSProperties =
    paper === 'grid'
      ? {
          backgroundColor: '#fcfdfc',
          backgroundImage:
            'linear-gradient(to right, rgba(13,68,48,0.09) 1px, transparent 1px), linear-gradient(to bottom, rgba(13,68,48,0.09) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }
      : paper === 'lined'
        ? {
            backgroundColor: '#fcfdfc',
            backgroundImage:
              'linear-gradient(to bottom, transparent 29px, rgba(13,68,48,0.14) 30px)',
            backgroundSize: '100% 30px',
          }
        : {
            backgroundColor: '#ffffff',
          };

  return (
    <div
      className={`fixed inset-0 z-50 flex ${
        expanded ? 'items-center justify-center p-2 sm:p-4' : 'items-end md:items-stretch md:justify-end'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="مسودة الحل الرقمية"
    >
      <button
        type="button"
        aria-label="إغلاق المسودة"
        onClick={onClose}
        className="fixed inset-0 cursor-pointer bg-black/45 backdrop-blur-[2px]"
      />

      <div
        className={`relative z-10 flex flex-col border border-[var(--border-hair)] bg-[var(--bg-surface)] shadow-2xl ${
          expanded
            ? 'h-[94dvh] w-full max-w-5xl rounded-2xl'
            : 'max-h-[88dvh] w-full rounded-t-3xl md:h-full md:max-h-full md:max-w-lg md:rounded-none md:rounded-r-2xl'
        } animate-sheet`}
      >
        {/* Drag handle on mobile */}
        {!expanded && (
          <div className="flex justify-center pt-2.5 pb-0.5 md:hidden">
            <div className="h-1 w-10 rounded-full bg-[var(--border-hair)]" />
          </div>
        )}

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--border-hair)] px-4 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-[var(--text-ink)]">
              مسودة الحل الرقمية
            </h3>
            <p className="truncate text-[11px] text-[var(--text-muted)]">
              {title || 'تدعم قلم التاتش واللمس مع حفظ تلقائي لكل سؤال أثناء الجلسة'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'تصغير اللوحة' : 'توسيع اللوحة'}
              aria-label={expanded ? 'تصغير اللوحة' : 'توسيع اللوحة'}
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--text-ink)] hover:bg-[var(--border-hair)]"
            >
              {expanded ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--text-ink)] hover:bg-[var(--border-hair)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="space-y-2 border-b border-[var(--border-hair)] bg-[var(--bg-canvas)]/70 px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTool('pen')}
                className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition ${
                  tool === 'pen'
                    ? 'bg-[var(--brand)] text-[var(--on-brand)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-ink)]'
                }`}
              >
                <Pen className="h-3.5 w-3.5" />
                قلم
              </button>
              <button
                type="button"
                onClick={() => setTool('highlighter')}
                className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition ${
                  tool === 'highlighter'
                    ? 'bg-[var(--accent-gold)] text-white'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-ink)]'
                }`}
              >
                تظليل
              </button>
              <button
                type="button"
                onClick={() => setTool('eraser')}
                className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition ${
                  tool === 'eraser'
                    ? 'bg-[var(--brand)] text-[var(--on-brand)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-ink)]'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" />
                ممحاة
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {PEN_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.label}
                  aria-label={`لون ${c.label}`}
                  onClick={() => {
                    setColor(c.hex);
                    if (tool === 'eraser') setTool('pen');
                  }}
                  className="h-6 w-6 rounded-full transition-transform"
                  style={{
                    backgroundColor: c.hex,
                    border:
                      color === c.hex && tool !== 'eraser'
                        ? '2px solid var(--text-ink)'
                        : '2px solid transparent',
                    transform: color === c.hex && tool !== 'eraser' ? 'scale(1.15)' : 'scale(1)',
                  }}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1">
              <span className="ml-1 text-[var(--text-muted)]">السُمك:</span>
              {PEN_SIZES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setSize(s.value)}
                  className={`rounded-md px-2 py-1 font-semibold transition ${
                    size === s.value
                      ? 'bg-[var(--brand)]/15 text-[var(--brand)] ring-1 ring-[var(--brand)]/35'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <span className="ml-1 text-[var(--text-muted)]">الخلفية:</span>
              {(
                [
                  { id: 'grid', label: 'شبكة' },
                  { id: 'lined', label: 'مسطر' },
                  { id: 'plain', label: 'أبيض' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPaper(p.id)}
                  className={`rounded-md px-2 py-1 font-semibold transition ${
                    paper === p.id
                      ? 'bg-[var(--brand)]/15 text-[var(--brand)] ring-1 ring-[var(--brand)]/35'
                      : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setStylusOnly((v) => !v)}
              className={`rounded-md px-2 py-1 font-semibold transition ${
                stylusOnly
                  ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
              }`}
              title="عند التفعيل يتجاهل لمس راحة اليد ويقبل القلم الإلكتروني فقط"
            >
              {stylusOnly ? 'قلم فقط (تجاهل اليد)' : 'قلم + لمس الإصبع'}
            </button>
          </div>
        </div>

        {/* Drawing Canvas */}
        <div className="flex-1 overflow-hidden p-3">
          <div
            className="h-full min-h-[260px] w-full overflow-hidden rounded-xl border border-[var(--border-hair)]"
            style={paperBgStyle}
          >
            <canvas
              ref={canvasRef}
              width={expanded ? 1280 : 720}
              height={expanded ? 760 : 880}
              className="block h-full w-full cursor-crosshair touch-none select-none"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border-hair)] px-4 py-3 pb-safe">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={counts.ink === 0}
              onClick={undo}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-ink)] disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              تراجع
            </button>
            <button
              type="button"
              disabled={counts.redo === 0}
              onClick={redo}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--bg-subtle)] px-3 text-xs font-semibold text-[var(--text-ink)] disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
              إعادة
            </button>
          </div>

          <button
            type="button"
            disabled={counts.ink === 0}
            onClick={clearAll}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--bad-soft)] px-3 text-xs font-semibold text-[var(--bad)] disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            مسح المسودة
          </button>
        </div>
      </div>
    </div>
  );
};
