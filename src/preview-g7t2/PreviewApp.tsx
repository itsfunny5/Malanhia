import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  HelpCircle,
  Info,
  Monitor,
  Moon,
  ScrollText,
  Smartphone,
  Sun,
  Table2,
  Tablet,
} from 'lucide-react';
import {
  MathContentBlock,
  RichMathText,
  SvgMedia,
  type SvgMediaItem,
} from '../components/math';
import type {
  G7T2Dataset,
  G7T2Essay,
  G7T2Grade,
  G7T2Lesson,
  G7T2LessonBlock,
  G7T2MediaEntry,
  G7T2Question,
  G7T2Unit,
} from './types';

type PreviewTab = 'lesson' | 'laws' | 'mcq' | 'essay' | 'table';
type ViewportPreset = 'desktop' | 'tablet' | 'mobile';
type StatusFilter = 'all' | 'approved' | 'pending';

const DEFAULT_UNIT_ID = 'w14';
const AR_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ'];
const DATA_BASE = './preview-g7t2-data';
const ASSETS_BASE = './preview-g7t2-assets';

function resolveSvgItem(
  key: string,
  mediaMap: Record<string, G7T2MediaEntry>,
  title?: string
): SvgMediaItem | null {
  const entry = mediaMap[key];
  if (!entry) return null;
  const filename = entry.assetPath.split('/').pop() || `${key}.svg`;
  return {
    mediaKey: key,
    src: `${ASSETS_BASE}/${filename}`,
    alt: title || `رسم هندسي توضيحي (${key})`,
    caption: title ? `${title} — المعرّف: ${key}` : `المعرّف: ${key}`,
  };
}

const StatusBadge: React.FC<{ status: 'approved' | 'pending' }> = ({ status }) => {
  if (status === 'pending') {
    return (
      <span
        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0"
        style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
      >
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        يحتاج مراجعة (pending)
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0"
      style={{ backgroundColor: 'var(--ok-soft)', color: 'var(--ok)' }}
    >
      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
      معتمد (approved)
    </span>
  );
};

const TryBlockCard: React.FC<{
  block: Extract<G7T2LessonBlock, { t: 'try' }>;
  idKey: string;
}> = ({ block, idKey }) => {
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    setSelected(null);
  }, [idKey]);

  const answered = selected !== null;
  const isCorrect = selected === block.ans;

  return (
    <div
      className="rounded-2xl border p-4 sm:p-5 space-y-3"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-hair)',
      }}
    >
      <div className="flex items-center gap-2 text-xs sm:text-sm font-bold" style={{ color: 'var(--brand)' }}>
        <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>حاول بنفسك</span>
      </div>

      <RichMathText text={block.q} className="text-sm sm:text-[15px] leading-[1.85] font-medium" />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {block.opts.map((opt, idx) => {
          const isPicked = selected === idx;
          const isRightOpt = idx === block.ans;
          let bg = 'var(--bg-subtle)';
          let border = 'var(--border-hair)';
          let color = 'var(--text-ink)';

          if (answered && isRightOpt) {
            bg = 'var(--ok-soft)';
            border = 'var(--ok)';
            color = 'var(--ok)';
          } else if (answered && isPicked && !isRightOpt) {
            bg = 'var(--bad-soft)';
            border = 'var(--bad)';
            color = 'var(--bad)';
          }

          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelected(idx)}
              className="flex items-center gap-2.5 text-right rounded-xl border px-3.5 py-2.5 text-sm transition-colors cursor-pointer min-h-[44px]"
              style={{ backgroundColor: bg, borderColor: border, color }}
            >
              <span className="font-bold shrink-0">{AR_LETTERS[idx] || idx + 1}</span>
              <RichMathText text={opt} as="span" preserveLineBreaks={false} className="min-w-0" />
            </button>
          );
        })}
      </div>

      {answered && (
        <div
          className="rounded-xl p-3 text-sm leading-relaxed border"
          style={{
            backgroundColor: isCorrect ? 'var(--ok-soft)' : 'var(--warn-soft)',
            borderColor: 'var(--border-hair)',
            color: 'var(--text-ink)',
          }}
        >
          <div className="font-bold mb-1" style={{ color: isCorrect ? 'var(--ok)' : 'var(--warn)' }}>
            {isCorrect ? 'إجابة صحيحة' : `الإجابة الصحيحة هي: ${AR_LETTERS[block.ans] || block.ans + 1}`}
          </div>
          {block.sol ? (
            <RichMathText text={block.sol} as="span" />
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>لا يتوفر شرح مختصر لهذا التمرين في المصدر.</span>
          )}
        </div>
      )}
    </div>
  );
};

