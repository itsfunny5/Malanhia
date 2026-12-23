import React from 'react';
import { RichMathText } from '../../components/math';
import type { BoxPlotSeries, StructuredTableData } from '../types';

export interface ScatterChartProps {
  pts: Array<[number, number]>;
  title?: string;
  xl?: string;
  yl?: string;
}

export const ScatterChart: React.FC<ScatterChartProps> = ({ pts, title, xl, yl }) => {
  if (!pts || pts.length === 0) return null;

  const xs = pts.map((p) => Number(p[0]));
  const ys = pts.map((p) => Number(p[1]));
  const rawMinX = Math.min(...xs);
  const rawMaxX = Math.max(...xs);
  const rawMinY = Math.min(...ys);
  const rawMaxY = Math.max(...ys);

  const padX = Math.max((rawMaxX - rawMinX) * 0.12, 1);
  const padY = Math.max((rawMaxY - rawMinY) * 0.14, 1);
  const minX = rawMinX - padX;
  const maxX = rawMaxX + padX;
  const minY = rawMinY - padY;
  const maxY = rawMaxY + padY;

  const w = 360;
  const h = 230;
  const ml = 42;
  const mr = 18;
  const mt = 18;
  const mb = 36;
  const pw = w - ml - mr;
  const ph = h - mt - mb;

  const sx = (x: number) => ml + ((x - minX) / (maxX - minX || 1)) * pw;
  const sy = (y: number) => mt + ph - ((y - minY) / (maxY - minY || 1)) * ph;

  const xTicks = 4;
  const yTicks = 4;

  return (
    <figure className="my-3 rounded-xl border border-[var(--border-hair)] bg-white p-3 text-[#10241b] shadow-sm">
      {title && (
        <figcaption className="mb-2 text-center text-sm font-semibold text-[#0d4430]">
          <RichMathText text={title} />
        </figcaption>
      )}
      <div className="overflow-x-auto" dir="ltr">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="mx-auto block w-full max-w-[400px]"
          role="img"
          aria-label={title || 'مخطط الانتشار'}
        >
          {/* Grid */}
          {Array.from({ length: yTicks + 1 }, (_, i) => {
            const val = minY + ((maxY - minY) * i) / yTicks;
            const y = sy(val);
            return (
              <g key={`yg-${i}`}>
                <line x1={ml} y1={y} x2={w - mr} y2={y} stroke="#e3ebe5" strokeWidth="1" />
                <text
                  x={ml - 6}
                  y={y + 4}
                  textAnchor="end"
                  fontSize="10"
                  fill="#50665b"
                  fontFamily="IBM Plex Sans Arabic, sans-serif"
                >
                  {Number(val.toFixed(1))}
                </text>
              </g>
            );
          })}
          {Array.from({ length: xTicks + 1 }, (_, i) => {
            const val = minX + ((maxX - minX) * i) / xTicks;
            const x = sx(val);
            return (
              <g key={`xg-${i}`}>
                <line x1={x} y1={mt} x2={x} y2={h - mb} stroke="#e3ebe5" strokeWidth="1" />
                <text
                  x={x}
                  y={h - mb + 14}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#50665b"
                  fontFamily="IBM Plex Sans Arabic, sans-serif"
                >
                  {Number(val.toFixed(1))}
                </text>
              </g>
            );
          })}

          {/* Axes */}
          <line x1={ml} y1={mt} x2={ml} y2={h - mb} stroke="#0d4430" strokeWidth="1.5" />
          <line x1={ml} y1={h - mb} x2={w - mr} y2={h - mb} stroke="#0d4430" strokeWidth="1.5" />

          {/* Labels */}
          <text
            x={ml + pw / 2}
            y={h - 6}
            textAnchor="middle"
            fontSize="11"
            fill="#0d4430"
            fontWeight="600"
          >
            {xl || 'x'}
          </text>
          <text
            x={14}
            y={mt + ph / 2}
            textAnchor="middle"
            fontSize="11"
            fill="#0d4430"
            fontWeight="600"
            transform={`rotate(-90 14 ${mt + ph / 2})`}
          >
            {yl || 'y'}
          </text>

          {/* Points */}
          {pts.map(([x, y], idx) => (
            <g key={idx}>
              <circle
                cx={sx(Number(x))}
                cy={sy(Number(y))}
                r="5"
                fill="#0d4430"
                stroke="#d8ad4f"
                strokeWidth="1.8"
              />
              <title>{`(${x}, ${y})`}</title>
            </g>
          ))}
        </svg>
      </div>
    </figure>
  );
};

