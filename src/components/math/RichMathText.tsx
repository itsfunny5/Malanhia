import React, { useMemo } from 'react';
import { MathExpr, MathSafeText } from '../MathText';
import { MathFormula } from './MathFormula';
import { hasLegacyTokenMath, splitMathSegments } from './latexUtils';

export interface RichMathTextProps {
  /** Text that may mix Arabic prose with `$...$`, `$$...$$`, `\(...\)`, or `\[...\]` LaTeX expressions. */
  text: string;
  /** Keep line breaks (`\n`) visible inside prose segments. Default: true. */
  preserveLineBreaks?: boolean;
  /** Automatically normalize corrupted escapes inside embedded LaTeX expressions. Default: true. */
  normalize?: boolean;
  /** Frame standalone display equations (`$$...$$` / `\[...\]`) in a subtle surface box. Default: false. */
  frameDisplayMath?: boolean;
  /**
   * When a string has no LaTeX delimiters (`$...$`, `\(...\)`, etc.) but uses the prototype's
   * bare `frac{...}{...}` or `sqrt{...}` format, fall back seamlessly to the existing `MathExpr`.
   * Default: true.
   */
  legacyTokens?: boolean;
  /** Extra CSS classes for the outer container. */
  className?: string;
  /** HTML wrapper tag. Default: `'div'` if block/multiline math is present, or `'span'` when requested. */
  as?: 'div' | 'span' | 'p';
  /** Optional error callback passed down to `MathFormula`. */
  onRenderError?: (expr: string, errorMessage: string) => void;
}

/**
 * Unified mixed Arabic (RTL) + Mathematics (LTR) text renderer.
 * Ready for reuse in lessons, explanations, examples, laws, MCQs, options, solutions, and essays.
 *
 * Plain prose is always rendered as safe React text nodes (never injected as HTML),
 * bare ordered pairs are automatically isolated LTR, and every math segment is
 * bidirectionally isolated (`unicode-bidi: isolate`).
 */
export const RichMathText: React.FC<RichMathTextProps> = ({
  text,
  preserveLineBreaks = true,
  normalize = true,
  frameDisplayMath = false,
  legacyTokens = true,
  className = '',
  as = 'div',
  onRenderError,
}) => {
  const segments = useMemo(() => splitMathSegments(text ?? ''), [text]);

  const hasDelimitedMath = segments.some((s) => s.type !== 'text');
  const shouldUseLegacy = !hasDelimitedMath && legacyTokens && hasLegacyTokenMath(text ?? '');

  if (!text) return null;

  const Wrapper = as;
  const lineBreakClass = preserveLineBreaks ? 'whitespace-pre-line' : '';

  if (shouldUseLegacy) {
    return (
      <Wrapper dir="rtl" className={`math-rich-text ${lineBreakClass} ${className}`}>
        <MathExpr expr={text} />
      </Wrapper>
    );
  }

  return (
    <Wrapper dir="rtl" className={`math-rich-text ${lineBreakClass} ${className}`}>
      {segments.map((seg, idx) => {
        if (seg.type === 'text') {
          return <MathSafeText key={idx} text={seg.value} />;
        }
        if (seg.type === 'display') {
          return (
            <MathFormula
              key={idx}
              expr={seg.value}
              displayMode
              normalize={normalize}
              framed={frameDisplayMath}
              onRenderError={onRenderError}
            />
          );
        }
        return (
          <MathFormula
            key={idx}
            expr={seg.value}
            displayMode={false}
            normalize={normalize}
            onRenderError={onRenderError}
          />
        );
      })}
    </Wrapper>
  );
};

export default RichMathText;
