#!/usr/bin/env node
/**
 * Builds an ISOLATED standalone Math (KaTeX) + SVG Media Testbench using real g7t2 dry-run samples.
 *
 * Isolation guarantees:
 * - Reads migration/g7t2/*.json & migration/g7t2/assets/*.svg strictly read-only.
 * - Does NOT touch src/, mockPlatform.ts, localStorage, Supabase, or the existing student UI.
 * - Outputs strictly to public/math-media-testbench.html (+ local KaTeX woff2 & copied SVG test assets).
 */
import fs from 'node:fs';
import path from 'node:path';
import katex from 'katex';

const rootDir = process.cwd();
const migDir = path.join(rootDir, 'migration', 'g7t2');
const pubDir = path.join(rootDir, 'public');
const katexDistDir = path.join(rootDir, 'node_modules', 'katex', 'dist');
const outKatexDir = path.join(pubDir, 'testbench-katex');
const outAssetsDir = path.join(pubDir, 'testbench-g7t2-assets');
const outHtmlPath = path.join(pubDir, 'math-media-testbench.html');

const normalizeLatex = (expr) => expr.replace(/\\\\([a-zA-Z]+)/g, '\\$1');

const escapeHtml = (str) =>
  String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const renderMixedMathHtml = (raw, { applyFix = true, displayMode = false } = {}) => {
  const s = String(raw ?? '');
  const parts = [];
  let last = 0;
  const re = /\$([^$]+)\$/g;
  let m;
  while ((m = re.exec(s)) !== null) {
    if (m.index > last) {
      parts.push(escapeHtml(s.slice(last, m.index)));
    }
    const expr = applyFix ? normalizeLatex(m[1]) : m[1];
    try {
      const rendered = katex.renderToString(expr, {
        displayMode,
        throwOnError: true,
        strict: 'ignore',
        trust: false,
      });
      parts.push(`<span class="math-run" dir="ltr">${rendered}</span>`);
    } catch (err) {
      parts.push(
        `<span class="math-err" dir="ltr" title="${escapeHtml(err.message)}">⚠️ ${escapeHtml(m[1])}</span>`
      );
    }
    last = m.index + m[0].length;
  }
  if (last < s.length) parts.push(escapeHtml(s.slice(last)));
  return parts.join('');
};

// 1. Copy KaTeX CSS, JS, and woff2 fonts locally (100% offline-capable testbench)
fs.mkdirSync(path.join(outKatexDir, 'fonts'), { recursive: true });
fs.copyFileSync(path.join(katexDistDir, 'katex.min.css'), path.join(outKatexDir, 'katex.min.css'));
fs.copyFileSync(path.join(katexDistDir, 'katex.min.js'), path.join(outKatexDir, 'katex.min.js'));
let woff2Bytes = 0;
let woff2Count = 0;
for (const file of fs.readdirSync(path.join(katexDistDir, 'fonts'))) {
  if (file.endsWith('.woff2')) {
    const src = path.join(katexDistDir, 'fonts', file);
    fs.copyFileSync(src, path.join(outKatexDir, 'fonts', file));
    woff2Bytes += fs.statSync(src).size;
    woff2Count++;
  }
}

// 2. Load real g7t2 dry-run outputs (READ-ONLY)
const questions = JSON.parse(fs.readFileSync(path.join(migDir, 'questions.json'), 'utf8'));
const essays = JSON.parse(fs.readFileSync(path.join(migDir, 'essays.json'), 'utf8'));
const units = JSON.parse(fs.readFileSync(path.join(migDir, 'units.json'), 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(migDir, 'media-manifest.json'), 'utf8'));

// Copy the 47 SVG assets into public/testbench-g7t2-assets/
fs.mkdirSync(outAssetsDir, { recursive: true });
const svgMeta = manifest.map((entry) => {
  const srcPath = path.join(migDir, entry.assetPath);
  const filename = path.basename(entry.assetPath);
  fs.copyFileSync(srcPath, path.join(outAssetsDir, filename));
  const svgText = fs.readFileSync(srcPath, 'utf8');
  const vb = (svgText.match(/viewBox=["']([^"']+)["']/i) || [])[1] || '—';
  const hasArabic = /[\u0600-\u06FF]/.test(svgText);
  return { ...entry, filename, viewBox: vb, hasArabic };
});

