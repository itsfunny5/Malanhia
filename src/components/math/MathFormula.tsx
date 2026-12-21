import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { normalizeLatex, unwrapMathDelimiters } from './latexUtils';

export interface MathFormulaProps {
  /** Raw LaTeX expression (with or without outer `$...$` / `$$...$$` / `\(...\)` / `\[...\]`). */
  expr: string;
  /** Render centered as a standalone block equation with horizontal scrolling on narrow screens. */
  displayMode?: boolean;
  /** Automatically normalize corrupted control chars and `\\cmd -> \cmd` prefixes. Default: true. */
  normalize?: boolean;
  /** Wrap block formula in a soft academic surface box matching the platform theme. */
  framed?: boolean;
  /** Optional extra CSS class names. */
  className?: string;
  /** Optional accessible label describing the formula. */
  ariaLabel?: string;
  /** Optional callback triggered when KaTeX fails to parse an expression. */
  onRenderError?: (expr: string, errorMessage: string) => void;
}

/**
 * Unified KaTeX 0.19.1 formula renderer.
 * - Strictly enforces `dir="ltr"` and `unicode-bidi: isolate` so math never scrambles inside RTL Arabic.
 * - Supports Arabic prose inside `\text{...}` via scoped `.katex .text` CSS rules in `src/index.css`.
 * - Hardened with `trust: false` and safe fallback rendering (never crashes the UI on malformed input).
 */
export const MathFormula: React.FC<MathFormulaProps> = ({
  expr,
  displayMode,
  normalize = true,
  framed = false,
  className = '',
  ariaLabel,
  onRenderError,
}) => {
  const result = useMemo(() => {
    const unwrapped = unwrapMathDelimiters(expr);
    const finalDisplay = displayMode ?? unwrapped.displayMode;
    const processed = normalize ? normalizeLatex(unwrapped.expr) : unwrapped.expr.trim();

    if (!processed) {
      return { ok: true as const, html: '', display: finalDisplay, raw: '' };
    }

    try {
      const html = katex.renderToString(processed, {
        displayMode: finalDisplay,
        throwOnError: true,
        strict: 'ignore',
        trust: false,
        output: 'htmlAndMathml',
      });
      return { ok: true as const, html, display: finalDisplay, raw: processed };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Invalid LaTeX expression';
      onRenderError?.(processed, message);
      return { ok: false as const, error: message, display: finalDisplay, raw: processed };
    }
  }, [expr, displayMode, normalize, onRenderError]);

  if (!result.raw) return null;

  if (!result.ok) {
    return (
      <span
        dir="ltr"
        title={result.error}
        className={`math-katex-error ${result.display ? 'block text-center my-2' : 'inline-block'} ${className}`}
        aria-label={ariaLabel || result.raw}
      >
        {result.raw}
      </span>
    );
  }

  if (result.display) {
    const inner = (
      <div
        dir="ltr"
        aria-label={ariaLabel}
        className={`math-katex-display ${framed ? 'math-katex-framed' : ''} ${className}`}
        dangerouslySetInnerHTML={{ __html: result.html }}
      />
    );
    return inner;
  }

  return (
    <span
      dir="ltr"
      aria-label={ariaLabel}
      className={`math-katex-inline ${className}`}
      dangerouslySetInnerHTML={{ __html: result.html }}
    />
  );
};

export default MathFormula;
