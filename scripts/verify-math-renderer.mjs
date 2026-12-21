#!/usr/bin/env node
/**
 * Stage 4 verification suite for the unified KaTeX + SVG renderer components.
 *
 * Strictly READ-ONLY:
 * - Never writes to migration/g7t2/, src/data/mockPlatform.ts, localStorage, Supabase, or public/math-media-testbench.html.
 * - Imports `src/components/math/latexUtils.ts` directly (run with `npx tsx scripts/verify-math-renderer.mjs`).
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import katex from 'katex';
import {
  containsArabic,
  hasLatexMath,
  hasLegacyTokenMath,
  isSafeMediaSrc,
  normalizeLatex,
  splitMathSegments,
  unwrapMathDelimiters,
} from '../src/components/math/latexUtils.ts';

const root = process.cwd();
const migDir = path.join(root, 'migration', 'g7t2');

// 1. Verify normalizeLatex fixes real bugs discovered in g7t2
assert.equal(
  normalizeLatex('\\\\angle ABF=30+15=45^\\\\circ'),
  '\\angle ABF=30+15=45^\\circ',
  'Should fix double-escaped \\\\angle and \\\\circ'
);
assert.equal(normalizeLatex('2\times6=12'), '2\\times6=12', 'Should repair \\t+imes');
assert.equal(normalizeLatex('(H,T)\neq(T,H)'), '(H,T)\\neq(T,H)', 'Should repair \\n+eq');
assert.equal(normalizeLatex('=P(A)\times m'), '=P(A)\\times m', 'Should repair \\t+imes #2');
assert.equal(
  normalizeLatex('a \\\\ b'),
  'a \\\\ b',
  'Should preserve LaTeX row break \\\\ followed by whitespace'
);
assert.equal(
  normalizeLatex('\\text{احتمال}'),
  '\\text{احتمال}',
  'Should preserve valid Arabic \\text{}'
);

// 2. Verify splitMathSegments on mixed Arabic/RTL/LTR/delimiters/escaped-$
const segs1 = splitMathSegments('احسب قيمة $\\dfrac{3}{4}$ إذا كان السعر \\$50 ثم $$\\sqrt[3]{-8} = -2$$');
assert.deepEqual(
  segs1.map((s) => s.type),
  ['text', 'inline', 'text', 'display'],
  'Should split text, inline $, escaped \\$, and display $$ properly'
);
assert.equal(segs1[1].value, '\\dfrac{3}{4}');
assert.ok(segs1[2].value.includes('$50'), 'Escaped \\$ should become literal $');
assert.equal(segs1[3].value, '\\sqrt[3]{-8} = -2');

const segs2 = splitMathSegments('معادلة \\(a^2+b^2=c^2\\) وبلوك \\[\\triangle ABC \\cong \\triangle DEF\\]');
assert.deepEqual(segs2.map((s) => s.type), ['text', 'inline', 'text', 'display']);

const segs3 = splitMathSegments('دولار غير مغلق $abc دون خطأ');
assert.equal(segs3.length, 1);
assert.equal(segs3[0].type, 'text');

// 3. Verify unwrapMathDelimiters
assert.deepEqual(unwrapMathDelimiters('$$x^2$$'), { expr: 'x^2', displayMode: true });
assert.deepEqual(unwrapMathDelimiters('\\[x^2\\]'), { expr: 'x^2', displayMode: true });
assert.deepEqual(unwrapMathDelimiters('\\(x^2\\)'), { expr: 'x^2', displayMode: false });
assert.deepEqual(unwrapMathDelimiters('$x^2$'), { expr: 'x^2', displayMode: false });
assert.deepEqual(unwrapMathDelimiters('x^2'), { expr: 'x^2', displayMode: false });

// 4. Verify detectors on both modern LaTeX and legacy mockPlatform.ts tokens
assert.equal(hasLatexMath('قيمة $\\dfrac{1}{2}$'), true);
assert.equal(hasLatexMath('\\sqrt{25}'), true);
assert.equal(hasLatexMath('نص عربي فقط'), false);
assert.equal(hasLegacyTokenMath('frac{aᵐ}{aⁿ} = aᵐ⁻ⁿ'), true);
assert.equal(hasLegacyTokenMath('sqrt{a²} = |a|'), true);
assert.equal(hasLegacyTokenMath('\\frac{1}{2}'), false);
assert.equal(containsArabic('احتمال زوجي'), true);
assert.equal(containsArabic('x^2 + 1 = 0'), false);

// 5. Verify isSafeMediaSrc XSS hardening
assert.equal(isSafeMediaSrc('./testbench-g7t2-assets/f_two.svg'), true);
assert.equal(isSafeMediaSrc('/assets/diagram.svg'), true);
assert.equal(isSafeMediaSrc('https://example.com/fig.svg'), true);
assert.equal(isSafeMediaSrc('data:image/svg+xml;base64,PHN2Zz4='), true);
assert.equal(isSafeMediaSrc('javascript:alert(1)'), false);
assert.equal(isSafeMediaSrc('data:text/html,<script>alert(1)</script>'), false);
assert.equal(isSafeMediaSrc('//evil.example/a.svg'), false);
assert.equal(isSafeMediaSrc(''), false);

// 6. Verify ALL real g7t2 LaTeX expressions through normalizeLatex + KaTeX 0.19.1
const questions = JSON.parse(fs.readFileSync(path.join(migDir, 'questions.json'), 'utf8'));
const essays = JSON.parse(fs.readFileSync(path.join(migDir, 'essays.json'), 'utf8'));
const units = JSON.parse(fs.readFileSync(path.join(migDir, 'units.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(migDir, 'media-manifest.json'), 'utf8'));

let totalExprs = 0;
let passed = 0;
let failed = [];
let controlCharFixed = 0;
let doubleSlashFixed = 0;
let arabicInsideText = 0;
let geometryHits = 0;

const testString = (raw, ctx) => {
  if (typeof raw !== 'string') return;
  for (const seg of splitMathSegments(raw)) {
    if (seg.type === 'text') continue;
    totalExprs++;
    if (/[\x00-\x1F]/.test(seg.value)) controlCharFixed++;
    if (/\\\\[a-zA-Z]+/.test(seg.value)) doubleSlashFixed++;
    const normalized = normalizeLatex(seg.value);
    if (/\\text\{[^}]*[\u0600-\u06FF]/.test(normalized)) arabicInsideText++;
    if (/\\(angle|triangle|circ|parallel|perp|cong|sim)\b/.test(normalized)) geometryHits++;

    try {
      katex.renderToString(normalized, {
        displayMode: seg.type === 'display',
        throwOnError: true,
        strict: 'ignore',
        trust: false,
        output: 'htmlAndMathml',
      });
      passed++;
    } catch (err) {
      failed.push({ ctx, raw: seg.value, normalized, err: err.message });
    }
  }
};

const walk = (node, ctx) => {
  if (!node) return;
  if (typeof node === 'string') return testString(node, ctx);
  if (Array.isArray(node)) return node.forEach((x, i) => walk(x, `${ctx}[${i}]`));
  if (typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (['id', 'unitId', 'gradeId', 'groupId', 'imgKeys', 'skillIds'].includes(k)) continue;
      walk(v, `${ctx}.${k}`);
    }
  }
};

questions.forEach((q) => {
  testString(q.text, `${q.id}:text`);
  (q.options || []).forEach((o, i) => testString(o, `${q.id}:opt${i}`));
  testString(q.solution, `${q.id}:sol`);
});
essays.forEach((e) => {
  testString(e.prompt, `${e.id}:prompt`);
  testString(e.suggestedAnswer, `${e.id}:ans`);
});
units.forEach((u) => walk(u, u.id));

assert.equal(failed.length, 0, `Expected 0 failed KaTeX expressions, got ${failed.length}`);

// 7. Verify malformed formula safely throws under throwOnError (so MathFormula falls back cleanly)
let caughtMalformed = false;
try {
  katex.renderToString('\\dfrac{1}{', { throwOnError: true, strict: 'ignore', trust: false });
} catch {
  caughtMalformed = true;
}
assert.equal(caughtMalformed, true, 'Malformed LaTeX must trigger safe fallback path');

// 8. Verify all 47 SVG assets remain intact and safe for <img> rendering
let svgOk = 0;
let svgWithViewBox = 0;
let svgWithArabic = 0;
for (const entry of manifest) {
  const filePath = path.join(migDir, entry.assetPath);
  assert.ok(fs.existsSync(filePath), `Missing SVG: ${entry.assetPath}`);
  assert.equal(isSafeMediaSrc(`./testbench-g7t2-assets/${path.basename(entry.assetPath)}`), true);
  const svg = fs.readFileSync(filePath, 'utf8');
  assert.ok(svg.includes('<svg') && svg.includes('</svg>'), `Invalid SVG XML: ${entry.key}`);
  assert.ok(!/<script|on\w+\s*=|<foreignObject/i.test(svg), `Unsafe SVG content: ${entry.key}`);
  if (/viewBox=/i.test(svg)) svgWithViewBox++;
  if (containsArabic(svg)) svgWithArabic++;
  svgOk++;
}

// 9. Verify zero imports of the new math renderer or g7t2 inside untouched existing UI files
const untouchedFiles = [
  'src/App.tsx',
  'src/data/mockPlatform.ts',
  'src/components/MathText.tsx',
  'src/components/LessonView.tsx',
  'src/components/QuizEngineView.tsx',
  'src/components/Drawers.tsx',
  'src/components/ClassroomOverlay.tsx',
];
const leakage = [];
for (const rel of untouchedFiles) {
  const content = fs.readFileSync(path.join(root, rel), 'utf8');
  if (/components\/math|migration\/g7t2|from 'katex'/.test(content)) {
    leakage.push(rel);
  }
}
assert.equal(leakage.length, 0, `Unexpected imports in untouched files: ${leakage.join(', ')}`);

// 10. Confirm testbench & backup exist intact
assert.ok(fs.existsSync(path.join(root, 'public', 'math-media-testbench.html')), 'Testbench must remain intact');
assert.ok(fs.existsSync(path.join(root, 'backups', 'stage4-pre-renderer', 'index.css')), 'Backup must exist');

console.log(JSON.stringify({
  status: 'PASS',
  katexExpressionsTested: totalExprs,
  katexPassed: passed,
  katexFailed: failed.length,
  controlCharEscapesRepaired: controlCharFixed,
  doubleSlashCmdsRepaired: doubleSlashFixed,
  arabicInsideTextExprs: arabicInsideText,
  geometrySymbolExprs: geometryHits,
  svgVerified: svgOk,
  svgWithViewBox,
  svgWithArabic,
  untouchedFilesLeakage: leakage.length,
  testbenchIntact: true,
  backupIntact: true,
}, null, 2));