// 3. Verify all 7,433 real expressions (raw vs normalized)
const stats = { total: 0, rawPass: 0, rawFail: 0, normPass: 0, normFail: 0 };
const scanStr = (raw) => {
  if (typeof raw !== 'string') return;
  for (const m of raw.matchAll(/\$([^$]+)\$/g)) {
    stats.total++;
    try {
      katex.renderToString(m[1], { throwOnError: true, strict: 'ignore', trust: false });
      stats.rawPass++;
    } catch {
      stats.rawFail++;
    }
    try {
      katex.renderToString(normalizeLatex(m[1]), { throwOnError: true, strict: 'ignore', trust: false });
      stats.normPass++;
    } catch {
      stats.normFail++;
    }
  }
};
for (const q of questions) {
  scanStr(q.text);
  (q.options || []).forEach(scanStr);
  scanStr(q.solution);
}
for (const e of essays) {
  scanStr(e.prompt);
  scanStr(e.suggestedAnswer);
}
const scanObj = (node) => {
  if (!node) return;
  if (typeof node === 'string') return scanStr(node);
  if (Array.isArray(node)) return node.forEach(scanObj);
  if (typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (['id', 'unitId', 'gradeId', 'groupId', 'imgKeys', 'skillIds'].includes(k)) continue;
      scanObj(v);
    }
  }
};
units.forEach(scanObj);

// 4. Pick real representative samples from g7t2
const pickQ = (id) => questions.find((q) => q.id === id);
const longestQ = questions
  .slice()
  .sort((a, b) => (b.text || '').length - (a.text || '').length)
  .find((q) => (q.text || '').includes('\\dfrac') || (q.text || '').includes('\\sqrt'));

const sampleIds = [
  'w7e4', // Longest single expression with sqrt + dfrac + powers
  'w5b8', // Negative exponents + pending reviewNotes + dfrac in solution
  'w9q14', // Real question linked with SVG f_two
  'w14q22', // The exact double-backslash solution case!
  longestQ?.id,
  questions.find((q) => (q.text || '').includes('\\sqrt[3]'))?.id,
  questions.find((q) => (q.text || '').includes('\\frac{'))?.id,
].filter((v, i, arr) => v && arr.indexOf(v) === i);

const sampleQuestions = sampleIds.map(pickQ).filter(Boolean);

// Real Arabic-inside-math samples from g7t2
const arabicMathSamples = [];
const findAr = (raw, src) => {
  if (typeof raw !== 'string') return;
  const pairs = [...raw.matchAll(/\$([^$]+)\$/g)];
  if (pairs.some((p) => /[\u0600-\u06FF]/.test(p[1]))) {
    arabicMathSamples.push({ src, raw });
  }
};
units.forEach((u) => {
  const walk = (n, s) => {
    if (!n) return;
    if (typeof n === 'string') return findAr(n, s);
    if (Array.isArray(n)) return n.forEach((x, i) => walk(x, `${s}[${i}]`));
    if (typeof n === 'object') {
      for (const [k, v] of Object.entries(n)) {
        if (['id', 'unitId', 'gradeId', 'groupId', 'imgKeys', 'skillIds'].includes(k)) continue;
        walk(v, `${s}.${k}`);
      }
    }
  };
  walk(u, u.id);
});

const sampleEssays = essays.filter((e) => e.imgKeys?.length || e.prompt.includes('\\dfrac')).slice(0, 3);
const w14q22 = pickQ('w14q22');