const QuestionPreviewCard: React.FC<{
  question: G7T2Question;
  mediaMap: Record<string, G7T2MediaEntry>;
  defaultShowSolution?: boolean;
}> = ({ question, mediaMap, defaultShowSolution = false }) => {
  const [selected, setSelected] = useState<number | null>(null);
  const [showSol, setShowSol] = useState(defaultShowSolution);

  useEffect(() => {
    setSelected(null);
    setShowSol(defaultShowSolution);
  }, [question.id, defaultShowSolution]);

  const mediaItems = useMemo(
    () =>
      (question.imgKeys || [])
        .map((k) => resolveSvgItem(k, mediaMap))
        .filter((x): x is SvgMediaItem => x !== null),
    [question.imgKeys, mediaMap]
  );

  const missingImgKeys = (question.imgKeys || []).filter((k) => !mediaMap[k]);

  return (
    <article
      className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: question.status === 'pending' ? 'var(--warn)' : 'var(--border-hair)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--border-hair)' }}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          <code
            className="px-1.5 py-0.5 rounded font-mono"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }}
          >
            {question.id}
          </code>
          <span>{question.skill}</span>
          {question.src && <span>· {question.src}</span>}
        </div>
        <StatusBadge status={question.status} />
      </div>

      {question.status === 'pending' && (
        <div
          className="rounded-xl p-3 text-xs sm:text-sm leading-relaxed border"
          style={{
            backgroundColor: 'var(--warn-soft)',
            borderColor: 'var(--warn)',
            color: 'var(--text-ink)',
          }}
        >
          <div className="font-bold mb-1" style={{ color: 'var(--warn)' }}>
            محتوى قيد المراجعة — غير معتمد للنشر
          </div>
          {question.reviewNotes?.length ? (
            <ul className="list-disc list-inside space-y-0.5">
              {question.reviewNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          ) : (
            <span>حالة السؤال في المصدر هي pending ويحتاج مراجعة.</span>
          )}
        </div>
      )}

      <MathContentBlock
        text={question.text}
        media={mediaItems}
        table={question.tbl || undefined}
      />

      {missingImgKeys.length > 0 && (
        <div className="text-xs rounded-lg p-2" style={{ backgroundColor: 'var(--bad-soft)', color: 'var(--bad)' }}>
          صور مرتبطة غير موجودة في الفهرس: {missingImgKeys.join('، ')}
        </div>
      )}

      {question.options && question.options.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {question.options.map((opt, idx) => {
            const isPicked = selected === idx;
            const isRight = question.correctIndex === idx;
            const reveal = selected !== null || showSol;

            let bg = 'var(--bg-subtle)';
            let border = 'var(--border-hair)';
            let color = 'var(--text-ink)';

            if (reveal && isRight) {
              bg = 'var(--ok-soft)';
              border = 'var(--ok)';
              color = 'var(--ok)';
            } else if (selected !== null && isPicked && !isRight) {
              bg = 'var(--bad-soft)';
              border = 'var(--bad)';
              color = 'var(--bad)';
            }

            return (
              <button
                key={idx}
                type="button"
                onClick={() => setSelected(idx)}
                className="flex items-center gap-2.5 text-right rounded-xl border px-3.5 py-2.5 text-sm transition-colors cursor-pointer min-h-[44px]"
                style={{ backgroundColor: bg, borderColor: border, color }}
              >
                <span className="font-bold shrink-0">{AR_LETTERS[idx] || idx + 1}</span>
                <RichMathText text={opt} as="span" preserveLineBreaks={false} className="min-w-0" />
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={() => setShowSol((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl border cursor-pointer min-h-[38px]"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-hair)',
            color: 'var(--brand)',
          }}
        >
          <Eye className="w-4 h-4" aria-hidden="true" />
          <span>{showSol ? 'إخفاء الحل' : 'عرض الحل النموذجي'}</span>
          {showSol ? <ChevronUp className="w-4 h-4" aria-hidden="true" /> : <ChevronDown className="w-4 h-4" aria-hidden="true" />}
        </button>

        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          الصعوبة في المصدر: {question.difficulty || 'غير محدد'}
        </span>
      </div>

      {showSol && (
        <MathContentBlock
          variant="solution"
          label={
            typeof question.correctIndex === 'number'
              ? `الحل النموذجي (الإجابة الصحيحة: ${AR_LETTERS[question.correctIndex] || question.correctIndex + 1})`
              : 'الحل النموذجي'
          }
          text={question.solution || 'لا يتوفر حل لهذا السؤال في المصدر.'}
        />
      )}
    </article>
  );
};

const EssayPreviewCard: React.FC<{
  essay: G7T2Essay;
  mediaMap: Record<string, G7T2MediaEntry>;
}> = ({ essay, mediaMap }) => {
  const [showAns, setShowAns] = useState(true);

  const mediaItems = useMemo(
    () =>
      (essay.imgKeys || [])
        .map((k) => resolveSvgItem(k, mediaMap))
        .filter((x): x is SvgMediaItem => x !== null),
    [essay.imgKeys, mediaMap]
  );

  return (
    <article
      className="rounded-2xl border p-4 sm:p-5 space-y-3.5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: essay.status === 'pending' ? 'var(--warn)' : 'var(--border-hair)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b" style={{ borderColor: 'var(--border-hair)' }}>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" style={{ color: 'var(--text-muted)' }}>
          <code
            className="px-1.5 py-0.5 rounded font-mono"
            style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }}
          >
            {essay.id}
          </code>
          {essay.kind && <span>{essay.kind}</span>}
          {essay.skill && <span>· {essay.skill}</span>}
          {essay.src && <span>· {essay.src}</span>}
        </div>
        <StatusBadge status={essay.status} />
      </div>

      {essay.status === 'pending' && (
        <div
          className="rounded-xl p-3 text-xs sm:text-sm leading-relaxed border"
          style={{
            backgroundColor: 'var(--warn-soft)',
            borderColor: 'var(--warn)',
            color: 'var(--text-ink)',
          }}
        >
          <div className="font-bold mb-1" style={{ color: 'var(--warn)' }}>
            مسألة مقالية قيد المراجعة — غير معتمدة للنشر
          </div>
          {essay.reviewNotes?.length ? (
            <ul className="list-disc list-inside space-y-0.5">
              {essay.reviewNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          ) : (
            <span>حالة المسألة في المصدر هي pending وتحتاج مراجعة.</span>
          )}
        </div>
      )}

      <MathContentBlock
        label="نص المسألة المقالية"
        text={essay.prompt}
        media={mediaItems}
        table={essay.tbl || undefined}
      />

      <button
        type="button"
        onClick={() => setShowAns((v) => !v)}
        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold px-3 py-2 rounded-xl border cursor-pointer min-h-[38px]"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border-hair)',
          color: 'var(--brand)',
        }}
      >
        <Eye className="w-4 h-4" aria-hidden="true" />
        <span>{showAns ? 'إخفاء الإجابة المقترحة' : 'عرض الإجابة المقترحة'}</span>
      </button>

      {showAns && (
        <MathContentBlock
          variant="solution"
          label="الإجابة المقترحة من المصدر"
          text={
            essay.suggestedAnswer && essay.suggestedAnswer.trim().length > 0
              ? essay.suggestedAnswer
              : 'لا توجد إجابة مقترحة متوفرة لهذا السؤال في المصدر.'
          }
        />
      )}
    </article>
  );
};

export default function PreviewApp() {
  const [dataset, setDataset] = useState<G7T2Dataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [selectedUnitId, setSelectedUnitId] = useState<string>(DEFAULT_UNIT_ID);
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<PreviewTab>('lesson');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [mcqLimit, setMcqLimit] = useState<number>(6);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [viewport, setViewport] = useState<ViewportPreset>('desktop');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [gradeRes, unitsRes, questionsRes, essaysRes, manifestRes] = await Promise.all([
          fetch(`${DATA_BASE}/grade.json`),
          fetch(`${DATA_BASE}/units.json`),
          fetch(`${DATA_BASE}/questions.json`),
          fetch(`${DATA_BASE}/essays.json`),
          fetch(`${DATA_BASE}/media-manifest.json`),
        ]);
        if (!gradeRes.ok || !unitsRes.ok || !questionsRes.ok || !essaysRes.ok || !manifestRes.ok) {
          throw new Error('تعذّر تحميل ملفات بيانات المعاينة المعزولة من preview-g7t2-data.');
        }

        const [grade, units, questions, essays, manifest] = (await Promise.all([
          gradeRes.json(),
          unitsRes.json(),
          questionsRes.json(),
          essaysRes.json(),
          manifestRes.json(),
        ])) as [G7T2Grade, G7T2Unit[], G7T2Question[], G7T2Essay[], G7T2MediaEntry[]];

        if (cancelled) return;

        const mediaMap: Record<string, G7T2MediaEntry> = {};
        for (const item of manifest) {
          mediaMap[item.key] = item;
        }

        setDataset({ grade, units, questions, essays, mediaMap });

        const defaultUnit = units.find((u) => u.id === DEFAULT_UNIT_ID) || units[0];
        if (defaultUnit) {
          setSelectedGroupId(defaultUnit.groupId);
          setSelectedUnitId(defaultUnit.id);
          setSelectedLessonId(defaultUnit.lessons[0]?.id || '');
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'حدث خطأ أثناء تحميل بيانات المعاينة.');
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const currentUnit = useMemo(() => {
    if (!dataset) return null;
    return dataset.units.find((u) => u.id === selectedUnitId) || dataset.units[0] || null;
  }, [dataset, selectedUnitId]);

  const groupUnits = useMemo(() => {
    if (!dataset) return [];
    if (!selectedGroupId) return dataset.units;
    return dataset.units.filter((u) => u.groupId === selectedGroupId);
  }, [dataset, selectedGroupId]);

  const currentLesson: G7T2Lesson | null = useMemo(() => {
    if (!currentUnit) return null;
    return currentUnit.lessons.find((l) => l.id === selectedLessonId) || currentUnit.lessons[0] || null;
  }, [currentUnit, selectedLessonId]);

  const unitQuestions = useMemo(() => {
    if (!dataset || !currentUnit) return [];
    return dataset.questions.filter((q) => q.unitId === currentUnit.id);
  }, [dataset, currentUnit]);

  const filteredQuestions = useMemo(() => {
    let list = unitQuestions;
    if (statusFilter !== 'all') {
      list = list.filter((q) => q.status === statusFilter);
    }
    // Prioritize surfacing a question with an SVG diagram AND a pending question at the top
    // so reviewers immediately see both real approved+SVG and pending states without altering order IDs.
    const withImg = list.filter((q) => (q.imgKeys || []).length > 0 && q.status === 'approved');
    const pending = list.filter((q) => q.status === 'pending');
    const rest = list.filter((q) => !withImg.includes(q) && !pending.includes(q));
    return [...withImg.slice(0, 2), ...pending.slice(0, 2), ...rest, ...withImg.slice(2), ...pending.slice(2)];
  }, [unitQuestions, statusFilter]);

  const unitEssays = useMemo(() => {
    if (!dataset || !currentUnit) return [];
    return dataset.essays.filter((e) => e.unitId === currentUnit.id);
  }, [dataset, currentUnit]);

  const totalTablesCount = useMemo(() => {
    if (!dataset) return 0;
    const qTbl = dataset.questions.filter((q) => Boolean(q.tbl)).length;
    const eTbl = dataset.essays.filter((e) => Boolean(e.tbl)).length;
    return qTbl + eTbl;
  }, [dataset]);

  const approvedCount = unitQuestions.filter((q) => q.status === 'approved').length;
  const pendingCount = unitQuestions.filter((q) => q.status === 'pending').length;

  const handleGroupChange = (groupId: string) => {
    setSelectedGroupId(groupId);
    if (!dataset) return;
    const first = dataset.units.find((u) => u.groupId === groupId);
    if (first) {
      setSelectedUnitId(first.id);
      setSelectedLessonId(first.lessons[0]?.id || '');
      setMcqLimit(6);
    }
  };

  const handleUnitChange = (unitId: string) => {
    setSelectedUnitId(unitId);
    if (!dataset) return;
    const u = dataset.units.find((x) => x.id === unitId);
    if (u) {
      setSelectedGroupId(u.groupId);
      setSelectedLessonId(u.lessons[0]?.id || '');
      setMcqLimit(6);
    }
  };

  const shellWidthClass =
    viewport === 'mobile'
      ? 'max-w-[390px] border-x border-dashed'
      : viewport === 'tablet'
      ? 'max-w-[768px] border-x border-dashed'
      : 'max-w-5xl';

  if (loadError) {
    return (
      <div dir="rtl" className="min-h-dvh flex items-center justify-center p-6">
        <div className="surface-card max-w-md w-full p-6 text-center space-y-2">
          <AlertTriangle className="w-8 h-8 mx-auto" style={{ color: 'var(--bad)' }} />
          <h1 className="text-lg font-bold">تعذّر فتح المعاينة المعزولة</h1>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {loadError}
          </p>
        </div>
      </div>
    );
  }

  if (!dataset || !currentUnit) {
    return (
      <div dir="rtl" className="min-h-dvh flex items-center justify-center p-6">
        <div className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
          جارٍ تحميل معاينة {DEFAULT_UNIT_ID} (بيانات g7t2 المعزولة)...
        </div>
      </div>
    );
  }

  const tabs: { id: PreviewTab; label: string; icon: React.ReactNode }[] = [
    { id: 'lesson', label: `الدرس والشرح`, icon: <BookOpen className="w-4 h-4" aria-hidden="true" /> },
    { id: 'laws', label: `القوانين (${currentUnit.laws.length})`, icon: <ScrollText className="w-4 h-4" aria-hidden="true" /> },
    { id: 'mcq', label: `الاختيار من متعدد (${unitQuestions.length})`, icon: <HelpCircle className="w-4 h-4" aria-hidden="true" /> },
    { id: 'essay', label: `المقالي (${unitEssays.length})`, icon: <FileText className="w-4 h-4" aria-hidden="true" /> },
    { id: 'table', label: `الجداول (${totalTablesCount})`, icon: <Table2 className="w-4 h-4" aria-hidden="true" /> },
  ];

  return (
    <div dir="rtl" className="min-h-dvh flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Clean top bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-sm"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
          borderColor: 'var(--border-hair)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 font-bold text-sm"
              style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
              aria-hidden="true"
            >
              ∞
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold truncate" style={{ color: 'var(--text-ink)' }}>
                معاينة تعليمية معزولة — {dataset.grade.id}
              </div>
              <div className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                {dataset.grade.name} · قراءة فقط بدون دمج في التطبيق
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <div
              className="inline-flex items-center rounded-xl border p-0.5"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-hair)' }}
              role="group"
              aria-label="مقاس المعاينة"
            >
              {(
                [
                  { id: 'desktop', label: 'كمبيوتر', icon: <Monitor className="w-3.5 h-3.5" aria-hidden="true" /> },
                  { id: 'tablet', label: '768', icon: <Tablet className="w-3.5 h-3.5" aria-hidden="true" /> },
                  { id: 'mobile', label: '390', icon: <Smartphone className="w-3.5 h-3.5" aria-hidden="true" /> },
                ] as const
              ).map((v) => {
                const active = viewport === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setViewport(v.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer min-h-[32px]"
                    style={{
                      backgroundColor: active ? 'var(--brand)' : 'transparent',
                      color: active ? 'var(--on-brand)' : 'var(--text-muted)',
                    }}
                  >
                    {v.icon}
                    <span>{v.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex items-center justify-center w-9 h-9 rounded-xl border cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-hair)',
                color: 'var(--text-ink)',
              }}
              aria-label={darkMode ? 'تبديل إلى الوضع الفاتح' : 'تبديل إلى الوضع الداكن'}
            >
              {darkMode ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main viewport shell (respects desktop / 768px / 390px switcher) */}
      <main
        className={`flex-1 w-full mx-auto px-4 py-5 sm:py-7 pb-14 space-y-5 transition-[max-width] duration-200 ${shellWidthClass}`}
        style={{
          borderColor: viewport === 'desktop' ? 'transparent' : 'var(--accent-gold)',
        }}
      >
        {/* Subtle factual scope note */}
        <div
          className="rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 text-xs leading-relaxed"
          style={{
            backgroundColor: 'var(--accent-gold-soft)',
            borderColor: 'var(--border-hair)',
            color: 'var(--text-ink)',
          }}
        >
          <Info className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold)' }} aria-hidden="true" />
          <div>
            تعرض هذه الصفحة بيانات المصدر الفعلية في <code className="font-mono">migration/g7t2/</code> ({dataset.grade.name})
            باستخدام مكونات المرحلة الرابعة (<code className="font-mono">KaTeX 0.19.1</code> + <code className="font-mono">SVG</code>).
            حالات <code className="font-mono">approved</code> و<code className="font-mono">pending</code> محفوظة كما هي دون دمج في التطبيق الأساسي.
          </div>
        </div>

        {/* Calm grade / group / unit selector */}
        <section className="surface-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
                {dataset.grade.name}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold mt-0.5" style={{ color: 'var(--text-ink)' }}>
                {currentUnit.title}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              <code
                className="px-2 py-0.5 rounded font-mono"
                style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }}
              >
                {currentUnit.id}
              </code>
              {currentUnit.pages && <span>· {currentUnit.pages}</span>}
              {currentUnit.bookLabel && <span>· {currentUnit.bookLabel}</span>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                الوحدة الرئيسية (المحور)
              </span>
              <select
                value={selectedGroupId}
                onChange={(e) => handleGroupChange(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border px-3 text-sm bg-transparent cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hair)',
                  color: 'var(--text-ink)',
                }}
              >
                {dataset.grade.groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                الدرس / الموضوع
              </span>
              <select
                value={selectedUnitId}
                onChange={(e) => handleUnitChange(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border px-3 text-sm bg-transparent cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-hair)',
                  color: 'var(--text-ink)',
                }}
              >
                {groupUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    [{u.id}] {u.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {currentUnit.goals && currentUnit.goals.length > 0 && (
            <div className="pt-2 border-t" style={{ borderColor: 'var(--border-hair)' }}>
              <div className="text-xs font-semibold mb-1.5" style={{ color: 'var(--text-muted)' }}>
                أهداف الوحدة
              </div>
              <ul className="space-y-1 text-sm list-disc list-inside leading-relaxed">
                {currentUnit.goals.map((goal, idx) => (
                  <li key={idx}>
                    <RichMathText text={goal} as="span" />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Simple student navigation tabs */}
        <nav
          aria-label="أقسام المعاينة"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
                style={{
                  backgroundColor: active ? 'var(--brand)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--brand)' : 'var(--border-hair)',
                  color: active ? 'var(--on-brand)' : 'var(--text-ink)',
                }}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB 1: Lesson & Explanation */}
        {activeTab === 'lesson' && (
          <section className="space-y-4">
            {/* Lesson selector */}
            <div className="flex flex-wrap gap-2">
              {currentUnit.lessons.map((lesson) => {
                const active = currentLesson?.id === lesson.id;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => setSelectedLessonId(lesson.id)}
                    className="text-right rounded-xl border px-3.5 py-2 text-xs sm:text-sm font-semibold cursor-pointer min-h-[42px] max-w-full"
                    style={{
                      backgroundColor: active ? 'var(--accent-gold-soft)' : 'var(--bg-surface)',
                      borderColor: active ? 'var(--accent-gold)' : 'var(--border-hair)',
                      color: 'var(--text-ink)',
                    }}
                  >
                    <code className="text-[11px] font-mono ml-1.5 opacity-80">{lesson.id}</code>
                    <span>{lesson.title}</span>
                  </button>
                );
              })}
            </div>

            {/* Active lesson body */}
            {currentLesson && (
              <article className="surface-card p-4 sm:p-6 space-y-5">
                <div className="pb-3 border-b" style={{ borderColor: 'var(--border-hair)' }}>
                  <div className="text-xs font-mono mb-1" style={{ color: 'var(--text-muted)' }}>
                    معرّف الدرس: {currentLesson.id} · الوحدة: {currentLesson.unitId}
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold" style={{ color: 'var(--text-ink)' }}>
                    {currentLesson.title}
                  </h2>
                </div>

                <div className="space-y-4">
                  {currentLesson.blocks.map((block, idx) => {
                    if (block.t === 'h') {
                      return (
                        <h3
                          key={idx}
                          className="text-base sm:text-lg font-bold pt-2"
                          style={{ color: 'var(--brand)' }}
                        >
                          <RichMathText text={block.x} as="span" />
                        </h3>
                      );
                    }

                    if (block.t === 'p') {
                      return (
                        <RichMathText
                          key={idx}
                          text={block.x}
                          className="text-sm sm:text-[15px] leading-[1.9]"
                        />
                      );
                    }

                    if (block.t === 'law') {
                      const law = currentUnit.laws[block.i];
                      if (!law) return null;
                      return (
                        <MathContentBlock
                          key={idx}
                          variant="law"
                          label={`قانون: ${law.name} (${law.id})`}
                          math={law.formula}
                          text={law.note}
                          footerNote={
                            law.example
                              ? `مثال: ${law.example}${law.src ? ` · ${law.src}` : ''}`
                              : law.src
                          }
                        />
                      );
                    }

                    if (block.t === 'ex') {
                      return (
                        <MathContentBlock
                          key={idx}
                          variant="example"
                          label={block.title || 'مثال محلول'}
                          text={block.q}
                          steps={(block.steps || []).map((st) => st.x)}
                        />
                      );
                    }

                    if (block.t === 'fig') {
                      const item = resolveSvgItem(block.k, dataset.mediaMap, block.title);
                      if (!item) {
                        return (
                          <div
                            key={idx}
                            className="rounded-2xl p-4 border text-xs sm:text-sm space-y-1"
                            style={{
                              backgroundColor: 'var(--warn-soft)',
                              borderColor: 'var(--warn)',
                              color: 'var(--text-ink)',
                            }}
                          >
                            <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--warn)' }}>
                              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>صورة الدرس غير مستخرجة في حزمة g7t2 الحالية (pending media)</span>
                            </div>
                            <div>
                              المفتاح: <code className="font-mono">{block.k}</code>
                              {block.title ? ` — ${block.title}` : ''}
                            </div>
                            <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                              لم تُضف هذه الصورة إلى media-manifest.json في المرحلة الثانية لأن السكربت لم يفحص فقرات الدروس (fig). لم يُرسم بديل وهمي.
                            </div>
                          </div>
                        );
                      }
                      return <SvgMedia key={idx} {...item} maxWidthClass="max-w-lg" />;
                    }

                    if (block.t === 'note') {
                      return (
                        <div
                          key={idx}
                          className="rounded-2xl border p-4 text-sm leading-[1.85]"
                          style={{
                            backgroundColor: 'var(--accent-gold-soft)',
                            borderColor: 'var(--accent-gold)',
                            color: 'var(--text-ink)',
                          }}
                        >
                          <div className="font-bold text-xs mb-1" style={{ color: 'var(--accent-gold)' }}>
                            ملاحظة مهمة
                          </div>
                          <RichMathText text={block.x} as="span" />
                        </div>
                      );
                    }

                    if (block.t === 'try') {
                      return (
                        <TryBlockCard
                          key={idx}
                          block={block}
                          idKey={`${currentLesson.id}-${idx}`}
                        />
                      );
                    }

                    if (block.t === 'end') {
                      return (
                        <div
                          key={idx}
                          className="rounded-xl p-3.5 text-sm text-center border"
                          style={{
                            backgroundColor: 'var(--ok-soft)',
                            borderColor: 'var(--border-hair)',
                            color: 'var(--ok)',
                          }}
                        >
                          <RichMathText text={block.x} as="span" />
                        </div>
                      );
                    }

                    return null;
                  })}
                </div>

                {/* Also show unit worked examples from examples[] */}
                {currentUnit.examples.length > 0 && (
                  <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--border-hair)' }}>
                    <h3 className="text-base font-bold" style={{ color: 'var(--text-ink)' }}>
                      أمثلة الوحدة الإضافية ({currentUnit.examples.length})
                    </h3>
                    <div className="space-y-3">
                      {currentUnit.examples.map((ex) => (
                        <MathContentBlock
                          key={ex.id}
                          variant="example"
                          label={`${ex.id}${ex.src ? ` · ${ex.src}` : ''}`}
                          text={ex.prompt}
                          footerNote={`الإجابة: ${ex.answer}`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </article>
            )}
          </section>
        )}

        {/* TAB 2: Laws */}
        {activeTab === 'laws' && (
          <section className="space-y-3">
            {currentUnit.laws.map((law) => (
              <MathContentBlock
                key={law.id}
                variant="law"
                label={`${law.name} (${law.id})`}
                math={law.formula}
                text={law.note}
                footerNote={
                  law.example
                    ? `مثال: ${law.example}${law.src ? ` · ${law.src}` : ''}`
                    : law.src
                }
              />
            ))}
          </section>
        )}

        {/* TAB 3: MCQs */}
        {activeTab === 'mcq' && (
          <section className="space-y-4">
            <div className="surface-card p-3.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'all', label: `الكل (${unitQuestions.length})` },
                    { id: 'approved', label: `معتمد (${approvedCount})` },
                    { id: 'pending', label: `يحتاج مراجعة (${pendingCount})` },
                  ] as const
                ).map((f) => {
                  const active = statusFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setStatusFilter(f.id);
                        setMcqLimit(6);
                      }}
                      className="px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer min-h-[36px]"
                      style={{
                        backgroundColor: active ? 'var(--brand)' : 'var(--bg-subtle)',
                        borderColor: active ? 'var(--brand)' : 'var(--border-hair)',
                        color: active ? 'var(--on-brand)' : 'var(--text-ink)',
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                تُقدّم الأسئلة ذات الصور وأسئلة pending أولاً لتسهيل المراجعة
              </span>
            </div>

            {filteredQuestions.length === 0 ? (
              <div className="surface-card p-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                لا توجد أسئلة مطابقة لهذا التصنيف داخل هذه الوحدة.
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {filteredQuestions.slice(0, mcqLimit).map((q) => (
                    <QuestionPreviewCard
                      key={q.id}
                      question={q}
                      mediaMap={dataset.mediaMap}
                      defaultShowSolution={q.status === 'pending'}
                    />
                  ))}
                </div>

                {filteredQuestions.length > mcqLimit && (
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setMcqLimit((n) => n + 10)}
                      className="px-5 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer min-h-[44px]"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hair)',
                        color: 'var(--brand)',
                      }}
                    >
                      عرض المزيد ({filteredQuestions.length - mcqLimit} سؤالاً متبقياً)
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* TAB 4: Essays */}
        {activeTab === 'essay' && (
          <section className="space-y-4">
            {unitEssays.length === 0 ? (
              <div className="surface-card p-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                لا توجد مسائل مقالية لهذه الوحدة في المصدر.
              </div>
            ) : (
              unitEssays.map((essay) => (
                <EssayPreviewCard key={essay.id} essay={essay} mediaMap={dataset.mediaMap} />
              ))
            )}
          </section>
        )}

        {/* TAB 5: Structured Tables */}
        {activeTab === 'table' && (
          <section className="surface-card p-5 sm:p-6 space-y-3 text-center">
            <Table2 className="w-8 h-8 mx-auto opacity-75" style={{ color: 'var(--accent-gold)' }} aria-hidden="true" />
            <h2 className="text-base sm:text-lg font-bold" style={{ color: 'var(--text-ink)' }}>
              لا توجد جداول منظّمة (tbl) في بيانات g7t2
            </h2>
            <p className="text-sm leading-relaxed max-w-xl mx-auto" style={{ color: 'var(--text-muted)' }}>
              تم فحص جميع الأسئلة الـ <strong>{dataset.questions.length.toLocaleString('en-US')}</strong> والمسائل المقالية الـ{' '}
              <strong>{dataset.essays.length}</strong> والوحدات الـ <strong>{dataset.units.length}</strong> في{' '}
              <code className="font-mono">migration/g7t2/</code>، وبلغ عدد العينات التي تحتوي على جدول{' '}
              <code className="font-mono">tbl</code> يساوي <strong>{totalTablesCount}</strong>.
              التزاماً بضابط عدم اختراع أي محتوى، لم يُضف جدول تجريبي وهمي. علماً بأن{' '}
              <code className="font-mono">MathContentBlock</code> جاهز لعرض الجداول تلقائياً عند اختبار صف يحتوي عليها.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
