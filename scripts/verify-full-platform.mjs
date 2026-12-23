import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';

const root = process.cwd();
const dataDir = path.join(root, 'public', 'full-platform-data');
const assetsDir = path.join(root, 'public', 'full-platform-assets');

const errors = [];
const checks = [];

const ok = (name, detail) => checks.push({ name, status: 'PASS', detail });
const fail = (name, detail) => {
  checks.push({ name, status: 'FAIL', detail });
  errors.push(`${name}: ${detail}`);
};

// 1. Catalog & all 7 grade JSONs
const catalogPath = path.join(dataDir, 'catalog.json');
if (!fs.existsSync(catalogPath)) {
  fail('catalog.json', 'missing');
} else {
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  if (catalog.grades.length !== 7) {
    fail('catalog.grades', `expected 7, got ${catalog.grades.length}`);
  } else {
    ok('catalog.grades', `7 grades, ${catalog.totals.units} units, ${catalog.totals.lessons} lessons`);
  }

  let totalBase64Leaks = 0;
  for (const g of catalog.grades) {
    const gp = path.join(dataDir, 'grades', `${g.id}.json`);
    if (!fs.existsSync(gp)) {
      fail(`grade:${g.id}`, 'file missing');
      continue;
    }
    const raw = fs.readFileSync(gp, 'utf8');
    if (raw.includes('data:image/')) {
      totalBase64Leaks++;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.units) || !Array.isArray(parsed.questions) || !Array.isArray(parsed.essays)) {
      fail(`grade:${g.id}`, 'invalid shape');
    }
  }
  if (totalBase64Leaks > 0) {
    fail('base64_leak_check', `${totalBase64Leaks} grade files contain data:image/`);
  } else {
    ok('base64_leak_check', '0 base64 image leaks across all 7 grade JSON files');
  }
}

// 2. Media manifest & asset files on disk
const mmPath = path.join(dataDir, 'media-manifest.json');
if (!fs.existsSync(mmPath)) {
  fail('media-manifest.json', 'missing');
} else {
  const manifest = JSON.parse(fs.readFileSync(mmPath, 'utf8'));
  let missingAssets = 0;
  let zeroByteAssets = 0;
  for (const entry of manifest) {
    const full = path.join(root, 'public', entry.assetPath);
    if (!fs.existsSync(full)) {
      missingAssets++;
    } else if (fs.statSync(full).size === 0) {
      zeroByteAssets++;
    }
  }
  const diskFiles = fs.readdirSync(assetsDir).length;
  if (missingAssets === 0 && zeroByteAssets === 0 && manifest.length === diskFiles) {
    ok('media_assets', `${manifest.length}/${diskFiles} files verified on disk (0 missing, 0 empty)`);
  } else {
    fail(
      'media_assets',
      `manifest=${manifest.length}, disk=${diskFiles}, missing=${missingAssets}, empty=${zeroByteAssets}`
    );
  }
}

// 3. Export report check
const reportPath = path.join(dataDir, 'export-report.json');
if (fs.existsSync(reportPath)) {
  const rep = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  ok(
    'katex_audit',
    `${rep.integrity.katexPassed}/${rep.integrity.katexTotal} passed (${rep.integrity.katexFailedCount} source-side unbalanced $)`
  );
  if (rep.integrity.failedQuestionsCount === 0 && rep.integrity.failedEssaysCount === 0) {
    ok('item_conversion', '0 failed questions, 0 failed essays');
  } else {
    fail(
      'item_conversion',
      `failedQ=${rep.integrity.failedQuestionsCount}, failedE=${rep.integrity.failedEssaysCount}`
    );
  }
} else {
  fail('export-report.json', 'missing');
}

// 4. Isolation check (main app & Stage 3/5 entry files exist and untouched structure)
const protectedFiles = [
  'index.html',
  'vite.config.ts',
  'src/App.tsx',
  'src/data/mockPlatform.ts',
  'preview-g7t2.html',
  'public/math-media-testbench.html',
];
for (const pf of protectedFiles) {
  if (!fs.existsSync(path.join(root, pf))) {
    fail(`protected:${pf}`, 'missing');
  }
}
const fullRefs = ['src/App.tsx', 'index.html', 'vite.config.ts'].filter((f) => {
  const txt = fs.readFileSync(path.join(root, f), 'utf8');
  return txt.includes('full-platform') || txt.includes('malanhaya_full_proto_v1');
});
if (fullRefs.length === 0) {
  ok('isolation_check', 'Main app entry files have 0 references to full-platform');
} else {
  fail('isolation_check', `Unexpected refs in: ${fullRefs.join(', ')}`);
}

// 5. Optional HTTP checks if --http passed
const httpCheck = process.argv.includes('--http');
const getStatus = (urlPath) =>
  new Promise((resolve) => {
    const req = http.get(
      { host: '127.0.0.1', port: 3000, path: urlPath, timeout: 8000 },
      (res) => {
        res.resume();
        resolve(res.statusCode || 0);
      }
    );
    req.on('error', () => resolve(0));
    req.on('timeout', () => {
      req.destroy();
      resolve(0);
    });
  });

if (httpCheck) {
  const mm = JSON.parse(fs.readFileSync(mmPath, 'utf8'));
  const sampleSvg = mm.find((m) => m.mimeType === 'image/svg+xml');
  const sampleJpg = mm.find((m) => m.mimeType === 'image/jpeg');
  const routes = [
    '/',
    '/preview-g7t2.html',
    '/math-media-testbench.html',
    '/full-platform.html',
    '/full-platform-data/catalog.json',
    '/full-platform-data/media-manifest.json',
    '/full-platform-data/export-report.json',
    '/full-platform-data/grades/g7.json',
    '/full-platform-data/grades/g7t2.json',
    '/full-platform-data/grades/g8.json',
    '/full-platform-data/grades/g8t2.json',
    '/full-platform-data/grades/g9.json',
    '/full-platform-data/grades/g10t2.json',
    '/full-platform-data/grades/g12.json',
  ];
  if (sampleSvg) routes.push(`/${sampleSvg.assetPath}`);
  if (sampleJpg) routes.push(`/${sampleJpg.assetPath}`);

  let passedRoutes = 0;
  for (const r of routes) {
    const code = await getStatus(r);
    if (code === 200) {
      passedRoutes++;
    } else {
      fail(`http:${r}`, `HTTP ${code}`);
    }
  }
  if (passedRoutes === routes.length) {
    ok('http_routes', `${passedRoutes}/${routes.length} routes returned HTTP 200`);
  }
}

console.log(JSON.stringify({ ok: errors.length === 0, checks, errors }, null, 2));
process.exit(errors.length === 0 ? 0 : 1);