// Build HTML sections
const sampleQuestionsHtml = sampleQuestions
  .map((q) => {
    const imgHtml = (q.imgKeys || [])
      .map((k) => {
        const meta = svgMeta.find((m) => m.key === k);
        if (!meta) return '';
        return `<figure class="svg-frame"><img src="./testbench-g7t2-assets/${escapeHtml(meta.filename)}" alt="${escapeHtml(k)}" loading="lazy" /><figcaption>${escapeHtml(k)} · ${escapeHtml(meta.viewBox)} · ${(meta.bytes / 1024).toFixed(1)} ك.ب</figcaption></figure>`;
      })
      .join('');
    const optsHtml = (q.options || [])
      .map(
        (opt, i) =>
          `<div class="opt ${i === q.correctIndex ? 'opt-ok' : ''}"><span class="opt-key">${['أ', 'ب', 'ج', 'د'][i] || i + 1}</span><span>${renderMixedMathHtml(opt)}</span></div>`
      )
      .join('');
    const notesHtml = q.reviewNotes?.length
      ? `<div class="note"><strong>تنبيه مراجعة (status: ${escapeHtml(q.status)}):</strong> ${escapeHtml(q.reviewNotes.join(' — '))}</div>`
      : '';
    return `
      <article class="card">
        <div class="meta"><span>${escapeHtml(q.id)}</span> · <span>${escapeHtml(q.unitId)}</span> · <span>${escapeHtml(q.skill)}</span>${q.src ? ` · <span>${escapeHtml(q.src)}</span>` : ''}</div>
        <div class="q-text">${renderMixedMathHtml(q.text)}</div>
        ${imgHtml}
        <div class="opts">${optsHtml}</div>
        <div class="sol"><strong>الحل:</strong> ${renderMixedMathHtml(q.solution)}</div>
        ${notesHtml}
      </article>
    `;
  })
  .join('');

const w14CompareHtml = w14q22
  ? `
    <div class="compare-grid">
      <div class="card">
        <div class="meta bad-label">قبل التطبيع (بدون معالجة \\\\) — يفشل في KaTeX</div>
        <div class="q-text">${renderMixedMathHtml(w14q22.solution, { applyFix: false })}</div>
      </div>
      <div class="card">
        <div class="meta ok-label">بعد التطبيع (<code>\\\\cmd → \\cmd</code>) — يعمل 100%</div>
        <div class="q-text">${renderMixedMathHtml(w14q22.solution, { applyFix: true })}</div>
      </div>
    </div>
  `
  : '';

const arabicSamplesHtml = arabicMathSamples
  .map(
    (item) => `
      <div class="ar-row">
        <div class="meta">${escapeHtml(item.src)}</div>
        <div class="q-text scroll-x">${renderMixedMathHtml(item.raw)}</div>
      </div>
    `
  )
  .join('');

const essaySamplesHtml = sampleEssays
  .map((e) => {
    const imgs = (e.imgKeys || [])
      .map((k) => {
        const meta = svgMeta.find((m) => m.key === k);
        return meta
          ? `<figure class="svg-frame"><img src="./testbench-g7t2-assets/${escapeHtml(meta.filename)}" alt="${escapeHtml(k)}" loading="lazy" /><figcaption>${escapeHtml(k)} · ${escapeHtml(meta.viewBox)}</figcaption></figure>`
          : '';
      })
      .join('');
    return `
      <article class="card">
        <div class="meta">${escapeHtml(e.id)} · ${escapeHtml(e.unitTitle)} · ${escapeHtml(e.kind || '')} · ${escapeHtml(e.src || '')}</div>
        <div class="q-text">${renderMixedMathHtml(e.prompt)}</div>
        ${imgs}
        <div class="sol"><strong>الإجابة المقترحة:</strong> ${renderMixedMathHtml(e.suggestedAnswer)}</div>
      </article>
    `;
  })
  .join('');

