import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Database,
  Edit3,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { RichMathText, SvgMedia } from '../../components/math';
import { resolveMediaSrc } from '../dataLoader';
import type {
  AttemptRecord,
  ContentStatus,
  EssayOverride,
  ExportReport,
  FullEssay,
  FullGradeBundle,
  FullQuestion,
  MediaAssetEntry,
  PlatformCatalog,
  PlatformSettings,
  PrototypeState,
  QuestionOverride,
  SkillStat,
} from '../types';
import { RichTable } from './RichTable';

export interface TeacherPanelProps {
  catalog: PlatformCatalog;
  report: ExportReport | null;
  selectedGradeId: string;
  gradeBundle: FullGradeBundle | null;
  loadingGrade: boolean;
  mediaMap: Map<string, MediaAssetEntry>;
  effectiveQuestions: FullQuestion[];
  effectiveEssays: FullEssay[];
  overlay: PrototypeState['teacherOverlay'];
  attempts: AttemptRecord[];
  skillStats: Record<string, SkillStat>;
  settings: PlatformSettings;
  onSelectGrade: (gradeId: string) => void;
  onUpdateQuestion: (id: string, patch: Omit<QuestionOverride, 'updatedAt'>) => void;
  onAddQuestion: (q: FullQuestion) => void;
  onDeleteQuestion: (id: string) => void;
  onUpdateEssay: (id: string, patch: Omit<EssayOverride, 'updatedAt'>) => void;
  onAddEssay: (e: FullEssay) => void;
  onDeleteEssay: (id: string) => void;
  onUpdateSettings: (patch: Partial<PlatformSettings>) => void;
  onResetPrototype: () => void;
}

type TeacherTab = 'overview' | 'bank' | 'students' | 'settings';

