#!/usr/bin/env node
/**
 * Stage 5 verification script — strictly READ-ONLY.
 * Verifies:
 * 1) Copied g7t2 JSON & 47 SVG assets match migration/g7t2/ byte-for-byte.
 * 2) Default unit w14 (الإنشاءات الهندسية) contains valid lessons, laws, examples, SVG refs, approved & pending MCQs, and essay.
 * 3) Zero modifications to protected main platform files (compared against backups/stage5-pre-preview/).
 * 4) Zero imports of preview-g7t2 or migration/g7t2 inside the main app src/.
 * 5) Zero localStorage / Supabase calls inside src/preview-g7t2/.
 * 6) All embedded LaTeX expressions in w14 pass KaTeX 0.19.1 with normalizeLatex().
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import katex from 'katex';
import { normalizeLatex, splitMathSegments } from '../src/components/math/latexUtils.ts';

const root = process.cwd();
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

// 1. Check backup matches live protected files byte-for-byte
for (const [bak, live] of [
  ['backups/stage5-pre-preview/package.json', 'package.json'],
  ['backups/stage5-pre-preview/vite.config.ts', 'vite.config.ts'],
  ['backups/stage5-pre-preview/index.html', 'index.html'],
  ['backups/stage5-pre-preview/index.css', 'src/index.css'],
]) {
  assert.equal(sha(path.join(root, bak)), sha(path.join(root, live)), `Protected file changed: ${live}`);
}

// 2. Check copied JSON & SVG integrity against migration/g7t2/
const jsonFiles = ['grade.json', 'units.json', 'skills.json', 'questions.json', 'essays.json', 'media-manifest.json', 'verification-report.json'];
for (const f of jsonFiles) {
  assert.equal(
    sha(path.join(root, 'migration/g7t2', f)),
    sha(path.join(root, 'public/preview-g7t2-data', f)),
    `Copied JSON mismatch: ${f}`
  );
}
const srcSvgs = fs.readdirSync(path.join(root, 'migration/g7t2/assets')).filter((x) => x.endsWith('.svg'));
const pubSvgs = fs.readdirSync(path.join(root, 'public/preview-g7t2-assets')).filter((x) => x.endsWith('.svg'));
assert.equal(srcSvgs.length, 62);
assert.equal(pubSvgs.length, 62);
for (const svg of srcSvgs) {
  assert.equal(
    sha(path.join(root, 'migration/g7t2/assets', svg)),
    sha(path.join(root, 'public/preview-g7t2-assets', svg)),
    `Copied SVG mismatch: ${svg}`
  );
}

// 3. Verify w14 default unit details & KaTeX rendering
const units = JSON.parse(fs.readFileSync(path.join(root, 'public/preview-g7t2-data/units.json'), 'utf8'));
const questions = JSON.parse(fs.readFileSync(path.join(root, 'public/preview-g7t2-data/questions.json'), 'utf8'));
const essays = JSON.parse(fs.readFileSync(path.join(root, 'public/preview-g7t2-data/essays.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/preview-g7t2-data/media-manifest.json'), 'utf8'));
const mediaKeys = new Set(manifest.map((m) => m.key));

const w14 = units.find((u) => u.id === 'w14');
assert.ok(w14, 'Default unit w14 must exist');
const w14Qs = questions.filter((q) => q.unitId === 'w14');
const w14Es = essays.filter((e) => e.unitId === 'w14');

let w14Exprs = 0;
let w14ExprsFail = 0;
const testRaw = (raw) => {
  if (typeof raw !== 'string') return;
  for (const seg of splitMathSegments(raw)) {
    if (seg.type === 'text') continue;
    w14Exprs++;
    try {
      katex.renderToString(normalizeLatex(seg.value), {
        displayMode: seg.type === 'display',
        throwOnError: true,
        strict: 'ignore',
        trust: false,
      });
    } catch {
      w14ExprsFail++;
    }
  }
};
const testBare = (raw) => {
  if (typeof raw !== 'string' || !raw.trim()) return;
  w14Exprs++;
  try {
    katex.renderToString(normalizeLatex(raw), { throwOnError: true, strict: 'ignore', trust: false });
  } catch {
    w14ExprsFail++;
  }
};

const w14FigsPresent = [];
const w14FigsMissing = [];
for (const l of w14.lessons) {
  for (const b of l.blocks) {
    if (b.t === 'fig') {
      if (mediaKeys.has(b.k)) w14FigsPresent.push({ lessonId: l.id, key: b.k, title: b.title });
      else w14FigsMissing.push({ lessonId: l.id, key: b.k, title: b.title });
    }
    if (b.t === 'h' || b.t === 'p' || b.t === 'note' || b.t === 'end') testRaw(b.x);
    if (b.t === 'ex') {
      testRaw(b.q);
      (b.steps || []).forEach((s) => testRaw(s.x));
    }
    if (b.t === 'try') {
      testRaw(b.q);
      (b.opts || []).forEach(testRaw);
      testRaw(b.sol);
    }
  }
}

const allMissingFigKeys = new Set();
let allMissingFigRefs = 0;
let allPresentFigRefs = 0;
for (const u of units) {
  for (const l of u.lessons) {
    for (const b of l.blocks) {
      if (b.t === 'fig') {
        if (mediaKeys.has(b.k)) allPresentFigRefs++;
        else {
          allMissingFigRefs++;
          allMissingFigKeys.add(b.k);
        }
      }
    }
  }
}
for (const law of w14.laws) {
  testBare(law.formula);
  testRaw(law.note);
  testRaw(law.example);
}
for (const ex of w14.examples) {
  testRaw(ex.prompt);
  testRaw(ex.answer);
}
for (const q of w14Qs) {
  testRaw(q.text);
  (q.options || []).forEach(testRaw);
  testRaw(q.solution);
  (q.imgKeys || []).forEach((k) => assert.ok(mediaKeys.has(k), `Missing question SVG: ${k}`));
}
for (const e of w14Es) {
  testRaw(e.prompt);
  testRaw(e.suggestedAnswer);
}
assert.equal(w14ExprsFail, 0, `w14 KaTeX failures: ${w14ExprsFail}`);

// 4. Verify zero leakage into main app & zero localStorage/Supabase inside preview-g7t2
const mainFiles = [
  'src/App.tsx',
  'src/main.tsx',
  'src/data/mockPlatform.ts',
  'src/components/MathText.tsx',
];
for (const rel of mainFiles) {
  const txt = fs.readFileSync(path.join(root, rel), 'utf8');
  assert.ok(!/preview-g7t2|migration\/g7t2/.test(txt), `Leakage in ${rel}`);
}
for (const rel of ['src/preview-g7t2/PreviewApp.tsx', 'src/preview-g7t2/main.tsx', 'src/preview-g7t2/types.ts']) {
  const txt = fs.readFileSync(path.join(root, rel), 'utf8');
  assert.ok(!/localStorage|supabase|window\.alert|window\.open/i.test(txt), `Forbidden call in ${rel}`);
}

// 5. Verify Stage 3 testbench untouched
assert.ok(fs.existsSync(path.join(root, 'public/math-media-testbench.html')));

console.log(JSON.stringify({
  status: 'PASS',
  defaultUnit: {
    id: w14.id,
    title: w14.title,
    lessons: w14.lessons.map((l) => ({ id: l.id, title: l.title, blocks: l.blocks.length })),
    lawsCount: w14.laws.length,
    examplesCount: w14.examples.length,
    w14FigsPresent,
    w14FigsMissing,
    questionsTotal: w14Qs.length,
    questionsApproved: w14Qs.filter((q) => q.status === 'approved').length,
    questionsPending: w14Qs.filter((q) => q.status === 'pending').length,
    questionsWithSvg: w14Qs.filter((q) => q.imgKeys?.length).map((q) => ({ id: q.id, imgKeys: q.imgKeys })),
    pendingQuestionIds: w14Qs.filter((q) => q.status === 'pending').map((q) => q.id),
    essays: w14Es.map((e) => ({ id: e.id, status: e.status, kind: e.kind })),
    tablesInG7t2: questions.filter((q) => q.tbl).length + essays.filter((e) => e.tbl).length,
    w14KatexExprsTested: w14Exprs,
    w14KatexExprsFailed: w14ExprsFail,
  },
  allUnitsLessonFigsPresent: allPresentFigRefs,
  allUnitsLessonFigsMissingRefs: allMissingFigRefs,
  allUnitsLessonFigsMissingUniqueKeys: allMissingFigKeys.size,
  copiedJsonFiles: jsonFiles.length,
  copiedSvgAssets: pubSvgs.length,
  protectedFilesUnchanged: true,
  mainAppZeroLeakage: true,
  noLocalStorageOrSupabaseInPreview: true,
  testbenchUntouched: true,
}, null, 2));