const svgGalleryHtml = svgMeta
  .map((m) => {
    const usedCount = m.usedByQuestions.length + m.usedByEssays.length + m.usedByUnits.length;
    return `
      <figure class="svg-card" data-arabic="${m.hasArabic ? '1' : '0'}" data-name="${escapeHtml(m.key)}">
        <div class="svg-stage">
          <img src="./testbench-g7t2-assets/${escapeHtml(m.filename)}" alt="رسم ${escapeHtml(m.key)}" loading="lazy" />
        </div>
        <figcaption>
          <div class="svg-title"><code>${escapeHtml(m.key)}</code> · <span>${(m.bytes / 1024).toFixed(1)} ك.ب</span></div>
          <div class="svg-sub">viewBox: ${escapeHtml(m.viewBox)} · ${m.hasArabic ? 'نص عربي' : 'رموز'} · مستخدم ${usedCount}×</div>
          <button type="button" class="zoom-btn" data-src="./testbench-g7t2-assets/${escapeHtml(m.filename)}" data-title="${escapeHtml(m.key)} (${escapeHtml(m.viewBox)})">تكبير</button>
        </figcaption>
      </figure>
    `;
  })
  .join('');

const html = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>مختبر اختبار المعادلات والصور (معزول) — عيّنات g7t2</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="./testbench-katex/katex.min.css" />
  <style>
    :root {
      --bg: #f6f8f6; --surface: #ffffff; --subtle: #edf2ee; --ink: #10241b;
      --muted: #50665b; --border: #dce5de; --brand: #0d4430; --gold: #a97a1f;
      --ok: #146c38; --ok-bg: #e6f4ea; --bad: #b0332a; --bad-bg: #faeae8;
    }
    html.dark {
      --bg: #0b1611; --surface: #12231b; --subtle: #182e24; --ink: #e8f0eb;
      --muted: #98b0a3; --border: #233c30; --brand: #dfb353; --gold: #dfb353;
      --ok: #65d292; --ok-bg: #132c1e; --bad: #f28b82; --bad-bg: #311a18;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0; font-family: "IBM Plex Sans Arabic", Tahoma, sans-serif;
      background: var(--bg); color: var(--ink); line-height: 1.75; overflow-x: hidden;
    }
    .topbar {
      position: sticky; top: 0; z-index: 20;
      background: var(--surface); border-bottom: 1px solid var(--border);
      padding: 10px 16px; display: flex; flex-wrap: wrap; gap: 10px;
      align-items: center; justify-content: space-between;
    }
    .brand { font-weight: 700; font-size: 15px; color: var(--brand); }
    .toolbar { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    .btn {
      min-height: 36px; padding: 0 12px; border-radius: 10px; cursor: pointer;
      border: 1px solid var(--border); background: var(--subtle); color: var(--ink);
      font: inherit; font-size: 12px; font-weight: 600;
    }
    .btn.active { background: var(--brand); color: #fff; border-color: var(--brand); }
    html.dark .btn.active { color: #0f2119; }
    .viewport-shell { margin: 0 auto; transition: max-width 200ms ease; padding: 18px 16px 60px; max-width: 1180px; }
    .viewport-shell.vp-mobile { max-width: 390px; border-inline: 1px dashed var(--gold); background: var(--bg); }
    .viewport-shell.vp-tablet { max-width: 768px; border-inline: 1px dashed var(--gold); background: var(--bg); }
    .banner {
      background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
      padding: 16px 18px; margin-bottom: 18px;
    }
    .banner h1 { margin: 0 0 6px; font-size: 20px; }
    .banner p { margin: 0; font-size: 13px; color: var(--muted); }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 24px; }
    .kpi { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 12px 14px; }
    .kpi .lbl { font-size: 12px; color: var(--muted); }
    .kpi .val { font-size: 22px; font-weight: 700; color: var(--brand); margin-top: 2px; font-variant-numeric: tabular-nums; }
    h2 { font-size: 18px; margin: 28px 0 12px; }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
      padding: 16px; margin-bottom: 14px; overflow: hidden;
    }
    .meta { font-size: 12px; color: var(--muted); margin-bottom: 8px; }
    .ok-label { color: var(--ok); font-weight: 700; }
    .bad-label { color: var(--bad); font-weight: 700; }
    .q-text { font-size: 15px; overflow-x: auto; padding-bottom: 4px; }
    .math-run { display: inline-block; vertical-align: middle; margin: 0 2px; max-width: 100%; overflow-x: auto; }
    .math-err { background: var(--bad-bg); color: var(--bad); padding: 2px 6px; border-radius: 6px; font-size: 12px; }
    /* Crucial RTL rule for Arabic text inside KaTeX \\text{} */
    .katex .text { direction: rtl; unicode-bidi: isolate; font-family: "IBM Plex Sans Arabic", Tahoma, sans-serif; }
    .katex-display { overflow-x: auto; overflow-y: hidden; padding: 6px 0; }
    .opts { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-top: 12px; }
    .opt {
      display: flex; align-items: center; gap: 8px; padding: 10px 12px; border-radius: 12px;
      background: var(--subtle); border: 1px solid var(--border); font-size: 14px; overflow-x: auto;
    }
    .opt-ok { background: var(--ok-bg); border-color: var(--ok); }
    .opt-key { font-weight: 700; color: var(--brand); flex-shrink: 0; }
    .sol { margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--border); font-size: 14px; color: var(--muted); overflow-x: auto; }
    .note { margin-top: 10px; font-size: 12px; background: var(--bad-bg); color: var(--bad); padding: 8px 10px; border-radius: 10px; }
    .compare-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 12px; }
    .ar-row { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; margin-bottom: 8px; }
    .svg-frame {
      margin: 12px auto; max-width: 380px; background: #fff; border: 1px solid var(--border);
      border-radius: 12px; padding: 10px; text-align: center;
    }
    .svg-frame img { max-width: 100%; height: auto; display: block; margin: 0 auto; }
    .svg-frame figcaption { font-size: 11px; color: #50665b; margin-top: 6px; }
    .svg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 12px; }
    .svg-card { margin: 0; background: var(--surface); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; display: flex; flex-direction: column; }
    .svg-stage { background: #ffffff; padding: 10px; display: flex; align-items: center; justify-content: center; min-height: 145px; }
    .svg-stage img { max-width: 100%; height: auto; max-height: 200px; display: block; }
    .svg-card figcaption { padding: 10px 12px; border-top: 1px solid var(--border); font-size: 12px; }
    .svg-title { font-weight: 700; display: flex; justify-content: space-between; gap: 6px; }
    .svg-sub { font-size: 11px; color: var(--muted); margin-top: 2px; }
    .zoom-btn { margin-top: 8px; min-height: 32px; width: 100%; border-radius: 8px; border: 1px solid var(--border); background: var(--subtle); color: var(--ink); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
    .playground textarea { width: 100%; min-height: 82px; border-radius: 12px; border: 1px solid var(--border); background: var(--bg); color: var(--ink); padding: 10px 12px; font: inherit; font-size: 14px; }
    .pg-out { margin-top: 10px; padding: 14px; border-radius: 12px; background: var(--subtle); font-size: 16px; overflow-x: auto; min-height: 52px; }
    .modal { position: fixed; inset: 0; z-index: 50; background: rgba(0,0,0,0.65); display: none; align-items: center; justify-content: center; padding: 16px; }
    .modal.open { display: flex; }
    .modal-inner { background: #ffffff; border-radius: 16px; padding: 16px; max-width: 92vw; max-height: 90vh; overflow: auto; text-align: center; color: #10241b; }
    .modal-inner img { max-width: 100%; height: auto; display: block; margin: 0 auto; }
    .modal-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 10px; font-size: 13px; font-weight: 700; }
    .filters { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
    .filters input { flex: 1; min-width: 180px; min-height: 36px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface); color: var(--ink); font: inherit; font-size: 13px; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="brand">مختبر المعادلات (KaTeX) والصور (SVG) — معزول تماماً</div>
    <div class="toolbar">
      <button type="button" class="btn active" data-vp="desktop">كمبيوتر</button>
      <button type="button" class="btn" data-vp="tablet">تابلت (768px)</button>
      <button type="button" class="btn" data-vp="mobile">هاتف (390px)</button>
      <button type="button" class="btn" id="themeBtn">الوضع الداكن</button>
    </div>
  </header>

  <main class="viewport-shell" id="shell">
    <section class="banner">
      <h1>اختبار عارض المعادلات الرياضية وصور g7t2 (بدون دمج في التطبيق)</h1>
      <p>هذه الصفحة مستقلة تماماً وتستخدم عيّنات حقيقية من مخرجات Dry-Run الخاصة بـ <strong>g7t2</strong>. لم يُعدَّل أي ملف داخل <code>src/</code> أو <code>localStorage</code> أو Supabase.</p>
    </section>

    <section class="kpis">
      <div class="kpi"><div class="lbl">إجمالي تعبيرات LaTeX المختبرة</div><div class="val">${stats.total.toLocaleString('en-US')}</div></div>
      <div class="kpi"><div class="lbl">نجاح KaTeX قبل التطبيع</div><div class="val">${stats.rawPass.toLocaleString('en-US')} / ${stats.total.toLocaleString('en-US')}</div></div>
      <div class="kpi"><div class="lbl">نجاح KaTeX بعد التطبيع</div><div class="val">${stats.normPass.toLocaleString('en-US')} / ${stats.total.toLocaleString('en-US')}</div></div>
      <div class="kpi"><div class="lbl">صور SVG المفحوصة</div><div class="val">${svgMeta.length} / 47</div></div>
      <div class="kpi"><div class="lbl">حجم خطوط KaTeX (woff2)</div><div class="val">${(woff2Bytes / 1024).toFixed(0)} ك.ب</div></div>
    </section>

    <h2>1) معالجة الخطأ المكتشف في السؤال <code>w14q22</code> (\\\\ المزدوجة)</h2>
    ${w14CompareHtml}

    <h2>2) عيّنات حقيقية من أسئلة <code>g7t2</code> (كسور، جذور، معادلات طويلة، صورة، RTL)</h2>
    ${sampleQuestionsHtml}

    <h2>3) جميع التعبيرات التي تحتوي نصاً عربياً داخل <code>\\text{...}</code> (${arabicMathSamples.length})</h2>
    ${arabicSamplesHtml}

    <h2>4) عيّنات من المسائل المقالية الحقيقية</h2>
    ${essaySamplesHtml}

    <h2>5) مختبر تجريبي حي (اكتب أي معادلة وجرّب RTL)</h2>
    <section class="card playground">
      <textarea id="pgInput">احسب قيمة $\\sqrt{\\dfrac{25}{16}} \\times \\left(\\dfrac{-3}{5}\\right)^2 + \\sqrt[3]{-8}$ ثم قارن الناتج مع $P(\\text{زوجي})=\\dfrac{3}{6}=\\dfrac{1}{2}$</textarea>
      <div class="pg-out" id="pgOut"></div>
    </section>

    <h2>6) اختبار جميع الصور الـ 47 بصيغة SVG</h2>
    <div class="filters">
      <input type="search" id="svgSearch" placeholder="ابحث باسم الصورة (مثال: f_c1 أو f_two)..." />
      <button type="button" class="btn active" data-sf="all">الكل (${svgMeta.length})</button>
      <button type="button" class="btn" data-sf="ar">بها عربي (${svgMeta.filter((m) => m.hasArabic).length})</button>
      <button type="button" class="btn" data-sf="sym">رموز فقط (${svgMeta.filter((m) => !m.hasArabic).length})</button>
    </div>
    <div class="svg-grid" id="svgGrid">${svgGalleryHtml}</div>
  </main>

  <div class="modal" id="zoomModal" role="dialog" aria-modal="true">
    <div class="modal-inner">
      <div class="modal-head">
        <span id="zoomTitle"></span>
        <button type="button" class="btn" id="zoomClose">إغلاق</button>
      </div>
      <img id="zoomImg" src="" alt="" />
    </div>
  </div>

  <script src="./testbench-katex/katex.min.js"></script>
  <script>
    (function () {
      var shell = document.getElementById('shell');
      var vpBtns = document.querySelectorAll('[data-vp]');
      vpBtns.forEach(function (b) {
        b.addEventListener('click', function () {
          vpBtns.forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active');
          shell.className = 'viewport-shell ' + (b.dataset.vp === 'mobile' ? 'vp-mobile' : b.dataset.vp === 'tablet' ? 'vp-tablet' : '');
        });
      });

      var themeBtn = document.getElementById('themeBtn');
      themeBtn.addEventListener('click', function () {
        var isDark = document.documentElement.classList.toggle('dark');
        themeBtn.textContent = isDark ? 'الوضع الفاتح' : 'الوضع الداكن';
      });

      var norm = function (e) { return String(e).replace(/\\\\\\\\([a-zA-Z]+)/g, '\\\\$1'); };
      var pgInput = document.getElementById('pgInput');
      var pgOut = document.getElementById('pgOut');
      var renderPg = function () {
        if (!window.katex) return;
        var raw = pgInput.value;
        pgOut.innerHTML = '';
        var re = /\$([^$]+)\$/g;
        var last = 0, m;
        while ((m = re.exec(raw)) !== null) {
          if (m.index > last) pgOut.appendChild(document.createTextNode(raw.slice(last, m.index)));
          var span = document.createElement('span');
          span.className = 'math-run';
          span.setAttribute('dir', 'ltr');
          try {
            window.katex.render(norm(m[1]), span, { throwOnError: true, strict: 'ignore', trust: false });
          } catch (err) {
            span.className = 'math-err';
            span.textContent = 'خطأ: ' + m[1];
          }
          pgOut.appendChild(span);
          last = m.index + m[0].length;
        }
        if (last < raw.length) pgOut.appendChild(document.createTextNode(raw.slice(last)));
      };
      pgInput.addEventListener('input', renderPg);
      renderPg();

      var modal = document.getElementById('zoomModal');
      var zoomImg = document.getElementById('zoomImg');
      var zoomTitle = document.getElementById('zoomTitle');
      document.querySelectorAll('.zoom-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          zoomImg.src = btn.dataset.src;
          zoomTitle.textContent = btn.dataset.title;
          modal.classList.add('open');
        });
      });
      document.getElementById('zoomClose').addEventListener('click', function () { modal.classList.remove('open'); });
      modal.addEventListener('click', function (e) { if (e.target === modal) modal.classList.remove('open'); });

      var sf = 'all';
      var qInput = document.getElementById('svgSearch');
      var applyFilter = function () {
        var q = qInput.value.trim().toLowerCase();
        document.querySelectorAll('.svg-card').forEach(function (card) {
          var matchType = sf === 'all' || (sf === 'ar' && card.dataset.arabic === '1') || (sf === 'sym' && card.dataset.arabic === '0');
          var matchName = !q || card.dataset.name.toLowerCase().includes(q);
          card.style.display = matchType && matchName ? '' : 'none';
        });
      };
      qInput.addEventListener('input', applyFilter);
      document.querySelectorAll('[data-sf]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          document.querySelectorAll('[data-sf]').forEach(function (x) { x.classList.remove('active'); });
          btn.classList.add('active');
          sf = btn.dataset.sf;
          applyFilter();
        });
      });
    })();
  </script>
</body>
</html>
`;

fs.writeFileSync(outHtmlPath, html, 'utf8');
console.log(JSON.stringify({
  outHtml: 'public/math-media-testbench.html',
  htmlBytes: fs.statSync(outHtmlPath).size,
  katexWoff2Files: woff2Count,
  katexWoff2Bytes: woff2Bytes,
  copiedSvgAssets: svgMeta.length,
  stats,
  arabicMathSampleCount: arabicMathSamples.length,
  sampleQuestionIds: sampleQuestions.map((q) => q.id),
}, null, 2));