export const TeacherPanel: React.FC<TeacherPanelProps> = ({
  catalog,
  report,
  selectedGradeId,
  gradeBundle,
  loadingGrade,
  mediaMap,
  effectiveQuestions,
  effectiveEssays,
  overlay,
  attempts,
  skillStats,
  settings,
  onSelectGrade,
  onUpdateQuestion,
  onAddQuestion,
  onDeleteQuestion,
  onUpdateEssay,
  onAddEssay,
  onDeleteEssay,
  onUpdateSettings,
  onResetPrototype,
}) => {
  const [tab, setTab] = useState<TeacherTab>('overview');
  const [bankKind, setBankKind] = useState<'mcq' | 'essay'>('mcq');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ContentStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(25);
  const [editingQuestion, setEditingQuestion] = useState<FullQuestion | null>(null);
  const [addingQuestion, setAddingQuestion] = useState(false);
  const [editingEssay, setEditingEssay] = useState<FullEssay | null>(null);
  const [addingEssay, setAddingEssay] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [deletingId, setDeletingId] = useState<{ kind: 'mcq' | 'essay'; id: string } | null>(null);

  const [newQUnit, setNewQUnit] = useState('');
  const [newQSkill, setNewQSkill] = useState('');
  const [newQText, setNewQText] = useState('');
  const [newQOpts, setNewQOpts] = useState<[string, string, string, string]>(['', '', '', '']);
  const [newQCorrect, setNewQCorrect] = useState(0);
  const [newQSol, setNewQSol] = useState('');
  const [newQStatus, setNewQStatus] = useState<ContentStatus>('approved');

  const [newEUnit, setNewEUnit] = useState('');
  const [newESkill, setNewESkill] = useState('');
  const [newEPrompt, setNewEPrompt] = useState('');
  const [newEAnswer, setNewEAnswer] = useState('');
  const [newEStatus, setNewEStatus] = useState<ContentStatus>('approved');

  const units = gradeBundle?.units ?? [];

  const filteredQuestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectiveQuestions.filter((item) => {
      if (unitFilter !== 'all' && item.unitId !== unitFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const hay = `${item.id} ${item.text} ${item.skill ?? ''} ${item.src ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [effectiveQuestions, unitFilter, statusFilter, searchQuery]);

  const filteredEssays = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectiveEssays.filter((item) => {
      if (unitFilter !== 'all' && item.unitId !== unitFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (q) {
        const hay = `${item.id} ${item.prompt} ${item.skill ?? ''} ${item.src ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [effectiveEssays, unitFilter, statusFilter, searchQuery]);

  const overlayEditsCount =
    Object.keys(overlay.questionOverrides).length +
    overlay.customQuestions.length +
    Object.keys(overlay.deletedQuestionIds).length +
    Object.keys(overlay.essayOverrides).length +
    overlay.customEssays.length +
    Object.keys(overlay.deletedEssayIds).length;

  const avgScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.percent, 0) / attempts.length)
      : 0;

  const weakSkillsList = Object.values(skillStats)
    .filter((s) => s.total > 0)
    .sort((a, b) => a.correct / a.total - b.correct / b.total)
    .slice(0, 12);

  const openEditQuestion = (item: FullQuestion) => {
    setEditingQuestion(item);
    setNewQUnit(item.unitId);
    setNewQSkill(item.skill || '');
    setNewQText(item.text);
    setNewQOpts([
      item.options[0] ?? '',
      item.options[1] ?? '',
      item.options[2] ?? '',
      item.options[3] ?? '',
    ]);
    setNewQCorrect(item.correctIndex);
    setNewQSol(item.solution || '');
    setNewQStatus(item.status);
  };

  const openAddQuestion = () => {
    setAddingQuestion(true);
    setNewQUnit(units[0]?.id || '');
    setNewQSkill('');
    setNewQText('');
    setNewQOpts(['', '', '', '']);
    setNewQCorrect(0);
    setNewQSol('');
    setNewQStatus('approved');
  };

  const submitQuestionModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQText.trim() || !gradeBundle) return;
    const opts = newQOpts.map((o) => o.trim()).filter(Boolean);
    if (opts.length < 2) return;
    if (editingQuestion) {
      onUpdateQuestion(editingQuestion.id, {
        text: newQText.trim(),
        options: newQOpts.map((o) => o.trim() || '—'),
        correctIndex: Math.min(newQCorrect, 3),
        solution: newQSol.trim(),
        status: newQStatus,
        skill: newQSkill.trim() || 'مهارة عامة',
      });
      setEditingQuestion(null);
    } else {
      const targetUnitId = newQUnit || units[0]?.id || '';
      onAddQuestion({
        id: `custom_q_${Date.now()}`,
        unitId: targetUnitId,
        gradeId: gradeBundle.grade.id,
        skill: newQSkill.trim() || 'مهارة مضافة',
        type: 'mcq',
        text: newQText.trim(),
        options: newQOpts.map((o) => o.trim() || '—'),
        correctIndex: Math.min(newQCorrect, 3),
        solution: newQSol.trim(),
        status: newQStatus,
        order: 9999,
        isCustom: true,
      });
      setAddingQuestion(false);
    }
  };

  const openEditEssay = (item: FullEssay) => {
    setEditingEssay(item);
    setNewEUnit(item.unitId);
    setNewESkill(item.skill || '');
    setNewEPrompt(item.prompt);
    setNewEAnswer(item.suggestedAnswer || '');
    setNewEStatus(item.status);
  };

  const openAddEssay = () => {
    setAddingEssay(true);
    setNewEUnit(units[0]?.id || '');
    setNewESkill('');
    setNewEPrompt('');
    setNewEAnswer('');
    setNewEStatus('approved');
  };

  const submitEssayModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEPrompt.trim() || !gradeBundle) return;
    if (editingEssay) {
      onUpdateEssay(editingEssay.id, {
        prompt: newEPrompt.trim(),
        suggestedAnswer: newEAnswer.trim(),
        status: newEStatus,
        skill: newESkill.trim() || 'مهارة عامة',
      });
      setEditingEssay(null);
    } else {
      const targetUnit = units.find((u) => u.id === (newEUnit || units[0]?.id));
      onAddEssay({
        id: `custom_e_${Date.now()}`,
        unitId: targetUnit?.id || '',
        gradeId: gradeBundle.grade.id,
        unitTitle: targetUnit?.title,
        gradeName: gradeBundle.grade.name,
        skill: newESkill.trim() || 'مهارة مضافة',
        kind: 'سؤال مقالي مضاف',
        prompt: newEPrompt.trim(),
        suggestedAnswer: newEAnswer.trim(),
        status: newEStatus,
        order: 9999,
        isCustom: true,
      });
      setAddingEssay(false);
    }
  };

  return (
    <div className="animate-view space-y-5">
      {/* Header & Tabs */}
      <div className="surface-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[var(--accent-gold)]">لوحة تحكم المعلم</p>
            <h2 className="mt-0.5 text-xl font-bold text-[var(--text-ink)] sm:text-2xl">
              إدارة المحتوى والمراجعة ومتابعة الطلاب
            </h2>
          </div>
          <span className="rounded-xl bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-muted)] tabular-nums">
            تعديلات محلية محفوظة: <strong className="text-[var(--text-ink)]">{overlayEditsCount}</strong>
          </span>
        </div>

        <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto border-t border-[var(--border-hair)] pt-3">
          {[
            { id: 'overview', label: 'نظرة عامة وتغطية الصفوف', icon: BarChart3 },
            { id: 'bank', label: 'بنك الأسئلة والمقالي', icon: Database },
            { id: 'students', label: 'محاولات الطلاب', icon: Users },
            { id: 'settings', label: 'الإعدادات', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as TeacherTab)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? 'bg-[var(--brand)] text-[var(--on-brand)]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-ink)] hover:bg-[var(--border-hair)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="surface-card p-4">
              <p className="text-xs text-[var(--text-muted)]">الصفوف والوحدات</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-ink)]">
                {catalog.totals.grades} / {catalog.totals.units}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {catalog.totals.lessons} درس شرح متداخل
              </p>
            </div>
            <div className="surface-card p-4">
              <p className="text-xs text-[var(--text-muted)]">بنك الاختيار من متعدد</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-ink)]">
                {catalog.totals.questions.toLocaleString('en-US')}
              </p>
              <p className="text-[11px] text-[var(--ok)] tabular-nums">
                {catalog.totals.questionsApproved.toLocaleString('en-US')} معتمد •{' '}
                <span className="text-[var(--warn)]">{catalog.totals.questionsPending} pending</span>
              </p>
            </div>
            <div className="surface-card p-4">
              <p className="text-xs text-[var(--text-muted)]">الأسئلة المقالية</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-ink)]">
                {catalog.totals.essays}
              </p>
              <p className="text-[11px] text-[var(--ok)] tabular-nums">
                {catalog.totals.essaysApproved} معتمد •{' '}
                <span className="text-[var(--warn)]">{catalog.totals.essaysPending} pending</span>
              </p>
            </div>
            <div className="surface-card p-4">
              <p className="text-xs text-[var(--text-muted)]">الأصول والوسائط</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-ink)]">
                {catalog.totals.mediaAssets}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
                {catalog.totals.svgAssets} SVG • {catalog.totals.jpegAssets} JPEG
              </p>
            </div>
          </div>

          <div className="surface-card overflow-hidden">
            <div className="border-b border-[var(--border-hair)] px-5 py-3.5">
              <h3 className="text-sm font-bold text-[var(--text-ink)]">تقرير تغطية الصفوف السبعة</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-xs">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-ink)]">
                  <tr>
                    <th className="px-3 py-2.5 text-right font-semibold">الصف</th>
                    <th className="px-2 py-2.5 text-center font-semibold">الوحدات</th>
                    <th className="px-2 py-2.5 text-center font-semibold">الدروس</th>
                    <th className="px-2 py-2.5 text-center font-semibold">القوانين</th>
                    <th className="px-2 py-2.5 text-center font-semibold">الأمثلة</th>
                    <th className="px-2 py-2.5 text-center font-semibold">MCQ (معتمد/pending)</th>
                    <th className="px-2 py-2.5 text-center font-semibold">مقالي (معتمد/pending)</th>
                    <th className="px-2 py-2.5 text-center font-semibold">صور / جداول</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hair)] tabular-nums">
                  {catalog.grades.map((g) => (
                    <tr key={g.id} className="hover:bg-[var(--bg-canvas)]/70">
                      <td className="px-3 py-2.5 text-right font-semibold text-[var(--text-ink)]">
                        {g.name}
                      </td>
                      <td className="px-2 py-2.5 text-center">{g.counts.units}</td>
                      <td className="px-2 py-2.5 text-center">
                        {g.counts.lessons === 0 ? (
                          <span className="rounded bg-[var(--warn-soft)] px-1.5 py-0.5 text-[var(--warn)]">
                            0
                          </span>
                        ) : (
                          g.counts.lessons
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center">{g.counts.laws}</td>
                      <td className="px-2 py-2.5 text-center">{g.counts.examples}</td>
                      <td className="px-2 py-2.5 text-center">
                        {g.counts.questions} ({g.counts.questionsApproved}/{g.counts.questionsPending})
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        {g.counts.essays} ({g.counts.essaysApproved}/{g.counts.essaysPending})
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        {g.counts.questionsWithImg + g.counts.essaysWithImg} /{' '}
                        {g.counts.questionsWithTbl + g.counts.essaysWithTbl}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {report && (
            <div className="surface-card space-y-3 p-5">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-ink)]">
                <AlertTriangle className="h-4 w-4 text-[var(--warn)]" />
                <span>فحص الجودة والنواقص المعروفة في المصدر</span>
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                <div className="rounded-xl bg-[var(--ok-soft)] p-3 text-[var(--ok)]">
                  فحص KaTeX: <strong>{report.integrity.katexPassed.toLocaleString('en-US')}</strong> /{' '}
                  {report.integrity.katexTotal.toLocaleString('en-US')} معادلة سليمة
                </div>
                <div className="rounded-xl bg-[var(--ok-soft)] p-3 text-[var(--ok)]">
                  الصور المفقودة: <strong>{report.integrity.missingMediaKeys.length}</strong> | التالفة:{' '}
                  <strong>{report.integrity.undecodableMediaKeys.length}</strong>
                </div>
                <div className="rounded-xl bg-[var(--warn-soft)] p-3 text-[var(--warn)]">
                  أخطاء تنسيق <code>$</code> بالمصدر: <strong>{report.integrity.katexFailedCount}</strong>{' '}
                  (تُعرض بأمان)
                </div>
              </div>
              <ul className="space-y-1.5 text-xs text-[var(--text-muted)]">
                {report.incompleteItems.map((item, idx) => (
                  <li key={idx} className="rounded-lg bg-[var(--bg-subtle)] px-3 py-2">
                    <strong className="text-[var(--text-ink)]">{item.gradeId}</strong>
                    {item.id ? ` (${item.id})` : ''}: {item.note || 'إجابة مقترحة فارغة في المصدر تحتاج إضافة المعلم.'}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Bank Tab */}
      {tab === 'bank' && (
        <div className="space-y-4">
          <div className="surface-card space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBankKind('mcq');
                    setVisibleLimit(25);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
                    bankKind === 'mcq'
                      ? 'bg-[var(--brand)] text-[var(--on-brand)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-ink)]'
                  }`}
                >
                  اختيار من متعدد ({effectiveQuestions.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBankKind('essay');
                    setVisibleLimit(25);
                  }}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
                    bankKind === 'essay'
                      ? 'bg-[var(--brand)] text-[var(--on-brand)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-ink)]'
                  }`}
                >
                  مقالي ({effectiveEssays.length})
                </button>
              </div>
              <button
                type="button"
                onClick={bankKind === 'mcq' ? openAddQuestion : openAddEssay}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-[var(--on-brand)] hover:bg-[var(--brand-hover)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{bankKind === 'mcq' ? 'إضافة سؤال' : 'إضافة مقالي'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <select
                value={selectedGradeId}
                onChange={(e) => {
                  onSelectGrade(e.target.value);
                  setUnitFilter('all');
                  setVisibleLimit(25);
                }}
                className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-ink)]"
              >
                {catalog.grades.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>

              <select
                value={unitFilter}
                onChange={(e) => {
                  setUnitFilter(e.target.value);
                  setVisibleLimit(25);
                }}
                className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-ink)]"
              >
                <option value="all">جميع الوحدات</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'all' | ContentStatus);
                  setVisibleLimit(25);
                }}
                className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-ink)]"
              >
                <option value="all">كل الحالات</option>
                <option value="approved">معتمد (approved)</option>
                <option value="pending">قيد المراجعة (pending)</option>
              </select>

              <div className="relative">
                <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث بالنص أو المعرف أو المهارة..."
                  className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] py-2 pl-3 pr-8 text-xs text-[var(--text-ink)]"
                />
              </div>
            </div>
          </div>

          {loadingGrade && !gradeBundle ? (
            <div className="surface-card p-8 text-center text-sm text-[var(--text-muted)]">
              جارٍ تحميل بيانات الصف...
            </div>
          ) : bankKind === 'mcq' ? (
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                نتائج المطابقة: <strong>{filteredQuestions.length}</strong> سؤال (عرض أول{' '}
                {Math.min(visibleLimit, filteredQuestions.length)})
              </p>
              {filteredQuestions.slice(0, visibleLimit).map((item) => (
                <article key={item.id} className="surface-card p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px]" dir="ltr">
                        {item.id}
                      </code>
                      <span className="font-semibold text-[var(--brand)]">{item.skill || 'عام'}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          item.status === 'approved'
                            ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                            : 'bg-[var(--warn-soft)] text-[var(--warn)]'
                        }`}
                      >
                        {item.status === 'approved' ? 'معتمد' : 'pending'}
                      </span>
                      {item.isCustom && (
                        <span className="rounded-md bg-[var(--accent-gold-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-gold)]">
                          مضاف محليًا
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateQuestion(item.id, {
                            status: item.status === 'approved' ? 'pending' : 'approved',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hair)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {item.status === 'approved' ? 'تحويل لقيد المراجعة' : 'اعتماد'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditQuestion(item)}
                        className="rounded-lg border border-[var(--border-hair)] p-1.5 text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
                        aria-label="تعديل السؤال"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId({ kind: 'mcq', id: item.id })}
                        className="rounded-lg border border-[var(--border-hair)] p-1.5 text-[var(--bad)] hover:bg-[var(--bad-soft)]"
                        aria-label="حذف السؤال"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-sm font-medium leading-7 text-[var(--text-ink)]">
                    <RichMathText text={item.text} />
                  </div>
                  {item.tbl && <RichTable tbl={item.tbl} />}
                  {item.imgKeys && item.imgKeys.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {item.imgKeys.map((k) => {
                        const src = resolveMediaSrc(k, mediaMap);
                        return src ? (
                          <div key={k} className="w-full max-w-xs">
                            <SvgMedia src={src} alt={`شكل ${item.id}`} />
                          </div>
                        ) : null;
                      })}
                    </div>
                  )}
                  <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {item.options.map((opt, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                          idx === item.correctIndex
                            ? 'border-[var(--ok)] bg-[var(--ok-soft)] font-semibold text-[var(--ok)]'
                            : 'border-[var(--border-hair)] bg-[var(--bg-canvas)]'
                        }`}
                      >
                        <RichMathText text={opt} />
                      </div>
                    ))}
                  </div>
                  {item.reviewNotes && item.reviewNotes.length > 0 && (
                    <p className="mt-2 rounded-lg bg-[var(--warn-soft)] px-3 py-1.5 text-xs text-[var(--warn)]">
                      ملاحظات المصدر: {item.reviewNotes.join(' — ')}
                    </p>
                  )}
                </article>
              ))}
              {filteredQuestions.length > visibleLimit && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((v) => v + 25)}
                  className="w-full rounded-xl border border-[var(--border-hair)] bg-[var(--bg-surface)] py-2.5 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--bg-subtle)]"
                >
                  عرض المزيد ({filteredQuestions.length - visibleLimit} متبقي)
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[var(--text-muted)] tabular-nums">
                نتائج المطابقة: <strong>{filteredEssays.length}</strong> سؤال مقالي
              </p>
              {filteredEssays.slice(0, visibleLimit).map((item) => (
                <article key={item.id} className="surface-card p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px]" dir="ltr">
                        {item.id}
                      </code>
                      <span className="font-semibold text-[var(--brand)]">{item.kind || 'مقالي'}</span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          item.status === 'approved'
                            ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                            : 'bg-[var(--warn-soft)] text-[var(--warn)]'
                        }`}
                      >
                        {item.status === 'approved' ? 'معتمد' : 'pending'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEssay(item.id, {
                            status: item.status === 'approved' ? 'pending' : 'approved',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hair)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {item.status === 'approved' ? 'قيد المراجعة' : 'اعتماد'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditEssay(item)}
                        className="rounded-lg border border-[var(--border-hair)] p-1.5 text-[var(--text-ink)] hover:bg-[var(--bg-subtle)]"
                        aria-label="تعديل السؤال المقالي"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingId({ kind: 'essay', id: item.id })}
                        className="rounded-lg border border-[var(--border-hair)] p-1.5 text-[var(--bad)] hover:bg-[var(--bad-soft)]"
                        aria-label="حذف السؤال المقالي"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-sm font-medium leading-7 text-[var(--text-ink)]">
                    <RichMathText text={item.prompt} />
                  </div>
                  {item.tbl && <RichTable tbl={item.tbl} />}
                  <div className="mt-2 rounded-lg bg-[var(--bg-subtle)] px-3 py-2 text-xs leading-6">
                    <strong className="text-[var(--brand)]">الحل المقترح: </strong>
                    {item.suggestedAnswer?.trim() ? (
                      <RichMathText text={item.suggestedAnswer} />
                    ) : (
                      <span className="text-[var(--warn)]">فارغ في المصدر — اضغط تعديل لإضافة الحل.</span>
                    )}
                  </div>
                  {item.reviewNotes && item.reviewNotes.length > 0 && (
                    <p className="mt-2 rounded-lg bg-[var(--warn-soft)] px-3 py-1.5 text-xs text-[var(--warn)]">
                      ملاحظات المصدر: {item.reviewNotes.join(' — ')}
                    </p>
                  )}
                </article>
              ))}
              {filteredEssays.length > visibleLimit && (
                <button
                  type="button"
                  onClick={() => setVisibleLimit((v) => v + 25)}
                  className="w-full rounded-xl border border-[var(--border-hair)] bg-[var(--bg-surface)] py-2.5 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--bg-subtle)]"
                >
                  عرض المزيد ({filteredEssays.length - visibleLimit} متبقي)
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Students Tab */}
      {tab === 'students' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="surface-card p-4">
              <p className="text-xs text-[var(--text-muted)]">إجمالي المحاولات المسجلة</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-ink)]">
                {attempts.length}
              </p>
            </div>
            <div className="surface-card p-4">
              <p className="text-xs text-[var(--text-muted)]">متوسط الدرجات</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--brand)]">
                {avgScore}%
              </p>
            </div>
            <div className="surface-card p-4">
              <p className="text-xs text-[var(--text-muted)]">نسبة الاجتياز</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--ok)]">
                {attempts.length > 0
                  ? Math.round((attempts.filter((a) => a.passed).length / attempts.length) * 100)
                  : 0}
                %
              </p>
            </div>
          </div>

          <div className="surface-card p-5">
            <h3 className="mb-3 text-sm font-bold text-[var(--text-ink)]">سجل المحاولات</h3>
            {attempts.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                لا توجد محاولات طلابية محفوظة في هذه الجلسة المحلية بعد. جرّب الدخول بكود طالب (مثل{' '}
                <code dir="ltr">DEMO-101</code>) وحل تدريب أو اختبار ليظهر هنا فورًا.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-xs">
                  <thead className="bg-[var(--bg-subtle)]">
                    <tr>
                      <th className="px-3 py-2 text-right font-semibold">الطالب</th>
                      <th className="px-3 py-2 text-right font-semibold">الصف / الوحدة</th>
                      <th className="px-2 py-2 text-center font-semibold">النوع</th>
                      <th className="px-2 py-2 text-center font-semibold">الدرجة</th>
                      <th className="px-2 py-2 text-center font-semibold">التاريخ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-hair)]">
                    {attempts.map((a) => (
                      <tr key={a.id}>
                        <td className="px-3 py-2 font-medium">{a.studentName}</td>
                        <td className="px-3 py-2 text-[var(--text-muted)]">
                          {a.gradeName} — {a.unitTitle}
                        </td>
                        <td className="px-2 py-2 text-center">{a.mode}</td>
                        <td className="px-2 py-2 text-center tabular-nums">
                          <span
                            className={`rounded px-1.5 py-0.5 font-bold ${
                              a.passed
                                ? 'bg-[var(--ok-soft)] text-[var(--ok)]'
                                : 'bg-[var(--bad-soft)] text-[var(--bad)]'
                            }`}
                          >
                            {a.score}/{a.total} ({a.percent}%)
                          </span>
                        </td>
                        <td className="px-2 py-2 text-center text-[var(--text-muted)]">
                          {new Date(a.completedAt).toLocaleDateString('ar-EG')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {weakSkillsList.length > 0 && (
            <div className="surface-card p-5">
              <h3 className="mb-3 text-sm font-bold text-[var(--text-ink)]">تحليل المهارات</h3>
              <div className="space-y-2">
                {weakSkillsList.map((s) => {
                  const pct = Math.round((s.correct / s.total) * 100);
                  return (
                    <div key={s.skillKey} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-[var(--text-ink)]">
                          {s.skillName} <span className="text-[var(--text-muted)]">({s.unitTitle})</span>
                        </span>
                        <span className="font-bold tabular-nums">{pct}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                        <div
                          className={`h-full rounded-full ${
                            pct < settings.weakSkillThreshold ? 'bg-[var(--bad)]' : 'bg-[var(--ok)]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Settings Tab */}
      {tab === 'settings' && (
        <div className="surface-card max-w-2xl space-y-5 p-5">
          <h3 className="text-base font-bold text-[var(--text-ink)]">إعدادات النسخة التجريبية</h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="space-y-1 text-xs">
              <span className="block font-semibold text-[var(--text-ink)]">مدة الاختبار (دقائق)</span>
              <input
                type="number"
                min={5}
                max={120}
                value={settings.examMinutes}
                onChange={(e) => onUpdateSettings({ examMinutes: Number(e.target.value) || 20 })}
                className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="block font-semibold text-[var(--text-ink)]">نسبة الاجتياز (%)</span>
              <input
                type="number"
                min={30}
                max={100}
                value={settings.passThreshold}
                onChange={(e) => onUpdateSettings({ passThreshold: Number(e.target.value) || 60 })}
                className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="block font-semibold text-[var(--text-ink)]">حد المهارة الضعيفة (%)</span>
              <input
                type="number"
                min={30}
                max={95}
                value={settings.weakSkillThreshold}
                onChange={(e) =>
                  onUpdateSettings({ weakSkillThreshold: Number(e.target.value) || 65 })
                }
                className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="space-y-2.5 text-sm">
            <label className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-subtle)] px-4 py-3">
              <div>
                <p className="font-semibold text-[var(--text-ink)]">فتح الوحدات بالتسلسل</p>
                <p className="text-xs text-[var(--text-muted)]">
                  لا تُفتح الوحدة التالية حتى يجتاز الطالب الوحدة السابقة أو يُنهي دروسها.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.sequentialLock}
                onChange={(e) => onUpdateSettings({ sequentialLock: e.target.checked })}
                className="h-4 w-4 accent-[var(--brand)]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 rounded-xl bg-[var(--bg-subtle)] px-4 py-3">
              <div>
                <p className="font-semibold text-[var(--text-ink)]">
                  إدراج الأسئلة قيد المراجعة (pending) في تدريبات الطالب
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  افتراضيًا تُستخدم الأسئلة المعتمدة فقط متى توفرت.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.includePendingInStudent}
                onChange={(e) => onUpdateSettings({ includePendingInStudent: e.target.checked })}
                className="h-4 w-4 accent-[var(--brand)]"
              />
            </label>
          </div>

          <div className="border-t border-[var(--border-hair)] pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--bad)]/40 px-4 py-2 text-xs font-semibold text-[var(--bad)] hover:bg-[var(--bad-soft)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إعادة ضبط بيانات النسخة التجريبية المحلية</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--bad-soft)] p-3 text-xs">
                <span className="font-semibold text-[var(--bad)]">
                  سيتم مسح المحاولات والتعديلات المحلية فقط (ملفات المصدر الأصلية لا تتأثر). متأكد؟
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetPrototype();
                  }}
                  className="rounded-lg bg-[var(--bad)] px-3 py-1.5 font-semibold text-white"
                >
                  نعم، إعادة ضبط
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-surface)] px-3 py-1.5 font-semibold"
                >
                  إلغاء
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="surface-card animate-sheet w-full max-w-sm space-y-4 p-5">
            <h4 className="text-base font-bold text-[var(--text-ink)]">تأكيد الحذف المحلي</h4>
            <p className="text-xs leading-relaxed text-[var(--text-muted)]">
              سيتم إخفاء العنصر <code dir="ltr">{deletingId.id}</code> من العرض داخل النسخة التجريبية المحلية فقط دون تعديل ملفات المصدر الأصلية.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="rounded-lg border border-[var(--border-hair)] px-3.5 py-2 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  if (deletingId.kind === 'mcq') onDeleteQuestion(deletingId.id);
                  else onDeleteEssay(deletingId.id);
                  setDeletingId(null);
                }}
                className="rounded-lg bg-[var(--bad)] px-3.5 py-2 text-xs font-semibold text-white"
              >
                حذف محليًا
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit/Add MCQ Modal */}
      {(editingQuestion || addingQuestion) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={submitQuestionModal}
            className="surface-card animate-sheet max-h-[90dvh] w-full max-w-xl space-y-3 overflow-y-auto p-5"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-[var(--text-ink)]">
                {editingQuestion ? `تعديل السؤال (${editingQuestion.id})` : 'إضافة سؤال جديد'}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setEditingQuestion(null);
                  setAddingQuestion(false);
                }}
                className="rounded-lg p-1 hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {addingQuestion && (
              <select
                value={newQUnit}
                onChange={(e) => setNewQUnit(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={newQSkill}
                onChange={(e) => setNewQSkill(e.target.value)}
                placeholder="المهارة"
                className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <select
                value={newQStatus}
                onChange={(e) => setNewQStatus(e.target.value as ContentStatus)}
                className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                <option value="approved">معتمد (approved)</option>
                <option value="pending">قيد المراجعة (pending)</option>
              </select>
            </div>

            <textarea
              required
              rows={3}
              value={newQText}
              onChange={(e) => setNewQText(e.target.value)}
              placeholder="نص السؤال (يدعم LaTeX مثل $x^2 + 1$)"
              className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
            />

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {newQOpts.map((opt, idx) => (
                <label key={idx} className="flex items-center gap-1.5 text-xs">
                  <input
                    type="radio"
                    name="correctOpt"
                    checked={newQCorrect === idx}
                    onChange={() => setNewQCorrect(idx)}
                    className="accent-[var(--ok)]"
                  />
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) =>
                      setNewQOpts((prev) => {
                        const copy = [...prev] as [string, string, string, string];
                        copy[idx] = e.target.value;
                        return copy;
                      })
                    }
                    placeholder={`الاختيار ${idx + 1}`}
                    className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs"
                  />
                </label>
              ))}
            </div>

            <textarea
              rows={2}
              value={newQSol}
              onChange={(e) => setNewQSol(e.target.value)}
              placeholder="الشرح / خطوات الحل"
              className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingQuestion(null);
                  setAddingQuestion(false);
                }}
                className="rounded-lg border border-[var(--border-hair)] px-4 py-2 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--on-brand)]"
              >
                حفظ التعديل محليًا
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit/Add Essay Modal */}
      {(editingEssay || addingEssay) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={submitEssayModal}
            className="surface-card animate-sheet max-h-[90dvh] w-full max-w-xl space-y-3 overflow-y-auto p-5"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-[var(--text-ink)]">
                {editingEssay ? `تعديل المقالي (${editingEssay.id})` : 'إضافة سؤال مقالي جديد'}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setEditingEssay(null);
                  setAddingEssay(false);
                }}
                className="rounded-lg p-1 hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {addingEssay && (
              <select
                value={newEUnit}
                onChange={(e) => setNewEUnit(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={newESkill}
                onChange={(e) => setNewESkill(e.target.value)}
                placeholder="المهارة"
                className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              />
              <select
                value={newEStatus}
                onChange={(e) => setNewEStatus(e.target.value as ContentStatus)}
                className="rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
              >
                <option value="approved">معتمد (approved)</option>
                <option value="pending">قيد المراجعة (pending)</option>
              </select>
            </div>

            <textarea
              required
              rows={3}
              value={newEPrompt}
              onChange={(e) => setNewEPrompt(e.target.value)}
              placeholder="نص السؤال المقالي"
              className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
            />

            <textarea
              rows={4}
              value={newEAnswer}
              onChange={(e) => setNewEAnswer(e.target.value)}
              placeholder="الإجابة المقترحة (يدعم LaTeX)"
              className="w-full rounded-lg border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-3 py-2 text-sm"
            />

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingEssay(null);
                  setAddingEssay(false);
                }}
                className="rounded-lg border border-[var(--border-hair)] px-4 py-2 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[var(--brand)] px-4 py-2 text-xs font-semibold text-[var(--on-brand)]"
              >
                حفظ التعديل محليًا
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
