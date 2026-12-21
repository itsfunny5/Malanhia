import React from 'react';
import type { StructuredTable } from '../../types';
import { MathFormula } from './MathFormula';
import { RichMathText } from './RichMathText';
import { SvgMediaGallery, type SvgMediaItem } from './SvgMedia';

export type MathContentVariant = 'default' | 'law' | 'example' | 'solution' | 'question' | 'essay';

export interface MathContentBlockProps {
  /** Visual role for reuse across lessons, laws, examples, questions, solutions, and essays. */
  variant?: MathContentVariant;
  /** Optional short Arabic heading/label (e.g. "القانون", "مثال محلول", "الحل النموذجي"). */
  label?: string;
  /** Mixed Arabic prose + inline/display LaTeX expressions (`$...$`, `$$...$$`, etc.). */
  text?: string;
  /** Optional standalone formula displayed centered below the text. */
  math?: string;
  /** Display standalone formula in KaTeX display mode. Default: true. */
  mathDisplayMode?: boolean;
  /** Optional ordered solution/explanation steps supporting mixed Arabic + math. */
  steps?: string[];
  /** Optional list of SVG/image diagrams rendered responsively below the text. */
  media?: SvgMediaItem[];
  /** Optional structured table supporting mixed Arabic + math inside headers and cells. */
  table?: StructuredTable;
  /** Optional subtle note shown at the bottom of the block. */
  footerNote?: string;
  /** Extra CSS classes for the outer container. */
  className?: string;
  /** Allow zooming attached diagrams. Default: true. */
  allowZoom?: boolean;
}

const VARIANT_STYLES: Record<
  MathContentVariant,
  { backgroundColor: string; borderColor: string; labelColor: string }
> = {
  default: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    labelColor: 'var(--brand)',
  },
  law: {
    backgroundColor: 'var(--bg-subtle)',
    borderColor: 'var(--accent-gold)',
    labelColor: 'var(--accent-gold)',
  },
  example: {
    backgroundColor: 'var(--bg-surface)',
    borderColor: 'var(--border-hair)',
    labelColor: 'var(--brand)',
  },
  solution: {
    backgroundColor: 'var(--ok-soft)',
    borderColor: 'var(--border-hair)',
    labelColor: 'var(--ok)',
  },
  question: {
    backgroundColor: 'var(--bg-surface)',
    borderColor: 'var(--border-hair)',
    labelColor: 'var(--brand)',
  },
  essay: {
    backgroundColor: 'var(--bg-surface)',
    borderColor: 'var(--border-hair)',
    labelColor: 'var(--brand)',
  },
};

/**
 * Composable academic content block combining Arabic prose, KaTeX equations,
 * step-by-step solutions, structured tables, and responsive SVG diagrams.
 * Built for future adoption across lessons, explanations, examples, and assessments
 * without altering any existing screen today.
 */
export const MathContentBlock: React.FC<MathContentBlockProps> = ({
  variant = 'default',
  label,
  text,
  math,
  mathDisplayMode = true,
  steps,
  media,
  table,
  footerNote,
  className = '',
  allowZoom = true,
}) => {
  const palette = VARIANT_STYLES[variant];
  const isBoxed = variant !== 'default';
  const hasTable =
    table &&
    ((Array.isArray(table.headers) && table.headers.length > 0) ||
      (Array.isArray(table.rows) && table.rows.length > 0));

  return (
    <div
      dir="rtl"
      className={`min-w-0 ${isBoxed ? 'rounded-2xl border p-4 sm:p-5' : ''} ${className}`}
      style={
        isBoxed
          ? {
              backgroundColor: palette.backgroundColor,
              borderColor: palette.borderColor,
            }
          : undefined
      }
    >
      {label && (
        <div
          className="text-xs sm:text-sm font-bold mb-2 leading-snug"
          style={{ color: palette.labelColor }}
        >
          {label}
        </div>
      )}

      {text && (
        <RichMathText
          text={text}
          className="text-sm sm:text-[15px] leading-[1.85]"
        />
      )}

      {math && (
        <div className="my-3">
          <MathFormula expr={math} displayMode={mathDisplayMode} framed />
        </div>
      )}

      {media && media.length > 0 && <SvgMediaGallery items={media} allowZoom={allowZoom} />}

      {hasTable && table && (
        <div
          className="my-3 w-full overflow-x-auto rounded-xl border"
          style={{ borderColor: 'var(--border-hair)' }}
        >
          <table className="w-full text-sm border-collapse text-right">
            {Array.isArray(table.headers) && table.headers.length > 0 && (
              <thead style={{ backgroundColor: 'var(--bg-subtle)' }}>
                <tr>
                  {table.headers.map((header, idx) => (
                    <th
                      key={idx}
                      className="px-3 py-2 font-semibold border-b whitespace-nowrap"
                      style={{
                        borderColor: 'var(--border-hair)',
                        color: 'var(--text-ink)',
                      }}
                    >
                      <RichMathText text={String(header ?? '')} as="span" preserveLineBreaks={false} />
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            {Array.isArray(table.rows) && table.rows.length > 0 && (
              <tbody>
                {table.rows.map((row, rIdx) => (
                  <tr
                    key={rIdx}
                    className="border-b last:border-b-0"
                    style={{ borderColor: 'var(--border-hair)' }}
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3 py-2 whitespace-nowrap"
                        style={{ color: 'var(--text-ink)' }}
                      >
                        <RichMathText text={String(cell ?? '')} as="span" preserveLineBreaks={false} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>
      )}

      {steps && steps.length > 0 && (
        <ol className="mt-3 space-y-2 list-decimal list-inside text-sm sm:text-[15px] leading-[1.85]">
          {steps.map((step, idx) => (
            <li key={idx} className="min-w-0">
              <RichMathText text={step} as="span" />
            </li>
          ))}
        </ol>
      )}

      {footerNote && (
        <div
          className="mt-3 pt-2.5 border-t text-xs sm:text-sm leading-relaxed"
          style={{
            borderColor: 'var(--border-hair)',
            color: 'var(--text-muted)',
          }}
        >
          <RichMathText text={footerNote} as="span" />
        </div>
      )}
    </div>
  );
};

export default MathContentBlock;
