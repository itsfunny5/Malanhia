/**
 * Reusable LaTeX normalization, mixed Arabic/math segmentation, and media URL validation utilities.
 * Designed for Stage 4 of the Malanhaya math platform — strictly pure & side-effect free.
 */

export type MathSegmentType = 'text' | 'inline' | 'display';

export interface MathSegment {
  type: MathSegmentType;
  value: string;
}

const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

const LATEX_DELIM_RE = /\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?:\\.|[^$\\])+\$/;

const LATEX_COMMAND_RE =
  /\\(?:d?frac|sqrt|times|div|angle|triangle|circ|parallel|perp|cong|sim|neq|leq|geq|pm|mp|pi|text|left|right|overline|underline|cdot|approx|equiv|in|notin|subset|cup|cap|sum|prod|int|lim|sin|cos|tan|log|ln)\b/;

const LEGACY_TOKEN_RE = /(?:^|[^\\])(?:frac|sqrt)\{/;

/**
 * Checks whether a string contains Arabic characters.
 */
export function containsArabic(input: string): boolean {
  return ARABIC_CHAR_RE.test(input);
}

/**
 * Repairs common real-world LaTeX corruption observed in legacy platform data:
 * 1) Single control characters created when JS/JSON strings missed escaping a backslash:
 *    - `\t` + `imes` -> `\times`, `\t` + `ext` -> `\text`, `\t` + `riangle` -> `\triangle`, `\t` + `heta` -> `\theta`
 *    - `\n` + `eq` -> `\neq`, `\n` + `ot` -> `\not`, `\n` + `eg` -> `\neg`, `\n` + `abla` -> `\nabla`
 *    - `\r` + `ight` -> `\right`, `\r` + `ho` -> `\rho`
 *    - `\f` + `rac` -> `\frac`, `\f` + `orall` -> `\forall`
 *    - `\b` + `egin` -> `\begin`, `\b` + `eta` -> `\beta`, `\b` + `ar` -> `\bar`
 * 2) Double-escaped command prefixes (`\\angle`, `\\circ`) while preserving `\\` row breaks
 *    followed by whitespace or newlines.
 */
export function normalizeLatex(raw: string): string {
  if (!raw) return '';
  let expr = String(raw);

  // 1) Restore corrupted control-character escapes (real bugs found in g7t2 units.json)
  expr = expr
    .replace(/\t(imes|riangle|ext|heta|au|o)(?![a-zA-Z])/g, '\\t$1')
    .replace(/\n(eq|ot|eg|abla|u)(?![a-zA-Z])/g, '\\n$1')
    .replace(/\r(ight|ho)(?![a-zA-Z])/g, '\\r$1')
    .replace(/\f(rac|orall)(?![a-zA-Z])/g, '\\f$1')
    .replace(/\b(egin|eta|ar)(?![a-zA-Z])/g, '\\b$1');

  // 2) Collapse double-escaped prefixes ONLY before known multi-letter LaTeX commands
  //    (real bug found in g7t2 w14q22:sol). Preserves `\\` row breaks inside \begin{cases}
  //    or matrices even when followed directly by a variable like `\\a_2`.
  expr = expr.replace(
    /\\\\(d?frac|sqrt|times|div|angle|triangle|circ|parallel|perp|cong|sim|neq|leq|geq|pm|mp|pi|text|left|right|overline|underline|cdot|approx|equiv|in|notin|subset|cup|cap|sum|prod|int|lim|sin|cos|tan|cot|sec|csc|log|ln|begin|end|theta|alpha|beta|gamma|delta|sigma|mu|rho|bar|hat|vec|quad|qquad|Rightarrow|Leftarrow|Leftrightarrow|implies|iff|square|cdots|ldots|vdots|ddots|mathbf|mathrm|mathbb|mathcal|big|Big|bigl|bigr|Bigl|Bigr|boxed|not|to|forall|exists|emptyset|infty|deg)(?![a-zA-Z])/g,
    '\\$1'
  );

  // 3) Repair missing space after \in / \notin before line variable `l` (real bug in g8t2 x9_law_1)
  expr = expr
    .replace(/\\notinl(?![a-zA-Z])/g, '\\notin l')
    .replace(/\\inl(?![a-zA-Z])/g, '\\in l');

  return expr.trim();
}

/**
 * Splits mixed Arabic/English prose and math expressions into ordered segments.
 * Supports:
 * - `$$...$$` (display)
 * - `\[...\]` (display)
 * - `\(...\)` (inline)
 * - `$...$` (inline)
 * Safely handles escaped `\$` and preserves unclosed delimiters as literal text.
 */
export function splitMathSegments(input: string): MathSegment[] {
  const source = String(input ?? '');
  if (!source) return [];

  const segments: MathSegment[] = [];
  let textBuf = '';
  let i = 0;

  const flushText = () => {
    if (textBuf) {
      segments.push({ type: 'text', value: textBuf });
      textBuf = '';
    }
  };

  while (i < source.length) {
    // Escaped dollar sign -> literal "$"
    if (source[i] === '\\' && source[i + 1] === '$') {
      textBuf += '$';
      i += 2;
      continue;
    }

    // Display math: $$...$$
    if (source[i] === '$' && source[i + 1] === '$') {
      const end = source.indexOf('$$', i + 2);
      if (end !== -1) {
        const inner = source.slice(i + 2, end);
        if (inner.trim()) {
          flushText();
          segments.push({ type: 'display', value: inner });
          i = end + 2;
          continue;
        }
      }
      textBuf += '$$';
      i += 2;
      continue;
    }

    // Display math: \[...\]
    if (source[i] === '\\' && source[i + 1] === '[') {
      const end = source.indexOf('\\]', i + 2);
      if (end !== -1) {
        const inner = source.slice(i + 2, end);
        if (inner.trim()) {
          flushText();
          segments.push({ type: 'display', value: inner });
          i = end + 2;
          continue;
        }
      }
      textBuf += '\\[';
      i += 2;
      continue;
    }

    // Inline math: \(...\)
    if (source[i] === '\\' && source[i + 1] === '(') {
      const end = source.indexOf('\\)', i + 2);
      if (end !== -1) {
        const inner = source.slice(i + 2, end);
        if (inner.trim()) {
          flushText();
          segments.push({ type: 'inline', value: inner });
          i = end + 2;
          continue;
        }
      }
      textBuf += '\\(';
      i += 2;
      continue;
    }

    // Inline math: $...$ (respect escaped \$ inside math)
    if (source[i] === '$') {
      let end = -1;
      for (let j = i + 1; j < source.length; j++) {
        if (source[j] === '\\' && j + 1 < source.length) {
          j++;
          continue;
        }
        if (source[j] === '$') {
          end = j;
          break;
        }
      }
      if (end !== -1) {
        const inner = source.slice(i + 1, end);
        if (inner.trim().length > 0) {
          flushText();
          segments.push({ type: 'inline', value: inner });
          i = end + 1;
          continue;
        }
      }
      textBuf += '$';
      i += 1;
      continue;
    }

    textBuf += source[i];
    i += 1;
  }

  flushText();
  return segments;
}

/**
 * Returns true if the string contains LaTeX math delimiters or common LaTeX commands.
 */
export function hasLatexMath(input: string): boolean {
  if (!input) return false;
  return LATEX_DELIM_RE.test(input) || LATEX_COMMAND_RE.test(input);
}

/**
 * Returns true if the string uses the prototype's bare `frac{...}{...}` or `sqrt{...}` format.
 */
export function hasLegacyTokenMath(input: string): boolean {
  if (!input) return false;
  return LEGACY_TOKEN_RE.test(input);
}

/**
 * Strips a single pair of outer math delimiters (`$...$`, `$$...$$`, `\(...\)`, `\[...\]`)
 * when passing a standalone formula to `MathFormula`.
 */
export function unwrapMathDelimiters(input: string): { expr: string; displayMode: boolean } {
  const s = String(input ?? '').trim();
  if (s.startsWith('$$') && s.endsWith('$$') && s.length >= 4) {
    return { expr: s.slice(2, -2).trim(), displayMode: true };
  }
  if (s.startsWith('\\[') && s.endsWith('\\]') && s.length >= 4) {
    return { expr: s.slice(2, -2).trim(), displayMode: true };
  }
  if (s.startsWith('\\(') && s.endsWith('\\)') && s.length >= 4) {
    return { expr: s.slice(2, -2).trim(), displayMode: false };
  }
  if (s.startsWith('$') && s.endsWith('$') && s.length >= 2) {
    return { expr: s.slice(1, -1).trim(), displayMode: false };
  }
  return { expr: s, displayMode: false };
}

/**
 * Validates that a diagram/image URL is safe to bind to an `<img src>` element.
 * Rejects `javascript:`, `vbscript:`, protocol-relative `//`, and non-image `data:` URIs.
 */
export function isSafeMediaSrc(src: string): boolean {
  const trimmed = String(src ?? '').trim();
  if (!trimmed) return false;
  if (/[\u0000-\u001F\u007F]/.test(trimmed)) return false;

  // Relative local paths (./assets/foo.svg, ../foo.svg, /assets/foo.svg)
  if ((trimmed.startsWith('/') && !trimmed.startsWith('//')) || trimmed.startsWith('./') || trimmed.startsWith('../')) {
    return true;
  }

  // Standard web URLs
  if (/^https?:\/\//i.test(trimmed)) {
    return true;
  }

  // Safe image data URIs only
  if (/^data:image\/(?:svg\+xml|png|jpe?g|webp)(?:;charset=[^;,]+)?(?:;base64)?,/i.test(trimmed)) {
    return true;
  }

  return false;
}
