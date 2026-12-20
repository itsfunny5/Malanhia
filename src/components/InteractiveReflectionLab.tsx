import React, { useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';

type AxisType = 'x' | 'y' | 'origin';

interface Point {
  label: string;
  x: number;
  y: number;
}

const INITIAL_POINTS: Point[] = [
  { label: 'أ', x: 2, y: 1 },
  { label: 'ب', x: 5, y: 1 },
  { label: 'ج', x: 3, y: 4 },
];

const AXES: { id: AxisType; label: string; rule: string; insight: string }[] = [
  {
    id: 'x',
    label: 'محور السينات',
    rule: '(x, y) → (x, −y)',
    insight: 'لاحظ أن الإحداثي السيني (x) يبقى ثابتاً بينما تتغير إشارة الإحداثي الصادي (y) فقط.',
  },
  {
    id: 'y',
    label: 'محور الصادات',
    rule: '(x, y) → (−x, y)',
    insight: 'لاحظ أن الإحداثي الصادي (y) يبقى ثابتاً بينما تتغير إشارة الإحداثي السيني (x) فقط.',
  },
  {
    id: 'origin',
    label: 'نقطة الأصل',
    rule: '(x, y) → (−x, −y)',
    insight: 'لاحظ أن إشارتي السيني والصادي تتغيران معاً كأن الشكل دار نصف دورة (180°).',
  },
];

const GRID_MIN = -6;
const GRID_MAX = 6;
const SIZE = 360;
const STEP = SIZE / (GRID_MAX - GRID_MIN);

const toSvgX = (x: number) => (x - GRID_MIN) * STEP;
const toSvgY = (y: number) => (GRID_MAX - y) * STEP;

interface InteractiveReflectionLabProps {
  onInteract?: () => void;
}

export const InteractiveReflectionLab: React.FC<InteractiveReflectionLabProps> = ({ onInteract }) => {
  const [axis, setAxis] = useState<AxisType>('x');
  const [points, setPoints] = useState<Point[]>(INITIAL_POINTS);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const reflect = (p: Point): Point => {
    if (axis === 'x') return { label: `${p.label}′`, x: p.x, y: -p.y };
    if (axis === 'y') return { label: `${p.label}′`, x: -p.x, y: p.y };
    return { label: `${p.label}′`, x: -p.x, y: -p.y };
  };

  const reflected = points.map(reflect);
  const activeAxis = AXES.find((a) => a.id === axis)!;

  const updatePointFromEvent = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingIdx === null || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * SIZE;
    const relY = ((e.clientY - rect.top) / rect.height) * SIZE;
    const gx = Math.max(GRID_MIN + 1, Math.min(GRID_MAX - 1, Math.round(relX / STEP + GRID_MIN)));
    const gy = Math.max(GRID_MIN + 1, Math.min(GRID_MAX - 1, Math.round(GRID_MAX - relY / STEP)));

    setPoints((prev) => prev.map((pt, idx) => (idx === draggingIdx ? { ...pt, x: gx, y: gy } : pt)));
    onInteract?.();
  };

  const polyStr = (pts: Point[]) => pts.map((p) => `${toSvgX(p.x)},${toSvgY(p.y)}`).join(' ');

  const gridLines = [];
  for (let i = GRID_MIN; i <= GRID_MAX; i++) {
    gridLines.push(i);
  }

  return (
    <div className="surface-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold">معمل الانعكاس التفاعلي</h3>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-muted)' }}>
            اسحب النقاط (أ، ب، ج) باللمس أو الماوس لمشاهدة تغيّر الإحداثيات لحظياً.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPoints(INITIAL_POINTS)}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 min-h-[40px] text-xs font-medium cursor-pointer transition-colors"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--text-ink)',
            border: '1px solid var(--border-hair)',
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          إعادة الضبط
        </button>
      </div>

      {/* Axis segmented buttons */}
      <div
        className="grid grid-cols-3 gap-1 p-1 rounded-xl"
        style={{ backgroundColor: 'var(--bg-subtle)' }}
        role="tablist"
        aria-label="اختيار محور الانعكاس"
      >
        {AXES.map((item) => {
          const active = axis === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setAxis(item.id);
                onInteract?.();
              }}
              className="min-h-[40px] rounded-lg px-2 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-all"
              style={
                active
                  ? {
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--brand)',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
                    }
                  : { color: 'var(--text-muted)' }
              }
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-4 items-center">
        {/* Coordinate grid */}
        <div
          className="rounded-xl p-2 mx-auto w-full max-w-[380px]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            border: '1px solid var(--border-hair)',
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="w-full h-auto touch-none select-none"
            style={{ direction: 'ltr' }}
            onPointerMove={updatePointFromEvent}
            onPointerUp={() => setDraggingIdx(null)}
            onPointerCancel={() => setDraggingIdx(null)}
            onPointerLeave={() => setDraggingIdx(null)}
          >
            {/* Minor grid */}
            {gridLines.map((n) => (
              <g key={n}>
                <line
                  x1={toSvgX(n)}
                  y1={0}
                  x2={toSvgX(n)}
                  y2={SIZE}
                  stroke="var(--border-hair)"
                  strokeWidth={n === 0 ? 0 : 1}
                />
                <line
                  x1={0}
                  y1={toSvgY(n)}
                  x2={SIZE}
                  y2={toSvgY(n)}
                  stroke="var(--border-hair)"
                  strokeWidth={n === 0 ? 0 : 1}
                />
              </g>
            ))}

            {/* Axes */}
            <line
              x1={0}
              y1={toSvgY(0)}
              x2={SIZE}
              y2={toSvgY(0)}
              stroke={axis === 'x' ? '#a97a1f' : 'var(--text-muted)'}
              strokeWidth={axis === 'x' ? 3 : 1.5}
            />
            <line
              x1={toSvgX(0)}
              y1={0}
              x2={toSvgX(0)}
              y2={SIZE}
              stroke={axis === 'y' ? '#a97a1f' : 'var(--text-muted)'}
              strokeWidth={axis === 'y' ? 3 : 1.5}
            />

            {axis === 'origin' && (
              <circle
                cx={toSvgX(0)}
                cy={toSvgY(0)}
                r={7}
                fill="#a97a1f"
                stroke="#ffffff"
                strokeWidth={2}
              />
            )}

            {/* Axis labels */}
            <text x={SIZE - 14} y={toSvgY(0) - 8} fontSize="11" fill="var(--text-muted)" fontWeight="600">
              x
            </text>
            <text x={toSvgX(0) + 8} y={14} fontSize="11" fill="var(--text-muted)" fontWeight="600">
              y
            </text>

            {/* Connecting dashed helper lines */}
            {points.map((p, i) => (
              <line
                key={`dash-${i}`}
                x1={toSvgX(p.x)}
                y1={toSvgY(p.y)}
                x2={toSvgX(reflected[i].x)}
                y2={toSvgY(reflected[i].y)}
                stroke="var(--text-muted)"
                strokeWidth={1}
                strokeDasharray="4 4"
                opacity={0.45}
              />
            ))}

            {/* Reflected polygon */}
            <polygon
              points={polyStr(reflected)}
              fill="rgba(169, 122, 31, 0.16)"
              stroke="#a97a1f"
              strokeWidth={2}
              strokeDasharray="5 3"
            />

            {/* Original polygon */}
            <polygon
              points={polyStr(points)}
              fill="rgba(13, 68, 48, 0.18)"
              stroke="#0d4430"
              strokeWidth={2.2}
            />

            {/* Reflected points */}
            {reflected.map((p, i) => (
              <g key={`ref-${i}`}>
                <circle cx={toSvgX(p.x)} cy={toSvgY(p.y)} r={5} fill="#a97a1f" stroke="#fff" strokeWidth={1.5} />
                <text
                  x={toSvgX(p.x) + 8}
                  y={toSvgY(p.y) - 7}
                  fontSize="12"
                  fontWeight="700"
                  fill="#a97a1f"
                >
                  {p.label}
                </text>
              </g>
            ))}

            {/* Draggable original points */}
            {points.map((p, i) => (
              <g
                key={`pt-${i}`}
                className="cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);
                  setDraggingIdx(i);
                }}
              >
                <circle cx={toSvgX(p.x)} cy={toSvgY(p.y)} r={16} fill="transparent" />
                <circle
                  cx={toSvgX(p.x)}
                  cy={toSvgY(p.y)}
                  r={draggingIdx === i ? 9 : 7}
                  fill="#0d4430"
                  stroke="#ffffff"
                  strokeWidth={2.5}
                />
                <text
                  x={toSvgX(p.x) + 10}
                  y={toSvgY(p.y) - 9}
                  fontSize="12.5"
                  fontWeight="700"
                  fill="var(--text-ink)"
                >
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
        </div>

        {/* Live table and rule insight */}
        <div className="space-y-3">
          <div
            className="rounded-xl p-3 text-center"
            style={{ backgroundColor: 'var(--bg-subtle)', border: '1px solid var(--border-hair)' }}
          >
            <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
              القاعدة المستخدمة
            </div>
            <div className="math-expr font-bold text-base" style={{ color: 'var(--brand)' }}>
              {activeAxis.rule}
            </div>
          </div>

          <div className="overflow-hidden rounded-xl" style={{ border: '1px solid var(--border-hair)' }}>
            <table className="w-full text-sm tabular-nums">
              <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <tr>
                  <th className="py-2 px-3 text-right font-semibold text-xs">النقطة</th>
                  <th className="py-2 px-3 text-center font-semibold text-xs">الأصل</th>
                  <th className="py-2 px-3 text-center font-semibold text-xs">الصورة</th>
                </tr>
              </thead>
              <tbody>
                {points.map((p, i) => (
                  <tr key={p.label} style={{ borderTop: '1px solid var(--border-hair)' }}>
                    <td className="py-2 px-3 font-semibold">{p.label}</td>
                    <td className="py-2 px-3 text-center">
                      <span className="math-expr text-xs">
                        ({p.x}, {p.y})
                      </span>
                    </td>
                    <td className="py-2 px-3 text-center font-semibold" style={{ color: 'var(--accent-gold)' }}>
                      <span className="math-expr text-xs">
                        ({reflected[i].x}, {reflected[i].y})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {activeAxis.insight}
          </p>
        </div>
      </div>
    </div>
  );
};
