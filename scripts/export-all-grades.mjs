#!/usr/bin/env node
/**
 * Full-platform READ-ONLY exporter for ALL 7 grades from the legacy Malanhaya HTML.
 *
 * Strict isolation guarantees:
 * - Reads source strictly as read-only (never modifies source, never touches Supabase).
 * - Never modifies src/App.tsx, src/data/mockPlatform.ts, migration/g7t2/, or public/preview-g7t2-*.
 * - Writes strictly into public/full-platform-data/ and public/full-platform-assets/.
 * - Extracts EVERY referenced SVG/JPEG image (including lesson `t === 'fig'` blocks).
 * - Preserves original IDs, groups, units, lessons, laws, examples, models, skills, MCQs, essays,
 *   flags (-> status: 'pending' + reviewNotes), tables (`tbl`), and order verbatim.
 * - Never guesses difficulty (marked 'غير محدد') and never invents missing answers/lessons/images.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import katex from 'katex';

const args = process.argv.slice(2);
const readArg = (flag) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : null;
};

const rootDir = process.cwd();
const outDataDir = path.join(rootDir, 'public', 'full-platform-data');
const outGradesDir = path.join(outDataDir, 'grades');
const outAssetsDir = path.join(rootDir, 'public', 'full-platform-assets');
const sourcePath = readArg('--source');
const sourceUrl = 'https://mh.aborawan-hd007.workers.dev/';

const SHORT_NAMES = {
  g7: 'أولى إعدادي (ت1)',
  g7t2: 'أولى إعدادي (ت2)',
  g8: 'ثانية إعدادي (ت1)',
  g8t2: 'ثانية إعدادي (ت2)',
  g9: 'ثالثة إعدادي',
  g10t2: 'أولى ثانوي (ت2)',
  g12: 'ثالثة ثانوي (إحصاء)',
};

const STAGE_ORDER = ['g7', 'g7t2', 'g8', 'g8t2', 'g9', 'g10t2', 'g12'];

const ensureArray = (v) => {
  if (!v) return [];
  return Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean) : [String(v)].filter(Boolean);
};

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const normalizeLatex = (raw) => {
  if (!raw) return '';
  let expr = String(raw);
  expr = expr
    .replace(/\t(imes|riangle|ext|heta|au|o)(?![a-zA-Z])/g, '\\t$1')
    .replace(/\n(eq|ot|eg|abla|u)(?![a-zA-Z])/g, '\\n$1')
    .replace(/\r(ight|ho)(?![a-zA-Z])/g, '\\r$1')
    .replace(/\f(rac|orall)(?![a-zA-Z])/g, '\\f$1')
    .replace(/\b(egin|eta|ar)(?![a-zA-Z])/g, '\\b$1');
  expr = expr.replace(
    /\\\\(d?frac|sqrt|times|div|angle|triangle|circ|parallel|perp|cong|sim|neq|leq|geq|pm|mp|pi|text|left|right|overline|underline|cdot|approx|equiv|in|notin|subset|cup|cap|sum|prod|int|lim|sin|cos|tan|cot|sec|csc|log|ln|begin|end|theta|alpha|beta|gamma|delta|sigma|mu|rho|bar|hat|vec|quad|qquad|Rightarrow|Leftarrow|Leftrightarrow|implies|iff|square|cdots|ldots|vdots|ddots|mathbf|mathrm|mathbb|mathcal|big|Big|bigl|bigr|Bigl|Bigr|boxed|not|to|forall|exists|emptyset|infty|deg)(?![a-zA-Z])/g,
    '\\$1'
  );
  expr = expr
    .replace(/\\notinl(?![a-zA-Z])/g, '\\notin l')
    .replace(/\\inl(?![a-zA-Z])/g, '\\in l');
  return expr.trim();
};

const splitMathForCheck = (input) => {
  const s = String(input ?? '');
  const out = [];
  let i = 0;
  while (i < s.length) {
    if (s[i] === '\\' && s[i + 1] === '$') {
      i += 2;
      continue;
    }
    if (s[i] === '$' && s[i + 1] === '$') {
      const end = s.indexOf('$$', i + 2);
      if (end !== -1) {
        const inner = s.slice(i + 2, end);
        if (inner.trim()) out.push({ display: true, value: inner });
        i = end + 2;
        continue;
      }
      i += 2;
      continue;
    }
    if (s[i] === '$') {
      let end = -1;
      for (let j = i + 1; j < s.length; j++) {
        if (s[j] === '\\' && j + 1 < s.length) {
          j++;
          continue;
        }
        if (s[j] === '$') {
          end = j;
          break;
        }
      }
      if (end !== -1) {
        const inner = s.slice(i + 1, end);
        if (inner.trim()) out.push({ display: false, value: inner });
        i = end + 1;
        continue;
      }
    }
    i++;
  }
  return out;
};

const decodeDataUri = (dataUri) => {
  const s = String(dataUri || '');
  const m = s.match(/^data:([^;,]+)(;base64)?,(.*)$/s);
  if (m) {
    const mimeType = m[1].trim();
    const isBase64 = Boolean(m[2]);
    const payload = m[3];
    const buffer = isBase64
      ? Buffer.from(payload, 'base64')
      : Buffer.from(decodeURIComponent(payload), 'utf8');
    let ext = '.bin';
    if (mimeType === 'image/svg+xml') ext = '.svg';
    else if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') ext = '.jpg';
    else if (mimeType === 'image/png') ext = '.png';
    else if (mimeType === 'image/webp') ext = '.webp';
    return { mimeType, buffer, ext };
  }
  if (s.trim().startsWith('<svg')) {
    return { mimeType: 'image/svg+xml', buffer: Buffer.from(s, 'utf8'), ext: '.svg' };
  }
  return null;
};

const loadSourceHtml = async () => {
  if (sourcePath && fs.existsSync(sourcePath)) {
    return fs.readFileSync(path.resolve(sourcePath), 'utf8');
  }
  const res = await fetch(sourceUrl, { signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error(`Failed to fetch legacy source: HTTP ${res.status}`);
  return res.text();
};

const extractLegacyData = (html) => {
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const mainScript = scripts.reduce((a, b) => (b.length > a.length ? b : a), '');
  const endIdx = mainScript.indexOf('const UNITS=');
  if (endIdx < 0) throw new Error('Could not locate "const UNITS=" boundary in legacy script.');

  const ugStart = mainScript.indexOf('const UNIT_GROUPS=');
  const ugEnd = mainScript.indexOf('function groupOf(', ugStart);
  const unitGroupsSnippet =
    ugStart >= 0 && ugEnd > ugStart ? mainScript.slice(ugStart, ugEnd) : 'const UNIT_GROUPS={};';

  const el = () => ({
    style: {},
    classList: { add() {}, remove() {} },
    setAttribute() {},
    appendChild() {},
    innerHTML: '',
  });
  const ctx = {
    console,
    Math,
    Date,
    Map,
    Set,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    JSON,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    localStorage: { getItem: () => null, setItem: () => {} },
    document: {
      documentElement: el(),
      body: el(),
      head: el(),
      getElementById: () => el(),
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: el,
      addEventListener() {},
    },
    window: {},
    location: { href: '', hash: '' },
    navigator: { userAgent: '' },
  };
  ctx.globalThis = ctx;
  ctx.window = ctx;

  vm.runInNewContext(
    `${mainScript.slice(0, endIdx)}\n${unitGroupsSnippet}\nglobalThis.__D__ = { GRADES, UNIT_GROUPS, ALL_UNITS, ALL_SKILLS, ALL_QS, ALL_BANK, IMG };`,
    ctx,
    { timeout: 25000 }
  );
  return ctx.__D__;
};

const run = async () => {
  fs.mkdirSync(outGradesDir, { recursive: true });
  fs.mkdirSync(outAssetsDir, { recursive: true });

  const html = await loadSourceHtml();
  const raw = extractLegacyData(html);

  // Track all media references across ALL 7 grades (including lesson `t === 'fig'`)
  const mediaUsage = new Map();
  const registerMedia = (key, kind, refId) => {
    const clean = String(key || '').trim();
    if (!clean) return;
    if (!mediaUsage.has(clean)) {
      mediaUsage.set(clean, { usedByQuestions: new Set(), usedByEssays: new Set(), usedByUnits: new Set() });
    }
    const entry = mediaUsage.get(clean);
    if (kind === 'question') entry.usedByQuestions.add(refId);
    else if (kind === 'essay') entry.usedByEssays.add(refId);
    else entry.usedByUnits.add(refId);
  };

  const scanNodeForMedia = (node, kind, refId, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) {
      node.forEach((item) => scanNodeForMedia(item, kind, refId, acc));
      return acc;
    }
    if (node.t === 'fig' && node.k) {
      const k = String(node.k).trim();
      acc.push(k);
      registerMedia(k, kind, refId);
    }
    for (const [k, v] of Object.entries(node)) {
      if (k === 'img' && v) {
        ensureArray(v).forEach((ik) => {
          acc.push(ik);
          registerMedia(ik, kind, refId);
        });
      } else {
        scanNodeForMedia(v, kind, refId, acc);
      }
    }
    return acc;
  };

  // KaTeX validation across ALL 7 grades
  let katexTotal = 0;
  let katexPassed = 0;
  const katexFailures = [];
  const checkMixed = (str, ctxLabel) => {
    if (typeof str !== 'string') return;
    for (const seg of splitMathForCheck(str)) {
      katexTotal++;
      const norm = normalizeLatex(seg.value);
      try {
        katex.renderToString(norm, {
          displayMode: seg.display,
          throwOnError: true,
          strict: 'ignore',
          trust: false,
        });
        katexPassed++;
      } catch (err) {
        katexFailures.push({ ctx: ctxLabel, raw: seg.value.slice(0, 120), error: err.message });
      }
    }
  };
  const checkBare = (str, ctxLabel) => {
    if (typeof str !== 'string' || !str.trim()) return;
    katexTotal++;
    const norm = normalizeLatex(str);
    try {
      katex.renderToString(norm, { throwOnError: true, strict: 'ignore', trust: false });
      katexPassed++;
    } catch (err) {
      katexFailures.push({ ctx: ctxLabel, raw: str.slice(0, 120), error: err.message });
    }
  };

  const orderedGrades = raw.GRADES.slice().sort((a, b) => {
    const ia = STAGE_ORDER.indexOf(a.id);
    const ib = STAGE_ORDER.indexOf(b.id);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const catalogGrades = [];
  const gradeReports = [];
  const incompleteItems = [];
  const failedQuestions = [];
  const failedEssays = [];
  const calcKeys = new Set();

  for (const g of orderedGrades) {
    const rawUnits = raw.ALL_UNITS.filter((u) => u.grade === g.id);
    const unitIdSet = new Set(rawUnits.map((u) => u.id));
    const unitMap = new Map(rawUnits.map((u) => [u.id, u]));

    const rawGroups = Array.isArray(raw.UNIT_GROUPS?.[g.id]) ? raw.UNIT_GROUPS[g.id] : [];
    const unitToGroup = new Map();
    const groups = rawGroups.map((grp, idx) => {
      const groupId = `${g.id}_u${idx + 1}`;
      (grp.ids || []).forEach((uid) => unitToGroup.set(uid, { groupId, groupTitle: grp.t }));
      return { id: groupId, title: grp.t, unitIds: (grp.ids || []).filter((uid) => unitIdSet.has(uid)) };
    });

    // If a grade has no explicit UNIT_GROUPS (g7, g8, g9), group cleanly under one logical group
    if (groups.length === 0 && rawUnits.length > 0) {
      const defaultGroupId = `${g.id}_all`;
      groups.push({
        id: defaultGroupId,
        title: 'الوحدات الدراسية',
        unitIds: rawUnits.map((u) => u.id),
      });
      rawUnits.forEach((u) => unitToGroup.set(u.id, { groupId: defaultGroupId, groupTitle: 'الوحدات الدراسية' }));
    }

    const rawSkills = raw.ALL_SKILLS.filter((s) => unitIdSet.has(s.unit));
    const skillMap = new Map(rawSkills.map((s) => [s.id, s]));
    const rawQs = raw.ALL_QS.filter((q) => unitIdSet.has(q.unit));
    const rawBank = raw.ALL_BANK.filter((b) => unitIdSet.has(b.unit));

    const units = rawUnits.map((u, idx) => {
      const grp = unitToGroup.get(u.id) || { groupId: groups[0]?.id || `${g.id}_all`, groupTitle: '' };
      const unitSkills = rawSkills.filter((s) => s.unit === u.id);
      const unitImgKeys = [...new Set(scanNodeForMedia(u, 'unit', u.id))];

      const laws = (u.laws || []).map((law, li) => {
        const lid = `${u.id}_law_${li + 1}`;
        checkBare(law.f || '', `${g.id}:${lid}:formula`);
        checkMixed(law.note || '', `${g.id}:${lid}:note`);
        checkMixed(law.ex || '', `${g.id}:${lid}:ex`);
        return {
          id: lid,
          name: law.name || '',
          formula: law.f || '',
          note: law.note || '',
          example: law.ex || '',
          src: law.src || '',
        };
      });

      const examples = (u.examples || []).map((ex, ei) => {
        const eid = `${u.id}_ex_${ei + 1}`;
        checkMixed(ex.q || '', `${g.id}:${eid}:prompt`);
        checkMixed(ex.a || '', `${g.id}:${eid}:answer`);
        return {
          id: eid,
          prompt: ex.q || '',
          answer: ex.a || '',
          src: ex.src || '',
        };
      });

      const lessons = (u.lessons || []).map((l, li) => {
        const lid = l.id || `${u.id}_l_${li + 1}`;
        (l.blocks || []).forEach((b, bi) => {
          if (b.t === 'calc' && b.k) calcKeys.add(String(b.k));
          if (b.t === 'h' || b.t === 'p' || b.t === 'def' || b.t === 'note' || b.t === 'end' || b.t === 'video') {
            checkMixed(b.x || '', `${lid}:b${bi}`);
          } else if (b.t === 'ex') {
            checkMixed(b.q || '', `${lid}:b${bi}:q`);
            (b.steps || []).forEach((st, si) => checkMixed(st.x || '', `${lid}:b${bi}:s${si}`));
          } else if (b.t === 'try') {
            checkMixed(b.q || '', `${lid}:b${bi}:q`);
            (b.opts || []).forEach((o, oi) => checkMixed(o || '', `${lid}:b${bi}:o${oi}`));
            checkMixed(b.sol || '', `${lid}:b${bi}:sol`);
          }
        });
        return {
          id: lid,
          unitId: u.id,
          title: l.title || '',
          blocks: l.blocks || [],
          order: li + 1,
        };
      });

      const models = (u.models || []).map((m, mi) => ({
        id: `${u.id}_model_${mi + 1}`,
        name: m.name || '',
        questionIds: m.ids || [],
      }));

      return {
        id: u.id,
        gradeId: g.id,
        groupId: grp.groupId,
        groupTitle: grp.groupTitle,
        bookLabel: u.book || '',
        pages: u.pages || '',
        title: u.title,
        goals: u.goals || [],
        laws,
        examples,
        lessons,
        models,
        skills: unitSkills.map((s) => s.name),
        skillIds: unitSkills.map((s) => s.id),
        imgKeys: unitImgKeys.length > 0 ? unitImgKeys : undefined,
        order: idx + 1,
      };
    });

    const skills = rawSkills.map((s, idx) => ({
      id: s.id,
      unitId: s.unit,
      gradeId: g.id,
      name: s.name,
      order: idx + 1,
    }));

    const questions = [];
    rawQs.forEach((q, idx) => {
      const opts = Array.isArray(q.opts) ? q.opts : null;
      if (!q.id || !unitIdSet.has(q.unit) || !opts || typeof q.ans !== 'number' || q.ans < 0 || q.ans >= opts.length) {
        failedQuestions.push({ gradeId: g.id, id: q.id || `idx_${idx}` });
        return;
      }
      const skObj = skillMap.get(q.skill);
      const reviewNotes = ensureArray(q.flags);
      const imgKeys = ensureArray(q.img);
      imgKeys.forEach((k) => registerMedia(k, 'question', q.id));

      checkMixed(q.text || '', `${q.id}:text`);
      opts.forEach((o, oi) => checkMixed(o || '', `${q.id}:o${oi}`));
      checkMixed(q.sol || '', `${q.id}:sol`);

      questions.push({
        id: q.id,
        unitId: q.unit,
        gradeId: g.id,
        skill: skObj?.name || String(q.skill || 'مهارة عامة'),
        skillId: q.skill || undefined,
        type: 'mcq',
        text: q.text ?? '',
        options: opts,
        correctIndex: q.ans,
        solution: q.sol ?? '',
        difficulty: 'غير محدد',
        status: reviewNotes.length > 0 ? 'pending' : 'approved',
        reviewNotes: reviewNotes.length > 0 ? reviewNotes : undefined,
        src: q.src || undefined,
        imgKeys: imgKeys.length > 0 ? imgKeys : undefined,
        tbl: q.tbl !== undefined ? q.tbl : undefined,
        converted: q.converted !== undefined ? Boolean(q.converted) : undefined,
        order: idx + 1,
      });
    });

    const essays = [];
    rawBank.forEach((b, idx) => {
      if (!b.id || !unitIdSet.has(b.unit)) {
        failedEssays.push({ gradeId: g.id, id: b.id || `idx_${idx}` });
        return;
      }
      const unitObj = unitMap.get(b.unit);
      const skObj = b.skill ? skillMap.get(b.skill) : null;
      const reviewNotes = ensureArray(b.flags);
      const imgKeys = ensureArray(b.img);
      imgKeys.forEach((k) => registerMedia(k, 'essay', b.id));

      const suggestedAnswer = String(b.claude ?? '');
      if (!suggestedAnswer.trim()) {
        incompleteItems.push({ gradeId: g.id, unitId: b.unit, type: 'essay_empty_answer', id: b.id });
      }

      checkMixed(b.text || '', `${b.id}:prompt`);
      checkMixed(suggestedAnswer, `${b.id}:ans`);

      essays.push({
        id: b.id,
        unitId: b.unit,
        gradeId: g.id,
        unitTitle: unitObj?.title || b.unit,
        gradeName: g.name,
        skill: skObj?.name || undefined,
        skillId: b.skill || undefined,
        kind: b.kind || undefined,
        src: b.src || undefined,
        prompt: b.text ?? '',
        suggestedAnswer,
        status: reviewNotes.length > 0 ? 'pending' : 'approved',
        reviewNotes: reviewNotes.length > 0 ? reviewNotes : undefined,
        imgKeys: imgKeys.length > 0 ? imgKeys : undefined,
        tbl: b.tbl !== undefined ? b.tbl : undefined,
        order: idx + 1,
      });
    });

    const lessonsCount = units.reduce((s, u) => s + u.lessons.length, 0);
    if (lessonsCount === 0) {
      incompleteItems.push({
        gradeId: g.id,
        type: 'grade_no_nested_lessons',
        note: `يحتوي المصدر على قوانين وأمثلة ومهارات وأسئلة ومقاليات، بدون دروس تفصيلية متداخلة (lessons: 0).`,
      });
    }

    const gradePayload = {
      grade: {
        id: g.id,
        name: g.name,
        shortName: SHORT_NAMES[g.id] || g.name,
        groups,
      },
      units,
      skills,
      questions,
      essays,
    };

    const gradeFile = path.join(outGradesDir, `${g.id}.json`);
    fs.writeFileSync(gradeFile, JSON.stringify(gradePayload), 'utf8');
    const gradeBytes = fs.statSync(gradeFile).size;

    const counts = {
      groups: groups.length,
      units: units.length,
      lessons: lessonsCount,
      laws: units.reduce((s, u) => s + u.laws.length, 0),
      examples: units.reduce((s, u) => s + u.examples.length, 0),
      models: units.reduce((s, u) => s + u.models.length, 0),
      skills: skills.length,
      questions: questions.length,
      questionsApproved: questions.filter((q) => q.status === 'approved').length,
      questionsPending: questions.filter((q) => q.status === 'pending').length,
      questionsWithTbl: questions.filter((q) => q.tbl).length,
      questionsWithImg: questions.filter((q) => q.imgKeys?.length).length,
      essays: essays.length,
      essaysApproved: essays.filter((e) => e.status === 'approved').length,
      essaysPending: essays.filter((e) => e.status === 'pending').length,
      essaysWithTbl: essays.filter((e) => e.tbl).length,
      essaysWithImg: essays.filter((e) => e.imgKeys?.length).length,
      fileBytes: gradeBytes,
    };

    catalogGrades.push({
      id: g.id,
      name: g.name,
      shortName: SHORT_NAMES[g.id] || g.name,
      hasNestedLessons: lessonsCount > 0,
      counts,
      groups,
      units: units.map((u) => ({
        id: u.id,
        groupId: u.groupId,
        title: u.title,
        lessonsCount: u.lessons.length,
        lawsCount: u.laws.length,
        examplesCount: u.examples.length,
        questionsCount: questions.filter((q) => q.unitId === u.id).length,
        essaysCount: essays.filter((e) => e.unitId === u.id).length,
      })),
    });

    gradeReports.push({ id: g.id, name: g.name, counts });
  }

  // Extract ALL referenced media assets across ALL 7 grades
  const mediaManifest = [];
  const missingMediaKeys = [];
  const undecodableMediaKeys = [];
  let totalAssetBytes = 0;
  let svgCount = 0;
  let jpegCount = 0;
  let otherImgCount = 0;

  for (const [key, usage] of [...mediaUsage.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const rawVal = raw.IMG?.[key];
    if (!rawVal) {
      missingMediaKeys.push(key);
      continue;
    }
    const decoded = decodeDataUri(rawVal);
    if (!decoded) {
      undecodableMediaKeys.push(key);
      continue;
    }
    const safeName = key.replace(/[^a-zA-Z0-9_-]/g, '_') + decoded.ext;
    fs.writeFileSync(path.join(outAssetsDir, safeName), decoded.buffer);
    totalAssetBytes += decoded.buffer.length;
    if (decoded.ext === '.svg') svgCount++;
    else if (decoded.ext === '.jpg') jpegCount++;
    else otherImgCount++;

    mediaManifest.push({
      key,
      assetPath: `full-platform-assets/${safeName}`,
      filename: safeName,
      mimeType: decoded.mimeType,
      bytes: decoded.buffer.length,
      sha256: sha256(decoded.buffer),
      usedByQuestions: [...usage.usedByQuestions],
      usedByEssays: [...usage.usedByEssays],
      usedByUnits: [...usage.usedByUnits],
    });
  }

  const unreferencedSourceImgs = Object.keys(raw.IMG || {}).filter((k) => !mediaUsage.has(k));

  const totals = gradeReports.reduce(
    (acc, gr) => {
      for (const [k, v] of Object.entries(gr.counts)) {
        acc[k] = (acc[k] || 0) + v;
      }
      return acc;
    },
    {}
  );

  const catalog = {
    generatedAt: new Date().toISOString(),
    sourcePlatform: 'https://mh.aborawan-hd007.workers.dev/',
    totals: {
      grades: catalogGrades.length,
      ...totals,
      mediaAssets: mediaManifest.length,
      svgAssets: svgCount,
      jpegAssets: jpegCount,
      totalAssetBytes,
    },
    grades: catalogGrades,
  };

  const report = {
    generatedAt: catalog.generatedAt,
    totals: catalog.totals,
    gradeReports,
    integrity: {
      failedQuestionsCount: failedQuestions.length,
      failedQuestions,
      failedEssaysCount: failedEssays.length,
      failedEssays,
      missingMediaKeys,
      undecodableMediaKeys,
      unreferencedSourceImgsCount: unreferencedSourceImgs.length,
      unreferencedSourceImgs: unreferencedSourceImgs.slice(0, 30),
      calcKeys: [...calcKeys],
      katexTotal,
      katexPassed,
      katexFailedCount: katexFailures.length,
      katexFailuresSample: katexFailures.slice(0, 20),
    },
    incompleteItems,
  };

  fs.writeFileSync(path.join(outDataDir, 'catalog.json'), JSON.stringify(catalog), 'utf8');
  fs.writeFileSync(path.join(outDataDir, 'media-manifest.json'), JSON.stringify(mediaManifest), 'utf8');
  fs.writeFileSync(path.join(outDataDir, 'export-report.json'), JSON.stringify(report, null, 2), 'utf8');

  console.log(JSON.stringify(report, null, 2));
};

run().catch((err) => {
  console.error('EXPORT_ERROR:', err);
  process.exit(1);
});
