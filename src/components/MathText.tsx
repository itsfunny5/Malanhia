import React from 'react';

interface MathExprProps {
  expr: string;
  block?: boolean;
  className?: string;
}

/**
 * Lightweight, zero-dependency mathematical token renderer.
 * Supports stacked fractions via `frac{num}{den}` and radical bars via `sqrt{rad}`,
 * while keeping normal Unicode math expressions cleanly LTR-isolated.
 */
function renderMathTokens(input: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  const readBraced = (start: number): [string, number] | null => {
    if (input[start] !== '{') return null;
    let depth = 0;
    for (let j = start; j < input.length; j++) {
      if (input[j] === '{') depth++;
      else if (input[j] === '}') {
        depth--;
        if (depth === 0) {
          return [input.slice(start + 1, j), j + 1];
        }
      }
    }
    return null;
  };

  let buffer = '';
  const flush = () => {
    if (buffer) {
      nodes.push(<React.Fragment key={key++}>{buffer}</React.Fragment>);
      buffer = '';
    }
  };

  while (i < input.length) {
    if (input.startsWith('frac{', i)) {
      const numRes = readBraced(i + 4);
      const denRes = numRes ? readBraced(numRes[1]) : null;
      if (numRes && denRes) {
        flush();
        nodes.push(
          <span
            key={key++}
            className="inline-flex flex-col items-center justify-center align-middle mx-1 leading-[1.15]"
          >
            <span
              className="px-1.5 pb-0.5 text-[0.9em]"
              style={{ borderBottom: '1.5px solid currentColor' }}
            >
              {renderMathTokens(numRes[0])}
            </span>
            <span className="px-1.5 pt-0.5 text-[0.9em]">{renderMathTokens(denRes[0])}</span>
          </span>
        );
        i = denRes[1];
        continue;
      }
    }

    if (input.startsWith('sqrt{', i)) {
      const radRes = readBraced(i + 4);
      if (radRes) {
        flush();
        nodes.push(
          <span key={key++} className="inline-flex items-stretch align-middle mx-0.5">
            <svg
              viewBox="0 0 12 22"
              className="w-[0.72em] h-[1.28em] shrink-0 self-stretch"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M1 12.5 L3.2 11 L6 20 L11.5 1.4" />
            </svg>
            <span
              className="px-1 pt-[0.08em] leading-[1.18]"
              style={{ borderTop: '1.5px solid currentColor', marginLeft: '-1px' }}
            >
              {renderMathTokens(radRes[0])}
            </span>
          </span>
        );
        i = radRes[1];
        continue;
      }
    }

    buffer += input[i];
    i++;
  }
  flush();
  return nodes;
}

export const MathExpr: React.FC<MathExprProps> = ({ expr, block = false, className = '' }) => {
  const content = renderMathTokens(expr);

  if (block) {
    return (
      <div
        className={`w-full overflow-x-auto rounded-xl px-4 py-4 text-center ${className}`}
        style={{
          backgroundColor: 'var(--bg-subtle)',
          border: '1px solid var(--border-hair)',
        }}
      >
        <span className="math-expr text-lg sm:text-xl font-semibold whitespace-nowrap tracking-wide inline-flex items-center justify-center flex-wrap gap-y-1">
          {content}
        </span>
      </div>
    );
  }
  return <span className={`math-expr ${className}`}>{content}</span>;
};

const PAIR_ATOM = String.raw`[−+\-]?[A-Za-z0-9]+(?:\.[0-9]+)?[′']?`;
const SINGLE_PAIR = String.raw`(?:\{\s*)?(?:[A-Za-z][′']?)?\(\s*${PAIR_ATOM}\s*[,،]\s*${PAIR_ATOM}\s*\)(?:\s*\})?`;
const ORDERED_PAIR_RUN_RE = new RegExp(
  `${SINGLE_PAIR}(?:\\s*(?:→|⇒|->)\\s*${SINGLE_PAIR})*`,
  'g'
);

/**
 * Splits plain Arabic text into prose chunks and LTR-isolated ordered-pair chunks
 * (e.g. `(4, −3)`, `(−3, 5) → (3, 5)`, `{(5, 3)}`, `A(2,0)`, `(−3 ، 0)`).
 * Prevents Unicode BiDi from reversing coordinate order inside RTL sentences.
 */
export function splitOrderedPairs(input: string): { isPair: boolean; value: string }[] {
  const source = String(input ?? '');
  if (!source) return [];

  const parts: { isPair: boolean; value: string }[] = [];
  let last = 0;
  ORDERED_PAIR_RUN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = ORDERED_PAIR_RUN_RE.exec(source)) !== null) {
    if (match.index > last) {
      parts.push({ isPair: false, value: source.slice(last, match.index) });
    }
    parts.push({ isPair: true, value: match[0] });
    last = match.index + match[0].length;
  }

  if (last < source.length) {
    parts.push({ isPair: false, value: source.slice(last) });
  }
  return parts;
}

/**
 * Renders Arabic prose while isolating every ordered pair in strict `dir="ltr"`
 * so coordinates match equation boxes and answer options consistently in the same question.
 */
export const MathSafeText: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => {
  const parts = splitOrderedPairs(text);
  return (
    <span className={className}>
      {parts.map((part, idx) =>
        part.isPair ? (
          <span key={idx} dir="ltr" className="math-expr">
            {part.value}
          </span>
        ) : (
          <React.Fragment key={idx}>{part.value}</React.Fragment>
        )
      )}
    </span>
  );
};

export const BrandLogoMark: React.FC<{ className?: string }> = ({ className = 'w-7 h-7' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <rect width="64" height="64" rx="16" fill="#0d4430" />
    <path
      d="M32 32c-4-7-9-12-15-12a12 12 0 0 0 0 24c6 0 11-5 15-12s9-12 15-12a12 12 0 0 1 0 24c-6 0-11-5-15-12z"
      fill="none"
      stroke="#dfb353"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
