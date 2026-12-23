import type {
  ExportReport,
  FullGradeBundle,
  MediaAssetEntry,
  PlatformCatalog,
} from './types';

let catalogPromise: Promise<PlatformCatalog> | null = null;
let reportPromise: Promise<ExportReport> | null = null;
let mediaMapPromise: Promise<Map<string, MediaAssetEntry>> | null = null;
const gradeCache = new Map<string, Promise<FullGradeBundle>>();

const BASE = './full-platform-data';

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`تعذر تحميل البيانات (${res.status}): ${url}`);
  }
  return (await res.json()) as T;
}

export function loadCatalog(): Promise<PlatformCatalog> {
  if (!catalogPromise) {
    catalogPromise = fetchJson<PlatformCatalog>(`${BASE}/catalog.json`);
  }
  return catalogPromise;
}

export function loadExportReport(): Promise<ExportReport> {
  if (!reportPromise) {
    reportPromise = fetchJson<ExportReport>(`${BASE}/export-report.json`);
  }
  return reportPromise;
}

export function loadMediaMap(): Promise<Map<string, MediaAssetEntry>> {
  if (!mediaMapPromise) {
    mediaMapPromise = fetchJson<MediaAssetEntry[]>(`${BASE}/media-manifest.json`).then(
      (entries) => {
        const map = new Map<string, MediaAssetEntry>();
        for (const entry of entries) {
          map.set(entry.key, entry);
        }
        return map;
      }
    );
  }
  return mediaMapPromise;
}

export function loadGradeBundle(gradeId: string): Promise<FullGradeBundle> {
  let pending = gradeCache.get(gradeId);
  if (!pending) {
    pending = fetchJson<FullGradeBundle>(`${BASE}/grades/${encodeURIComponent(gradeId)}.json`);
    gradeCache.set(gradeId, pending);
  }
  return pending;
}

export function resolveMediaSrc(
  key: string | undefined,
  mediaMap: Map<string, MediaAssetEntry>
): string | null {
  if (!key) return null;
  const entry = mediaMap.get(key);
  if (!entry) return null;
  return `./${entry.assetPath.replace(/^\.?\//, '')}`;
}