export interface BoxPlotChartProps {
  list: BoxPlotSeries[];
  step?: number;
  lab?: boolean;
  title?: string;
}

export const BoxPlotChart: React.FC<BoxPlotChartProps> = ({ list, step = 5, lab = true, title }) => {
  if (!list || list.length === 0) return null;

  const allVals = list.flatMap((s) => [s.min, s.q1, s.med, s.q3, s.max]);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const safeStep = step > 0 ? step : 5;
  const minV = Math.floor(rawMin / safeStep) * safeStep;
  const maxV = Math.ceil(rawMax / safeStep) * safeStep;
  const span = maxV - minV || safeStep;

  const w = 390;
  const rowH = 54;
  const mt = 24;
  const mb = 36;
  const ml = list.some((s) => s.n) ? 62 : 22;
  const mr = 22;
  const h = mt + mb + list.length * rowH;
  const pw = w - ml - mr;
  const sx = (v: number) => ml + ((v - minV) / span) * pw;

  const ticks: number[] = [];
  for (let v = minV; v <= maxV + 0.0001; v += safeStep) {
    ticks.push(Number(v.toFixed(2)));
  }

  return (
    <figure className="my-3 rounded-xl border border-[var(--border-hair)] bg-white p-3 text-[#10241b] shadow-sm">
      {title && (
        <figcaption className="mb-2 text-center text-sm font-semibold text-[#0d4430]">
          <RichMathText text={title} />
        </figcaption>
      )}
      <div className="overflow-x-auto" dir="ltr">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="mx-auto block w-full max-w-[440px]"
          role="img"
          aria-label={title || 'مخطط الصندوق والعارضتين'}
        >
          {/* Number line & vertical grid */}
          {ticks.map((v, i) => {
            const x = sx(v);
            return (
              <g key={i}>
                <line x1={x} y1={mt} x2={x} y2={h - mb} stroke="#e3ebe5" strokeWidth="1" />
                <line x1={x} y1={h - mb} x2={x} y2={h - mb + 5} stroke="#0d4430" strokeWidth="1.5" />
                <text x={x} y={h - mb + 18} textAnchor="middle" fontSize="10" fill="#50665b">
                  {v}
                </text>
              </g>
            );
          })}
          <line x1={ml} y1={h - mb} x2={w - mr} y2={h - mb} stroke="#0d4430" strokeWidth="1.6" />

          {list.map((s, idx) => {
            const cy = mt + idx * rowH + rowH / 2;
            const boxH = 22;
            const xMin = sx(s.min);
            const xQ1 = sx(s.q1);
            const xMed = sx(s.med);
            const xQ3 = sx(s.q3);
            const xMax = sx(s.max);
            return (
              <g key={idx}>
                {s.n && (
                  <text
                    x={ml - 8}
                    y={cy + 4}
                    textAnchor="end"
                    fontSize="11"
                    fontWeight="600"
                    fill="#10241b"
                  >
                    {s.n}
                  </text>
                )}
                {/* Whiskers */}
                <line x1={xMin} y1={cy} x2={xQ1} y2={cy} stroke="#0d4430" strokeWidth="2" />
                <line x1={xQ3} y1={cy} x2={xMax} y2={cy} stroke="#0d4430" strokeWidth="2" />
                <line x1={xMin} y1={cy - 7} x2={xMin} y2={cy + 7} stroke="#0d4430" strokeWidth="2" />
                <line x1={xMax} y1={cy - 7} x2={xMax} y2={cy + 7} stroke="#0d4430" strokeWidth="2" />

                {/* Box */}
                <rect
                  x={xQ1}
                  y={cy - boxH / 2}
                  width={Math.max(xQ3 - xQ1, 2)}
                  height={boxH}
                  rx="3"
                  fill="#e6f4ea"
                  stroke="#0d4430"
                  strokeWidth="2"
                />
                {/* Median */}
                <line
                  x1={xMed}
                  y1={cy - boxH / 2}
                  x2={xMed}
                  y2={cy + boxH / 2}
                  stroke="#a97a1f"
                  strokeWidth="2.8"
                />

                {lab && (
                  <g fontSize="9.5" fill="#0d4430" fontWeight="600" textAnchor="middle">
                    <text x={xMin} y={cy - 14}>{s.min}</text>
                    <text x={xQ1} y={cy - 14}>{s.q1}</text>
                    <text x={xMed} y={cy + 23} fill="#a97a1f">{s.med}</text>
                    <text x={xQ3} y={cy - 14}>{s.q3}</text>
                    <text x={xMax} y={cy - 14}>{s.max}</text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </figure>
  );
};

export interface RichTableProps {
  tbl: StructuredTableData;
  title?: string;
}

export const RichTable: React.FC<RichTableProps> = ({ tbl, title }) => {
  if (!tbl) return null;

  if (tbl.scat?.pts?.length) {
    return (
      <ScatterChart
        pts={tbl.scat.pts}
        title={title || tbl.scat.title}
        xl={tbl.scat.xl}
        yl={tbl.scat.yl}
      />
    );
  }

  if (tbl.box?.list?.length) {
    return (
      <BoxPlotChart
        list={tbl.box.list}
        step={tbl.box.step}
        lab={tbl.box.lab}
        title={title || tbl.box.title}
      />
    );
  }

  const rows = tbl.rows ?? [];
  const head = tbl.head ?? [];
  const isStem = Boolean(tbl.stem || tbl.sl);

  if (rows.length === 0 && head.length === 0) return null;

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-[var(--border-hair)] bg-[var(--bg-surface)]">
      {title && (
        <div className="border-b border-[var(--border-hair)] bg-[var(--bg-subtle)] px-3 py-2 text-xs font-semibold text-[var(--brand)]">
          <RichMathText text={title} />
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[260px] border-collapse text-sm">
          {head.length > 0 && (
            <thead>
              <tr className="bg-[var(--bg-subtle)] text-[var(--text-ink)]">
                {head.map((h, i) => (
                  <th
                    key={i}
                    className={`border-b border-l border-[var(--border-hair)] px-3 py-2 text-center font-semibold last:border-l-0 ${
                      isStem && i === 0 ? 'w-20 bg-[var(--accent-gold-soft)]' : ''
                    }`}
                  >
                    <RichMathText text={String(h)} />
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className="border-b border-[var(--border-hair)] last:border-b-0 even:bg-[var(--bg-canvas)]/55"
              >
                {row.map((cell, cIdx) => {
                  const isHeaderCell = (tbl.rowh || isStem) && cIdx === 0;
                  const cellStr = String(cell ?? '');
                  if (isHeaderCell) {
                    return (
                      <th
                        key={cIdx}
                        scope="row"
                        className={`border-l border-[var(--border-hair)] px-3 py-2 text-center font-semibold text-[var(--text-ink)] last:border-l-0 ${
                          isStem ? 'bg-[var(--accent-gold-soft)]/60 tabular-nums' : 'bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <RichMathText text={cellStr} />
                      </th>
                    );
                  }
                  return (
                    <td
                      key={cIdx}
                      className={`border-l border-[var(--border-hair)] px-3 py-2 text-center tabular-nums text-[var(--text-ink)] last:border-l-0 ${
                        isStem ? 'font-math tracking-wide text-left' : ''
                      }`}
                      dir={isStem ? 'ltr' : undefined}
                    >
                      <RichMathText text={cellStr} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tbl.key && (
        <div className="border-t border-[var(--border-hair)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs text-[var(--text-muted)]">
          <RichMathText text={tbl.key} />
        </div>
      )}
    </div>
  );
};
