#!/usr/bin/env node
/**
 * Isolated READ-ONLY Dry-Run importer for Grade 7 Term 2 (g7t2).
 *
 * Safety guarantees:
 * - Reads the legacy HTML strictly as read-only (no writes to source, no Supabase calls).
 * - Never touches src/, mockPlatform.ts, or localStorage.
 * - Writes strictly into migration/g7t2/ as separate JSON + extracted asset files.
 * - Preserves original IDs, relations, LaTeX, tables, media keys, flags (-> pending), and order.
 * - Never guesses difficulty: legacy questions are explicitly marked 'غير محدد'.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const TARGET_GRADE = 'g7t2';
const DEFAULT_OUT_DIR = path.resolve(process.cwd(), 'migration', TARGET_GRADE);

const args = process.argv.slice(2);
const readArg = (flag) => {
  const idx = args.indexOf(flag);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : null;
};

const sourceArg = readArg('--source');
const outDir = path.resolve(readArg('--out') || DEFAULT_OUT_DIR);
const assetsDir = path.join(outDir, 'assets');

const ensureArray = (v) => {
  if (!v) return [];
  return Array.isArray(v) ? v.map((x) => String(x)).filter(Boolean) : [String(v)].filter(Boolean);
};

const sha256 = (input) => crypto.createHash('sha256').update(input).digest('hex');

const countLatexTokens = (text) => {
  const s = String(text || '');
  const dollarPairs = (s.match(/\$[^$]+\$/g) || []).length;
  const sqrtCount = (s.match(/\\sqrt/g) || []).length;
  const fracCount = (s.match(/\\frac|\\dfrac|\\tfrac/g) || []).length;
  const inlineHtmlTable = /<table\b/i.test(s) ? 1 : 0;
  return { dollarPairs, sqrtCount, fracCount, inlineHtmlTable };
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
  if (sourceArg) {
    return fs.readFileSync(path.resolve(sourceArg), 'utf8');
  }
  throw new Error('Please pass --source <path-to-readonly-legacy-html>');
};

const extractLegacyData = (html) => {
  const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const mainScript = scripts.reduce((longest, curr) => (curr.length > longest.length ? curr : longest), '');
  if (!mainScript || mainScript.length < 100000) {
    throw new Error('Could not locate legacy data script block.');
  }
  const endIdx = mainScript.indexOf('const UNITS=');
  if (endIdx < 0) {
    throw new Error('Could not locate boundary marker "const UNITS=" in legacy script.');
  }

  // Extract UNIT_GROUPS and DB_UNIT_MAP declarations safely via regex slices
  const ugStart = mainScript.indexOf('const UNIT_GROUPS=');
  const ugEnd = mainScript.indexOf('function groupOf(', ugStart);
  const unitGroupsSnippet = ugStart >= 0 && ugEnd > ugStart ? mainScript.slice(ugStart, ugEnd) : 'const UNIT_GROUPS={};';

  const el = () => ({ style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild() {}, innerHTML: '' });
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

  const evalCode = `
    ${mainScript.slice(0, endIdx)}
    ${unitGroupsSnippet}
    globalThis.__EXTRACTED__ = {
      GRADES,
      UNIT_GROUPS,
      ALL_UNITS,
      ALL_SKILLS,
      ALL_QS,
      ALL_BANK,
      IMG,
    };
  `;
  vm.runInNewContext(evalCode, ctx, { timeout: 15000 });
  return ctx.__EXTRACTED__;
};

const run = async () => {
  const html = await loadSourceHtml();
  const raw = extractLegacyData(html);

  const gradeInfo = raw.GRADES.find((g) => g.id === TARGET_GRADE);
  if (!gradeInfo) throw new Error(`Grade "${TARGET_GRADE}" not found in legacy data.`);

  const rawUnits = raw.ALL_UNITS.filter((u) => u.grade === TARGET_GRADE);
  const unitIdSet = new Set(rawUnits.map((u) => u.id));
  const unitMap = new Map(rawUnits.map((u) => [u.id, u]));

  // Official groups mapping for g7t2
  const rawGroups = Array.isArray(raw.UNIT_GROUPS?.[TARGET_GRADE]) ? raw.UNIT_GROUPS[TARGET_GRADE] : [];
  const unitToGroup = new Map();
  rawGroups.forEach((grp, idx) => {
    const groupId = `${TARGET_GRADE}_u${idx + 1}`;
    (grp.ids || []).forEach((uid) => {
      unitToGroup.set(uid, { groupId, groupTitle: grp.t });
    });
  });

  const rawSkills = raw.ALL_SKILLS.filter((s) => unitIdSet.has(s.unit));
  const skillMap = new Map(rawSkills.map((s) => [s.id, s]));

  const rawQs = raw.ALL_QS.filter((q) => unitIdSet.has(q.unit));
  const rawBank = raw.ALL_BANK.filter((b) => unitIdSet.has(b.unit));

  // Prepare output dirs
  fs.mkdirSync(assetsDir, { recursive: true });

  // Track media references & extract asset files
  const mediaUsage = new Map(); // key -> { usedByQuestions: [], usedByEssays: [], usedByUnits: [] }
  const registerMedia = (key, kind, refId) => {
    if (!key) return;
    if (!mediaUsage.has(key)) {
      mediaUsage.set(key, { usedByQuestions: [], usedByEssays: [], usedByUnits: [] });
    }
    const entry = mediaUsage.get(key);
    if (kind === 'question') entry.usedByQuestions.push(refId);
    else if (kind === 'essay') entry.usedByEssays.push(refId);
    else entry.usedByUnits.push(refId);
  };

  const scanNestedForImgKeys = (node, kind, refId, acc = []) => {
    if (!node || typeof node !== 'object') return acc;
    if (Array.isArray(node)) {
      node.forEach((item) => scanNestedForImgKeys(item, kind, refId, acc));
      return acc;
    }
    if (node.t === 'fig' && node.k) {
      const figKey = String(node.k).trim();
      if (figKey) {
        acc.push(figKey);
        registerMedia(figKey, kind, refId);
      }
    }
    for (const [k, v] of Object.entries(node)) {
      if (k === 'img' && v) {
        const keys = ensureArray(v);
        keys.forEach((key) => {
          acc.push(key);
          registerMedia(key, kind, refId);
        });
      } else {
        scanNestedForImgKeys(v, kind, refId, acc);
      }
    }
    return acc;
  };

  // Convert units
  const units = rawUnits.map((u, idx) => {
    const grp = unitToGroup.get(u.id) || { groupId: `${TARGET_GRADE}_ungrouped`, groupTitle: '' };
    const unitSkills = rawSkills.filter((s) => s.unit === u.id);
    const unitImgKeys = [...new Set(scanNestedForImgKeys(u, 'unit', u.id))];
    return {
      id: u.id,
      gradeId: TARGET_GRADE,
      groupId: grp.groupId,
      groupTitle: grp.groupTitle,
      bookLabel: u.book || '',
      pages: u.pages || '',
      title: u.title,
      goals: u.goals || [],
      laws: (u.laws || []).map((law, li) => ({
        id: `${u.id}_law_${li + 1}`,
        name: law.name || '',
        formula: law.f || '',
        note: law.note || '',
        example: law.ex || '',
        src: law.src || '',
      })),
      examples: (u.examples || []).map((ex, ei) => ({
        id: `${u.id}_ex_${ei + 1}`,
        prompt: ex.q || '',
        answer: ex.a || '',
        src: ex.src || '',
      })),
      lessons: (u.lessons || []).map((l, li) => ({
        id: l.id || `${u.id}_l_${li + 1}`,
        unitId: u.id,
        title: l.title || '',
        blocks: l.blocks || [],
        order: li + 1,
      })),
      models: (u.models || []).map((m, mi) => ({
        id: `${u.id}_model_${mi + 1}`,
        name: m.name || '',
        questionIds: m.ids || [],
      })),
      skills: unitSkills.map((s) => s.name),
      skillIds: unitSkills.map((s) => s.id),
      imgKeys: unitImgKeys,
      order: idx + 1,
    };
  });

  // Convert skills
  const skills = rawSkills.map((s, idx) => ({
    id: s.id,
    unitId: s.unit,
    gradeId: TARGET_GRADE,
    sourceGroupId: unitToGroup.get(s.unit)?.groupId || undefined,
    name: s.name,
    order: idx + 1,
  }));

  // Convert auto-graded questions (lossless)
  const failedQuestions = [];
  const questions = [];
  const seenComposite = new Map();
  const duplicateCandidates = [];
  let latexQuestionsCount = 0;
  let totalDollarPairs = 0;
  let totalSqrtTokens = 0;
  let totalFracTokens = 0;
  let inlineHtmlTablesCount = 0;

  rawQs.forEach((q, idx) => {
    try {
      const hasValidId = typeof q.id === 'string' && q.id.trim().length > 0;
      const hasValidUnit = unitIdSet.has(q.unit);
      const hasValidSkill = skillMap.has(q.skill);
      const opts = Array.isArray(q.opts) ? q.opts : null;
      const hasValidAns =
        q.type === 'mcq' &&
        opts &&
        opts.length >= 2 &&
        typeof q.ans === 'number' &&
        q.ans >= 0 &&
        q.ans < opts.length;

      if (!hasValidId || !hasValidUnit || !hasValidSkill || !hasValidAns) {
        failedQuestions.push({
          id: q.id || `index_${idx}`,
          reason: [
            !hasValidId && 'missing_id',
            !hasValidUnit && `invalid_unit:${q.unit}`,
            !hasValidSkill && `invalid_skill:${q.skill}`,
            !hasValidAns && `invalid_options_or_answer(type=${q.type},opts=${opts?.length},ans=${q.ans})`,
          ].filter(Boolean),
        });
        return;
      }

      const grp = unitToGroup.get(q.unit);
      const skObj = skillMap.get(q.skill);
      const reviewNotes = ensureArray(q.flags);
      const imgKeys = ensureArray(q.img);
      imgKeys.forEach((k) => registerMedia(k, 'question', q.id));

      const compositeKey = sha256(
        JSON.stringify([q.unit, String(q.text || '').trim(), opts, q.tbl || null, imgKeys])
      );
      if (seenComposite.has(compositeKey)) {
        duplicateCandidates.push({
          firstId: seenComposite.get(compositeKey),
          duplicateId: q.id,
          unitId: q.unit,
        });
      } else {
        seenComposite.set(compositeKey, q.id);
      }

      const lStats = countLatexTokens([q.text, ...(opts || []), q.sol].join(' '));
      if (lStats.dollarPairs > 0 || lStats.sqrtCount > 0 || lStats.fracCount > 0) latexQuestionsCount++;
      totalDollarPairs += lStats.dollarPairs;
      totalSqrtTokens += lStats.sqrtCount;
      totalFracTokens += lStats.fracCount;
      inlineHtmlTablesCount += lStats.inlineHtmlTable;

      questions.push({
        id: q.id,
        unitId: q.unit,
        gradeId: TARGET_GRADE,
        sourceGradeId: TARGET_GRADE,
        sourceGroupId: grp?.groupId || undefined,
        skill: skObj.name,
        skillId: q.skill,
        type: 'mcq',
        text: q.text ?? '',
        options: opts,
        correctIndex: q.ans,
        solution: q.sol ?? '',
        difficulty: 'غير محدد', // Never guess legacy difficulty
        status: reviewNotes.length > 0 ? 'pending' : 'approved',
        reviewNotes: reviewNotes.length > 0 ? reviewNotes : undefined,
        src: q.src || undefined,
        imgKeys: imgKeys.length > 0 ? imgKeys : undefined,
        imgRef: q.img !== undefined ? q.img : undefined,
        tbl: q.tbl !== undefined ? q.tbl : undefined,
        converted: q.converted !== undefined ? Boolean(q.converted) : undefined,
        order: idx + 1,
      });
    } catch (err) {
      failedQuestions.push({ id: q.id || `index_${idx}`, reason: [String(err.message || err)] });
    }
  });

  // Convert essay / bank items (lossless)
  const failedEssays = [];
  const essays = [];
  let essayLatexCount = 0;

  rawBank.forEach((b, idx) => {
    try {
      const hasValidId = typeof b.id === 'string' && b.id.trim().length > 0;
      const hasValidUnit = unitIdSet.has(b.unit);
      const hasValidSkill = !b.skill || skillMap.has(b.skill);
      if (!hasValidId || !hasValidUnit || !hasValidSkill) {
        failedEssays.push({
          id: b.id || `essay_index_${idx}`,
          reason: [
            !hasValidId && 'missing_id',
            !hasValidUnit && `invalid_unit:${b.unit}`,
            !hasValidSkill && `invalid_skill:${b.skill}`,
          ].filter(Boolean),
        });
        return;
      }

      const unitObj = unitMap.get(b.unit);
      const grp = unitToGroup.get(b.unit);
      const skObj = b.skill ? skillMap.get(b.skill) : null;
      const reviewNotes = ensureArray(b.flags);
      const imgKeys = ensureArray(b.img);
      imgKeys.forEach((k) => registerMedia(k, 'essay', b.id));

      const lStats = countLatexTokens([b.text, b.claude].join(' '));
      if (lStats.dollarPairs > 0 || lStats.sqrtCount > 0 || lStats.fracCount > 0) essayLatexCount++;

      essays.push({
        id: b.id,
        unitId: b.unit,
        gradeId: TARGET_GRADE,
        sourceGroupId: grp?.groupId || undefined,
        unitTitle: unitObj?.title || b.unit,
        gradeName: gradeInfo.name,
        skill: skObj?.name || undefined,
        skillId: b.skill || undefined,
        kind: b.kind || undefined,
        src: b.src || undefined,
        prompt: b.text ?? '',
        suggestedAnswer: b.claude ?? '',
        status: reviewNotes.length > 0 ? 'pending' : 'approved',
        reviewNotes: reviewNotes.length > 0 ? reviewNotes : undefined,
        imgKeys: imgKeys.length > 0 ? imgKeys : undefined,
        imgRef: b.img !== undefined ? b.img : undefined,
        tbl: b.tbl !== undefined ? b.tbl : undefined,
        order: idx + 1,
      });
    } catch (err) {
      failedEssays.push({ id: b.id || `essay_index_${idx}`, reason: [String(err.message || err)] });
    }
  });

  // Extract media assets into migration/g7t2/assets/
  const mediaManifest = [];
  const missingMediaKeys = [];
  const undecodableMediaKeys = [];
  let totalAssetBytes = 0;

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
    const outPath = path.join(assetsDir, safeName);
    fs.writeFileSync(outPath, decoded.buffer);
    totalAssetBytes += decoded.buffer.length;

    mediaManifest.push({
      key,
      assetPath: `assets/${safeName}`,
      mimeType: decoded.mimeType,
      bytes: decoded.buffer.length,
      sha256: sha256(decoded.buffer),
      usedByQuestions: usage.usedByQuestions,
      usedByEssays: usage.usedByEssays,
      usedByUnits: usage.usedByUnits,
    });
  }

  // Write JSON outputs
  const writeJson = (filename, data) => {
    const p = path.join(outDir, filename);
    fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8');
    return fs.statSync(p).size;
  };

  const gradePayload = {
    id: gradeInfo.id,
    name: gradeInfo.name,
    shortName: 'أولى إعدادي',
    termLabel: 'الترم الثاني',
    sourceMode: 'dry-run-isolated',
    groups: rawGroups.map((g, i) => ({
      id: `${TARGET_GRADE}_u${i + 1}`,
      title: g.t,
      unitIds: g.ids,
    })),
    counts: {
      units: units.length,
      lessons: units.reduce((s, u) => s + u.lessons.length, 0),
      skills: skills.length,
      questions: questions.length,
      essays: essays.length,
      mediaAssets: mediaManifest.length,
    },
  };

  const jsonSizes = {
    'grade.json': writeJson('grade.json', gradePayload),
    'units.json': writeJson('units.json', units),
    'skills.json': writeJson('skills.json', skills),
    'questions.json': writeJson('questions.json', questions),
    'essays.json': writeJson('essays.json', essays),
    'media-manifest.json': writeJson('media-manifest.json', mediaManifest),
  };

  // Deep integrity verification checks
  const qIdSet = new Set(questions.map((q) => q.id));
  const rawQIdSet = new Set(rawQs.map((q) => q.id));
  const dupQIds = questions.length - qIdSet.size;
  const dupEssayIds = essays.length - new Set(essays.map((e) => e.id)).size;

  const missingQuestionIds = [...rawQIdSet].filter((id) => !qIdSet.has(id));
  const allModelRefs = units.flatMap((u) => u.models.flatMap((m) => m.questionIds));
  const brokenModelRefs = allModelRefs.filter((qid) => !qIdSet.has(qid));

  const badAnswers = questions.filter(
    (q) =>
      typeof q.correctIndex !== 'number' ||
      q.correctIndex < 0 ||
      q.correctIndex >= (q.options?.length || 0)
  );
  const emptySolutions = questions.filter((q) => !String(q.solution || '').trim());
  const emptyEssaySolutions = essays.filter((e) => !String(e.suggestedAnswer || '').trim());

  const brokenUnitLinks = [
    ...questions.filter((q) => !unitIdSet.has(q.unitId)),
    ...essays.filter((e) => !unitIdSet.has(e.unitId)),
    ...skills.filter((s) => !unitIdSet.has(s.unitId)),
  ];
  const brokenSkillLinks = [
    ...questions.filter((q) => !skillMap.has(q.skillId)),
    ...essays.filter((e) => e.skillId && !skillMap.has(e.skillId)),
  ];

  // Verify zero embedded base64 data URIs leaked into questions.json / essays.json / units.json
  const jsonTextCombined = ['questions.json', 'essays.json', 'units.json']
    .map((f) => fs.readFileSync(path.join(outDir, f), 'utf8'))
    .join('\n');
  const leakedBase64Count = (jsonTextCombined.match(/data:image\//g) || []).length;

  const report = {
    gradeId: TARGET_GRADE,
    mode: 'dry-run',
    generatedAt: new Date().toISOString(),
    counts: {
      sourceUnits: rawUnits.length,
      convertedUnits: units.length,
      sourceLessons: rawUnits.reduce((s, u) => s + (u.lessons?.length || 0), 0),
      convertedLessons: units.reduce((s, u) => s + u.lessons.length, 0),
      sourceLaws: rawUnits.reduce((s, u) => s + (u.laws?.length || 0), 0),
      convertedLaws: units.reduce((s, u) => s + u.laws.length, 0),
      sourceExamples: rawUnits.reduce((s, u) => s + (u.examples?.length || 0), 0),
      convertedExamples: units.reduce((s, u) => s + u.examples.length, 0),
      sourceModels: rawUnits.reduce((s, u) => s + (u.models?.length || 0), 0),
      convertedModels: units.reduce((s, u) => s + u.models.length, 0),
      sourceSkills: rawSkills.length,
      convertedSkills: skills.length,
      sourceQuestions: rawQs.length,
      convertedQuestions: questions.length,
      sourceEssays: rawBank.length,
      convertedEssays: essays.length,
      questionsPending: questions.filter((q) => q.status === 'pending').length,
      questionsApproved: questions.filter((q) => q.status === 'approved').length,
      essaysPending: essays.filter((e) => e.status === 'pending').length,
      essaysApproved: essays.filter((e) => e.status === 'approved').length,
      difficultyUnspecifiedCount: questions.filter((q) => q.difficulty === 'غير محدد').length,
    },
    integrity: {
      failedQuestionsCount: failedQuestions.length,
      failedQuestions,
      failedEssaysCount: failedEssays.length,
      failedEssays,
      missingQuestionIdsCount: missingQuestionIds.length,
      missingQuestionIds,
      duplicateQuestionIdsCount: dupQIds,
      duplicateEssayIdsCount: dupEssayIds,
      compositeDuplicateCandidatesCount: duplicateCandidates.length,
      compositeDuplicateCandidates: duplicateCandidates,
      brokenModelQuestionRefsCount: brokenModelRefs.length,
      brokenModelQuestionRefs: brokenModelRefs.slice(0, 20),
      badAnswersCount: badAnswers.length,
      emptySolutionsCount: emptySolutions.length,
      emptyEssaySolutionsCount: emptyEssaySolutions.length,
      brokenUnitLinksCount: brokenUnitLinks.length,
      brokenSkillLinksCount: brokenSkillLinks.length,
    },
    richContent: {
      uniqueReferencedImages: mediaUsage.size,
      extractedMediaAssets: mediaManifest.length,
      missingMediaKeys,
      undecodableMediaKeys,
      leakedBase64InJson: leakedBase64Count,
      questionsWithImages: questions.filter((q) => q.imgKeys?.length).length,
      essaysWithImages: essays.filter((e) => e.imgKeys?.length).length,
      questionsWithTables: questions.filter((q) => q.tbl !== undefined).length,
      essaysWithTables: essays.filter((e) => e.tbl !== undefined).length,
      questionsWithInlineHtmlTables: inlineHtmlTablesCount,
      questionsWithLatex: latexQuestionsCount,
      essaysWithLatex: essayLatexCount,
      totalLatexDollarExpressions: totalDollarPairs,
      totalSqrtTokens,
      totalFracTokens,
    },
    sizesBytes: {
      json: jsonSizes,
      totalJsonBytes: Object.values(jsonSizes).reduce((s, n) => s + n, 0),
      totalAssetsBytes: totalAssetBytes,
      totalBundleBytes: Object.values(jsonSizes).reduce((s, n) => s + n, 0) + totalAssetBytes,
    },
  };

  jsonSizes['verification-report.json'] = writeJson('verification-report.json', report);
  report.sizesBytes.json = jsonSizes;
  report.sizesBytes.totalJsonBytes = Object.values(jsonSizes).reduce((s, n) => s + n, 0);
  report.sizesBytes.totalBundleBytes = report.sizesBytes.totalJsonBytes + totalAssetBytes;
  writeJson('verification-report.json', report);

  console.log(JSON.stringify(report, null, 2));
};

run().catch((err) => {
  console.error('IMPORT_DRY_RUN_ERROR:', err);
  process.exit(1);
});
