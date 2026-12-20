import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Check,
  Download,
  Edit3,
  FileText,
  Plus,
  Presentation,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { GRADES, UNITS } from '../data/mockPlatform';
import {
  DemoStudentRow,
  EssayItem,
  PlatformSettings,
  PrototypeState,
  Question,
  QuestionType,
} from '../types';
import { ConfirmModal } from './Drawers';
import { MathExpr } from './MathText';

type TeacherSection = 'reports' | 'content' | 'students' | 'settings';

interface TeacherDashboardViewProps {
  state: PrototypeState;
  allQuestions: Question[];
  onApproveQuestion: (qId: string) => void;
  onUnapproveQuestion: (qId: string) => void;
  onEditQuestion: (qId: string, patch: Partial<Question>) => void;
  onDeleteQuestion: (qId: string) => void;
  onAddQuestion: (q: Question, asPending?: boolean) => void;
  onAddEssay: (item: Omit<EssayItem, 'id'>) => void;
  onDeleteEssay: (id: string) => void;
  onAddStudent: (name: string, code: string, gradeId: string) => void;
  onDeleteStudent: (id: string) => void;
  onHandleDeviceRequest: (reqId: string, approved: boolean) => void;
  onSimulateDeviceRequest: () => void;
  onUpdateSettings: (patch: Partial<PlatformSettings>) => void;
  onAddAttachment: (unitId: string, title: string, fileType: 'PDF' | 'صورة') => void;
  onDeleteAttachment: (attId: string) => void;
  onResetDemo: () => void;
  onToast: (msg: string) => void;
}

const SECTIONS: {
  id: TeacherSection;
  label: string;
  short: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'reports', label: 'الرئيسية والتقارير', short: 'التقارير', icon: BarChart3 },
  { id: 'content', label: 'المحتوى والأسئلة', short: 'المحتوى', icon: BookOpen },
  { id: 'students', label: 'الطلاب والأجهزة', short: 'الطلاب', icon: Users },
  { id: 'settings', label: 'الإعدادات والرحلة', short: 'الإعدادات', icon: Settings },
];

const getStatusColor = (status: DemoStudentRow['status']) => {
  if (status === 'متقدم') return 'var(--ok)';
  if (status === 'مستقر') return 'var(--brand)';
  return 'var(--bad)';
};

const formatCsvCell = (value: string | number) => {
  const s = String(value ?? '').replace(/"/g, '""');
  return `"${s}"`;
};

export const TeacherDashboardView: React.FC<TeacherDashboardViewProps> = ({
  state,
  allQuestions,
  onApproveQuestion,
  onUnapproveQuestion,
  onEditQuestion,
  onDeleteQuestion,
  onAddQuestion,
  onAddEssay,
  onDeleteEssay,
  onAddStudent,
  onDeleteStudent,
  onHandleDeviceRequest,
  onSimulateDeviceRequest,
  onUpdateSettings,
  onAddAttachment,
  onDeleteAttachment,
  onResetDemo,
  onToast,
}) => {
  const [section, setSection] = useState<TeacherSection>('reports');
  const [contentSub, setContentSub] = useState<'review' | 'add' | 'essay' | 'files'>('review');

  // Reports filter
  const [reportGrade, setReportGrade] = useState<string>('all');

  // Content review filters + inline edit state
  const [qFilter, setQFilter] = useState<'all' | 'pending' | 'approved'>('all');
  const [qUnitFilter, setQUnitFilter] = useState<string>('all');
  const [qSearch, setQSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    text: string;
    math: string;
    solution: string;
    difficulty: Question['difficulty'];
    answerText: string;
  }>({ text: '', math: '', solution: '', difficulty: 'متوسط', answerText: '' });

  // Add question form state
  const [newType, setNewType] = useState<QuestionType>('mcq');
  const [newUnit, setNewUnit] = useState(UNITS[0].id);
  const [newSkill, setNewSkill] = useState(UNITS[0].skills[0] || '');
  const [newDifficulty, setNewDifficulty] = useState<Question['difficulty']>('متوسط');
  const [newText, setNewText] = useState('');
  const [newMath, setNewMath] = useState('');
  const [newOptA, setNewOptA] = useState('');
  const [newOptB, setNewOptB] = useState('');
  const [newOptC, setNewOptC] = useState('');
  const [newOptD, setNewOptD] = useState('');
  const [newCorrect, setNewCorrect] = useState(0);
  const [newAnswerText, setNewAnswerText] = useState('');
  const [newSolution, setNewSolution] = useState('');
  const [addAsPending, setAddAsPending] = useState(false);

  // Essay form state
  const [essayUnit, setEssayUnit] = useState(UNITS[0].id);
  const [essayPrompt, setEssayPrompt] = useState('');
  const [essayMath, setEssayMath] = useState('');
  const [essayAnswer, setEssayAnswer] = useState('');

  // Attachments form state
  const [attTitle, setAttTitle] = useState('');
  const [attUnit, setAttUnit] = useState(UNITS[0].id);
  const [attType, setAttType] = useState<'PDF' | 'صورة'>('PDF');

  // Students filters + add form
  const [studentQuery, setStudentQuery] = useState('');
  const [studentGradeFilter, setStudentGradeFilter] = useState('all');
  const [newStName, setNewStName] = useState('');
  const [newStCode, setNewStCode] = useState('');
  const [newStGrade, setNewStGrade] = useState(GRADES[0].id);

  // Confirm dialogs (no native confirm/alert)
  const [pendingDelete, setPendingDelete] = useState<{
    kind: 'question' | 'essay' | 'student' | 'reset';
    id?: string;
    label: string;
  } | null>(null);

  const weakThreshold = state.settings.weakThreshold ?? 70;
  const pendingQuestions = useMemo(
    () => allQuestions.filter((q) => state.pendingQuestionIds.includes(q.id)),
    [allQuestions, state.pendingQuestionIds]
  );
  const approvedCount = allQuestions.length - pendingQuestions.length;

  // Filtered students for Reports KPIs
  const reportStudents = useMemo(
    () =>
      reportGrade === 'all'
        ? state.students
        : state.students.filter((s) => s.gradeId === reportGrade),
    [state.students, reportGrade]
  );

  const avgReportPct = reportStudents.length
    ? Math.round(reportStudents.reduce((s, st) => s + st.avgPct, 0) / reportStudents.length)
    : 0;

  const needFollowUpCount = reportStudents.filter((s) => s.avgPct < weakThreshold).length;

  // Dynamic weak topics derived from live skillHistory (plus grade filter when chosen)
  const dynamicTopics = useMemo(() => {
    const allowedSkills =
      reportGrade === 'all'
        ? null
        : new Set(
            UNITS.filter((u) => u.gradeId === reportGrade).flatMap((u) => u.skills)
          );
    const entries = Object.entries(state.skillHistory)
      .filter(([skill]) => !allowedSkills || allowedSkills.has(skill))
      .map(([name, arr]) => ({
        name,
        pct: arr.length ? Math.round((arr.filter(Boolean).length / arr.length) * 100) : 0,
        count: arr.length,
      }))
      .sort((a, b) => a.pct - b.pct);
    return entries;
  }, [state.skillHistory, reportGrade]);

  // Content review filtered list
  const filteredQuestions = useMemo(() => {
    const qLower = qSearch.trim().toLowerCase();
    return allQuestions.filter((q) => {
      const isPending = state.pendingQuestionIds.includes(q.id);
      if (qFilter === 'pending' && !isPending) return false;
      if (qFilter === 'approved' && isPending) return false;
      if (qUnitFilter !== 'all' && q.unitId !== qUnitFilter) return false;
      if (
        qLower &&
        !q.text.toLowerCase().includes(qLower) &&
        !q.skill.toLowerCase().includes(qLower)
      ) {
        return false;
      }
      return true;
    });
  }, [allQuestions, state.pendingQuestionIds, qFilter, qUnitFilter, qSearch]);

  // Student directory filtered list
  const filteredStudents = useMemo(() => {
    const q = studentQuery.trim().toLowerCase();
    return state.students.filter((s) => {
      if (studentGradeFilter !== 'all' && s.gradeId !== studentGradeFilter) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q);
    });
  }, [state.students, studentGradeFilter, studentQuery]);

  const handleExportCsv = () => {
    const header = ['الكود', 'الاسم', 'الصف', 'المحاولات', 'المتوسط %', 'آخر نشاط', 'الحالة'];
    const rows = reportStudents.map((st) => {
      const gName = GRADES.find((g) => g.id === st.gradeId)?.shortName || st.gradeId;
      return [st.code, st.name, gName, st.attemptsCount, st.avgPct, st.lastActive, st.status];
    });
    const csv = [header, ...rows].map((r) => r.map(formatCsvCell).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `malanhaya-report-${reportGrade}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onToast(`تم تصدير تقرير ${reportStudents.length} طالب بصيغة CSV.`);
  };

  const handleCreateQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newText.trim()) {
      onToast('أدخل نص السؤال أولاً.');
      return;
    }
    const unit = UNITS.find((u) => u.id === newUnit) || UNITS[0];
    const skillName = newSkill.trim() || unit.skills[0] || 'مهارة عامة';
    const solution =
      newSolution.trim() || 'تمت إضافة هذا السؤال محلياً داخل النسخة التجريبية.';

    if (newType === 'mcq') {
      const rawOpts = [newOptA.trim(), newOptB.trim(), newOptC.trim(), newOptD.trim()].filter(
        Boolean
      );
      if (rawOpts.length < 2) {
        onToast('أدخل خيارين على الأقل لسؤال الاختيار من متعدد.');
        return;
      }
      const created: Question = {
        id: `custom-${Date.now()}`,
        unitId: unit.id,
        gradeId: unit.gradeId,
        skill: skillName,
        type: 'mcq',
        text: newText.trim(),
        math: newMath.trim() || undefined,
        options: rawOpts,
        correctIndex: Math.min(newCorrect, rawOpts.length - 1),
        solution,
        difficulty: newDifficulty,
        status: addAsPending ? 'pending' : 'approved',
      };
      onAddQuestion(created, addAsPending);
    } else {
      if (!newAnswerText.trim()) {
        onToast('أدخل الإجابة النموذجية لسؤال أكمل.');
        return;
      }
      const created: Question = {
        id: `custom-${Date.now()}`,
        unitId: unit.id,
        gradeId: unit.gradeId,
        skill: skillName,
        type: 'fill',
        text: newText.trim(),
        math: newMath.trim() || undefined,
        answerText: newAnswerText.trim(),
        acceptedAnswers: [newAnswerText.trim()],
        solution,
        difficulty: newDifficulty,
        status: addAsPending ? 'pending' : 'approved',
      };
      onAddQuestion(created, addAsPending);
    }

    setNewText('');
    setNewMath('');
    setNewOptA('');
    setNewOptB('');
    setNewOptC('');
    setNewOptD('');
    setNewAnswerText('');
    setNewSolution('');
    setNewCorrect(0);
    setContentSub('review');
  };

  const handleStartEdit = (q: Question) => {
    setEditingId(q.id);
    setEditDraft({
      text: q.text,
      math: q.math || '',
      solution: q.solution,
      difficulty: q.difficulty,
      answerText: q.answerText || '',
    });
  };

  const handleSaveEdit = (q: Question) => {
    if (!editDraft.text.trim()) {
      onToast('نص السؤال لا يمكن أن يكون فارغاً.');
      return;
    }
    const patch: Partial<Question> = {
      text: editDraft.text.trim(),
      math: editDraft.math.trim() || undefined,
      solution: editDraft.solution.trim() || q.solution,
      difficulty: editDraft.difficulty,
    };
    if (q.type === 'fill' && editDraft.answerText.trim()) {
      patch.answerText = editDraft.answerText.trim();
      patch.acceptedAnswers = [editDraft.answerText.trim()];
    }
    onEditQuestion(q.id, patch);
    setEditingId(null);
  };

  const handleCreateEssay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!essayPrompt.trim() || !essayAnswer.trim()) {
      onToast('أدخل نص المسألة والحل المقترح.');
      return;
    }
    const unit = UNITS.find((u) => u.id === essayUnit) || UNITS[0];
    const grade = GRADES.find((g) => g.id === unit.gradeId);
    onAddEssay({
      unitId: unit.id,
      unitTitle: unit.title,
      gradeName: grade?.shortName || '',
      prompt: essayPrompt.trim(),
      math: essayMath.trim() || undefined,
      suggestedAnswer: essayAnswer.trim(),
    });
    setEssayPrompt('');
    setEssayMath('');
    setEssayAnswer('');
  };

  const handleCreateStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStName.trim()) {
      onToast('اكتب اسم الطالب التجريبي.');
      return;
    }
    const code =
      newStCode.trim().toUpperCase() || `DEMO-${Math.floor(500 + Math.random() * 499)}`;
    if (state.students.some((s) => s.code.toUpperCase() === code)) {
      onToast('هذا الكود مستخدم بالفعل لطالب تجريبي آخر.');
      return;
    }
    onAddStudent(newStName.trim(), code, newStGrade);
    setNewStName('');
    setNewStCode('');
  };

  const inputStyle: React.CSSProperties = {
    backgroundColor: 'var(--bg-canvas)',
    border: '1px solid var(--border-hair)',
    color: 'var(--text-ink)',
  };

  return (
    <div className="space-y-5 animate-view">
      {/* Calm header note */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
            معاينة تجربة المعلم · 4 أقسام منظمة بدلاً من 10 تبويبات مزدحمة
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold mt-0.5">لوحة المعلم</h1>
        </div>
        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          بيانات عرض محلية مترابطة (معزولة عن Supabase)
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[235px_1fr] gap-5 items-start">
        {/* Desktop Sidebar / Mobile Segmented Navigation */}
        <aside className="lg:sticky lg:top-20">
          <nav
            className="grid grid-cols-4 lg:grid-cols-1 gap-1 p-1.5 lg:p-2 rounded-2xl"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-hair)',
            }}
            aria-label="أقسام لوحة المعلم"
          >
            {SECTIONS.map((s) => {
              const Icon = s.icon;
              const active = section === s.id;
              const badgeCount =
                s.id === 'content'
                  ? pendingQuestions.length
                  : s.id === 'students'
                  ? state.deviceRequests.length
                  : 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(s.id)}
                  className="min-h-[48px] lg:min-h-[46px] px-2 lg:px-3.5 rounded-xl flex flex-col lg:flex-row items-center lg:justify-between gap-1 lg:gap-2 cursor-pointer transition-colors relative"
                  style={{
                    backgroundColor: active ? 'var(--brand)' : 'transparent',
                    color: active ? 'var(--on-brand)' : 'var(--text-muted)',
                  }}
                >
                  <div className="flex flex-col lg:flex-row items-center gap-1 lg:gap-2.5">
                    <Icon className="w-4.5 h-4.5 shrink-0" />
                    <span className="hidden lg:inline text-sm font-semibold whitespace-nowrap">
                      {s.label}
                    </span>
                    <span className="lg:hidden text-[11px] font-semibold whitespace-nowrap">
                      {s.short}
                    </span>
                  </div>
                  {badgeCount > 0 && (
                    <span
                      className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold tabular-nums absolute top-1.5 left-1.5 lg:static lg:min-w-[20px] lg:h-5 lg:text-[11px]"
                      style={{
                        backgroundColor: active ? 'rgba(255,255,255,0.22)' : 'var(--accent-gold-soft)',
                        color: active ? '#fff' : 'var(--accent-gold)',
                      }}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Workspace Content */}
        <div className="space-y-5 min-w-0">
          {/* ============== 1. REPORTS ============== */}
          {section === 'reports' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => setReportGrade('all')}
                    className="min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    style={
                      reportGrade === 'all'
                        ? { backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }
                        : {
                            backgroundColor: 'var(--bg-surface)',
                            color: 'var(--text-muted)',
                            border: '1px solid var(--border-hair)',
                          }
                    }
                  >
                    كل الصفوف
                  </button>
                  {GRADES.map((g) => {
                    const active = reportGrade === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setReportGrade(g.id)}
                        className="min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        style={
                          active
                            ? { backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }
                            : {
                                backgroundColor: 'var(--bg-surface)',
                                color: 'var(--text-muted)',
                                border: '1px solid var(--border-hair)',
                              }
                        }
                      >
                        {g.shortName}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--brand)',
                    border: '1px solid var(--border-hair)',
                  }}
                >
                  <Download className="w-3.5 h-3.5" />
                  تصدير CSV
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="surface-card p-4">
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>طلاب العرض</div>
                  <div className="text-2xl font-bold tabular-nums mt-1">{reportStudents.length}</div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {needFollowUpCount} يحتاجون متابعة
                  </div>
                </div>
                <div className="surface-card p-4">
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>متوسط الأداء</div>
                  <div className="text-2xl font-bold tabular-nums mt-1" style={{ color: 'var(--brand)' }}>
                    {avgReportPct}٪
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    حد المراجعة {weakThreshold}٪
                  </div>
                </div>
                <div className="surface-card p-4">
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>بنك الأسئلة</div>
                  <div className="text-2xl font-bold tabular-nums mt-1" style={{ color: 'var(--accent-gold)' }}>
                    {approvedCount}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {pendingQuestions.length} بانتظار الاعتماد
                  </div>
                </div>
                <div className="surface-card p-4">
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>طلبات الأجهزة</div>
                  <div className="text-2xl font-bold tabular-nums mt-1">
                    {state.deviceRequests.length}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {state.essayItems.length} مسألة مقالية
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {/* Live weak skills chart */}
                <section className="surface-card p-5 space-y-4">
                  <div>
                    <h2 className="text-lg font-bold">دقة المهارات (مرتبطة بالحل الحي)</h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      تتحدث النسب تلقائياً كلما أنهى الطالب اختباراً في النسخة التجريبية.
                    </p>
                  </div>
                  {dynamicTopics.length === 0 ? (
                    <p className="text-sm py-3" style={{ color: 'var(--text-muted)' }}>
                      لا توجد محاولات مسجلة لهذا الصف بعد.
                    </p>
                  ) : (
                    <div className="space-y-3.5">
                      {dynamicTopics.map((t) => {
                        const color =
                          t.pct < weakThreshold - 15
                            ? 'var(--bad)'
                            : t.pct < weakThreshold
                            ? 'var(--warn)'
                            : 'var(--ok)';
                        return (
                          <div key={t.name} className="space-y-1.5">
                            <div className="flex items-center justify-between text-sm">
                              <span className="font-medium">
                                {t.name}{' '}
                                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                  ({t.count})
                                </span>
                              </span>
                              <span className="font-bold tabular-nums text-xs" style={{ color }}>
                                {t.pct}٪
                              </span>
                            </div>
                            <div
                              className="h-2 rounded-full overflow-hidden"
                              style={{ backgroundColor: 'var(--bg-subtle)' }}
                            >
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{ width: `${t.pct}%`, backgroundColor: color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Recent live attempts log */}
                <section className="surface-card p-5 space-y-3">
                  <div>
                    <h2 className="text-lg font-bold">آخر المحاولات المسجلة</h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      سجل حي لأحدث {Math.min(6, state.attempts.length)} محاولة من واجهة الطالب التجريبية.
                    </p>
                  </div>
                  {state.attempts.length === 0 ? (
                    <p className="text-sm py-3" style={{ color: 'var(--text-muted)' }}>
                      لا توجد محاولات حتى الآن.
                    </p>
                  ) : (
                    <div className="divide-y" style={{ borderColor: 'var(--border-hair)' }}>
                      {state.attempts.slice(0, 6).map((att) => (
                        <div
                          key={att.id}
                          className="py-3 flex items-center justify-between gap-3"
                          style={{ borderColor: 'var(--border-hair)' }}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{att.title}</div>
                            <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                              {att.studentCode || state.studentCode} ·{' '}
                              {att.mode === 'exam' ? 'اختبار' : 'تدريب'} ·{' '}
                              {new Date(att.date).toLocaleDateString('ar-EG')}
                            </div>
                          </div>
                          <div className="text-left shrink-0 tabular-nums">
                            <div
                              className="text-sm font-bold"
                              style={{
                                color:
                                  att.pct >= state.settings.passScore
                                    ? 'var(--ok)'
                                    : 'var(--bad)',
                              }}
                            >
                              {att.pct}٪
                            </div>
                            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {att.score}/{att.total}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </>
          )}

          {/* ============== 2. CONTENT & QUESTIONS ============== */}
          {section === 'content' && (
            <div className="space-y-4">
              <div
                className="flex items-center gap-1 p-1 rounded-xl overflow-x-auto no-scrollbar"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                {(
                  [
                    ['review', `مراجعة البنك (${allQuestions.length})`],
                    ['add', 'إضافة سؤال'],
                    ['essay', `مقالي (${state.essayItems.length})`],
                    ['files', `مرفقات (${state.attachments.length})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setContentSub(id)}
                    className="flex-1 min-h-[40px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer"
                    style={
                      contentSub === id
                        ? { backgroundColor: 'var(--bg-surface)', color: 'var(--brand)' }
                        : { color: 'var(--text-muted)' }
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>

              {contentSub === 'review' && (
                <section className="surface-card p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-bold">إدارة واعتماد الأسئلة</h2>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        الأسئلة «المعتمدة» فقط تظهر للطالب في الاختبارات؛ إلغاء الاعتماد أو الحذف يطبق فوراً.
                      </p>
                    </div>
                  </div>

                  {/* Filters */}
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-2">
                    <div className="relative">
                      <Search
                        className="w-4 h-4 absolute top-1/2 -translate-y-1/2 right-3 pointer-events-none"
                        style={{ color: 'var(--text-muted)' }}
                      />
                      <input
                        type="search"
                        value={qSearch}
                        onChange={(e) => setQSearch(e.target.value)}
                        placeholder="ابحث بنص السؤال أو المهارة..."
                        className="w-full min-h-[40px] rounded-xl pr-9 pl-3 text-xs"
                        style={inputStyle}
                      />
                    </div>
                    <select
                      value={qUnitFilter}
                      onChange={(e) => setQUnitFilter(e.target.value)}
                      className="min-h-[40px] rounded-xl px-2.5 text-xs"
                      style={inputStyle}
                    >
                      <option value="all">كل الوحدات</option>
                      {UNITS.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.title}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center gap-1 p-1 rounded-xl" style={{ backgroundColor: 'var(--bg-subtle)' }}>
                      {(
                        [
                          ['all', 'الكل'],
                          ['pending', `معلق (${pendingQuestions.length})`],
                          ['approved', 'معتمد'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setQFilter(id)}
                          className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          style={
                            qFilter === id
                              ? { backgroundColor: 'var(--bg-surface)', color: 'var(--brand)' }
                              : { color: 'var(--text-muted)' }
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredQuestions.length === 0 ? (
                    <p className="text-sm py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                      لا توجد أسئلة مطابقة للتصفية الحالية.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {filteredQuestions.map((q) => {
                        const isPending = state.pendingQuestionIds.includes(q.id);
                        const isEditing = editingId === q.id;
                        const unitTitle = UNITS.find((u) => u.id === q.unitId)?.title || q.unitId;
                        return (
                          <div
                            key={q.id}
                            className="rounded-xl p-4 space-y-3"
                            style={{
                              backgroundColor: 'var(--bg-canvas)',
                              border: '1px solid var(--border-hair)',
                            }}
                          >
                            {isEditing ? (
                              <div className="space-y-2.5">
                                <label className="block space-y-1 text-xs font-semibold">
                                  <span>نص السؤال</span>
                                  <textarea
                                    rows={2}
                                    value={editDraft.text}
                                    onChange={(e) =>
                                      setEditDraft((d) => ({ ...d, text: e.target.value }))
                                    }
                                    className="w-full rounded-xl p-2.5 text-sm font-normal"
                                    style={inputStyle}
                                  />
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  <label className="block space-y-1 text-xs font-semibold">
                                    <span>المعادلة الرياضية (اختياري)</span>
                                    <input
                                      type="text"
                                      value={editDraft.math}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, math: e.target.value }))
                                      }
                                      placeholder="مثال: frac{3⁴}{3²} + sqrt{9}"
                                      className="w-full min-h-[38px] rounded-xl px-2.5 text-xs font-normal"
                                      style={inputStyle}
                                    />
                                  </label>
                                  <label className="block space-y-1 text-xs font-semibold">
                                    <span>مستوى الصعوبة</span>
                                    <select
                                      value={editDraft.difficulty}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({
                                          ...d,
                                          difficulty: e.target.value as Question['difficulty'],
                                        }))
                                      }
                                      className="w-full min-h-[38px] rounded-xl px-2.5 text-xs font-normal"
                                      style={inputStyle}
                                    >
                                      <option value="أساسي">أساسي</option>
                                      <option value="متوسط">متوسط</option>
                                      <option value="متقدم">متقدم</option>
                                    </select>
                                  </label>
                                </div>
                                {q.type === 'fill' && (
                                  <label className="block space-y-1 text-xs font-semibold">
                                    <span>الإجابة النموذجية</span>
                                    <input
                                      type="text"
                                      value={editDraft.answerText}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({ ...d, answerText: e.target.value }))
                                      }
                                      className="w-full min-h-[38px] rounded-xl px-2.5 text-xs font-normal"
                                      style={inputStyle}
                                    />
                                  </label>
                                )}
                                <label className="block space-y-1 text-xs font-semibold">
                                  <span>تفسير الحل</span>
                                  <textarea
                                    rows={2}
                                    value={editDraft.solution}
                                    onChange={(e) =>
                                      setEditDraft((d) => ({ ...d, solution: e.target.value }))
                                    }
                                    className="w-full rounded-xl p-2.5 text-xs font-normal"
                                    style={inputStyle}
                                  />
                                </label>
                                <div className="flex items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleSaveEdit(q)}
                                    className="min-h-[36px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                                  >
                                    <Check className="w-3.5 h-3.5" /> حفظ التعديل
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="min-h-[36px] px-3 rounded-lg text-xs font-semibold cursor-pointer"
                                    style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-ink)' }}
                                  >
                                    إلغاء
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                                  <span>
                                    {unitTitle} · {q.skill} · {q.type === 'fill' ? 'أكمل' : 'اختيار من متعدد'} · {q.difficulty}
                                  </span>
                                  <span
                                    className="font-semibold"
                                    style={{ color: isPending ? 'var(--warn)' : 'var(--ok)' }}
                                  >
                                    {isPending ? 'بانتظار الاعتماد' : 'معتمد ويظهر للطالب'}
                                  </span>
                                </div>

                                <p className="text-sm font-semibold leading-relaxed">{q.text}</p>
                                {q.math && (
                                  <div
                                    className="rounded-lg px-3 py-2 inline-block"
                                    style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-hair)' }}
                                  >
                                    <MathExpr expr={q.math} className="text-sm font-semibold" />
                                  </div>
                                )}
                                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                                  الحل: {q.solution}
                                </p>

                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  {isPending ? (
                                    <button
                                      type="button"
                                      onClick={() => onApproveQuestion(q.id)}
                                      className="min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                      style={{ backgroundColor: 'var(--ok)', color: '#fff' }}
                                    >
                                      <Check className="w-3.5 h-3.5" /> اعتماد
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => onUnapproveQuestion(q.id)}
                                      className="min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                      style={{ backgroundColor: 'var(--warn-soft)', color: 'var(--warn)' }}
                                    >
                                      إلغاء الاعتماد
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => handleStartEdit(q)}
                                    className="min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    style={{
                                      backgroundColor: 'var(--bg-surface)',
                                      color: 'var(--text-ink)',
                                      border: '1px solid var(--border-hair)',
                                    }}
                                  >
                                    <Edit3 className="w-3.5 h-3.5" /> تعديل
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPendingDelete({
                                        kind: 'question',
                                        id: q.id,
                                        label: q.text.slice(0, 48),
                                      })
                                    }
                                    className="min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                                    style={{ backgroundColor: 'var(--bad-soft)', color: 'var(--bad)' }}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /> حذف
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {contentSub === 'add' && (
                <form onSubmit={handleCreateQuestion} className="surface-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-bold">إضافة سؤال تجريبي جديد</h2>
                    <div
                      className="inline-flex p-1 rounded-xl gap-1"
                      style={{ backgroundColor: 'var(--bg-subtle)' }}
                    >
                      {(
                        [
                          ['mcq', 'اختيار من متعدد'],
                          ['fill', 'أكمل الإجابة'],
                        ] as const
                      ).map(([t, label]) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setNewType(t)}
                          className="min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer"
                          style={
                            newType === t
                              ? { backgroundColor: 'var(--bg-surface)', color: 'var(--brand)' }
                              : { color: 'var(--text-muted)' }
                          }
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                      <span>الوحدة</span>
                      <select
                        value={newUnit}
                        onChange={(e) => {
                          const id = e.target.value;
                          setNewUnit(id);
                          const u = UNITS.find((x) => x.id === id);
                          if (u?.skills[0]) setNewSkill(u.skills[0]);
                        }}
                        className="w-full min-h-[42px] rounded-xl px-3 text-sm font-normal"
                        style={inputStyle}
                      >
                        {UNITS.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.title}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-xs font-semibold">
                      <span>الصعوبة</span>
                      <select
                        value={newDifficulty}
                        onChange={(e) =>
                          setNewDifficulty(e.target.value as Question['difficulty'])
                        }
                        className="w-full min-h-[42px] rounded-xl px-3 text-sm font-normal"
                        style={inputStyle}
                      >
                        <option value="أساسي">أساسي</option>
                        <option value="متوسط">متوسط</option>
                        <option value="متقدم">متقدم</option>
                      </select>
                    </label>

                    <label className="space-y-1 text-xs font-semibold sm:col-span-3">
                      <span>المهارة المستهدفة</span>
                      <input
                        type="text"
                        value={newSkill}
                        onChange={(e) => setNewSkill(e.target.value)}
                        placeholder="مثال: قواعد الأسس"
                        className="w-full min-h-[42px] rounded-xl px-3 text-sm font-normal"
                        style={inputStyle}
                      />
                    </label>

                    <label className="space-y-1 text-xs font-semibold sm:col-span-3">
                      <span>نص السؤال</span>
                      <textarea
                        rows={2}
                        value={newText}
                        onChange={(e) => setNewText(e.target.value)}
                        placeholder="مثال: احسب قيمة المقدار التالي في أبسط صورة"
                        className="w-full rounded-xl p-3 text-sm font-normal"
                        style={inputStyle}
                      />
                    </label>

                    <div className="sm:col-span-3 space-y-2">
                      <label className="space-y-1 text-xs font-semibold block">
                        <span>المعادلة الرياضية (اختياري — تدعم الكسور frac&#123;أ&#125;&#123;ب&#125; والجذور sqrt&#123;س&#125;)</span>
                        <input
                          type="text"
                          value={newMath}
                          onChange={(e) => setNewMath(e.target.value)}
                          placeholder="frac{3⁴ × 3²}{3³} + sqrt{16}"
                          className="w-full min-h-[42px] rounded-xl px-3 text-sm font-normal"
                          style={inputStyle}
                        />
                      </label>
                      {newMath.trim() && (
                        <div
                          className="rounded-xl p-3 text-center"
                          style={{ backgroundColor: 'var(--bg-canvas)', border: '1px dashed var(--border-hair)' }}
                        >
                          <div className="text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
                            معاينة فورية للمعادلة:
                          </div>
                          <MathExpr expr={newMath} className="text-base font-bold" />
                        </div>
                      )}
                    </div>

                    {newType === 'mcq' ? (
                      <>
                        <label className="space-y-1 text-xs font-semibold">
                          <span>خيار أ</span>
                          <input
                            type="text"
                            value={newOptA}
                            onChange={(e) => setNewOptA(e.target.value)}
                            placeholder="25"
                            className="w-full min-h-[42px] rounded-xl px-3 text-sm font-normal"
                            style={inputStyle}
                          />
                        </label>
                        <label className="space-y-1 text-xs font-semibold">
                          <span>خيار ب</span>
                          <input
                            type="text"
                            value={newOptB}
                            onChange={(e) => setNewOptB(e.target.value)}
                            placeholder="14"
                            className="w-full min-h-[42px] rounded-xl px-3 text-sm font-normal"
                            style={inputStyle}
                          />
                        </label>
                        <label className="space-y-1 text-xs font-semibold">
                          <span>خيار ج (اختياري)</span>
                          <input
                            type="text"
                            value={newOptC}
                            onChange={(e) => setNewOptC(e.target.value)}
                            placeholder="7"
                            className="w-full min-h-[42px] rounded-xl px-3 text-sm font-normal"
                            style={inputStyle}
                          />
                        </label>
                        <label className="space-y-1 text-xs font-semibold">
                          <span>خيار د (اختياري)</span>
                          <input
                            type="text"
                            value={newOptD}
                            onChange={(e) => setNewOptD(e.target.value)}
                            placeholder="0"
                            className="w-full min-h-[42px] rounded-xl px-3 text-sm font-normal"
                            style={inputStyle}
                          />
                        </label>
                        <label className="space-y-1 text-xs font-semibold sm:col-span-2">
                          <span>الإجابة الصحيحة</span>
                          <select
                            value={newCorrect}
                            onChange={(e) => setNewCorrect(Number(e.target.value))}
                            className="w-full min-h-[42px] rounded-xl px-3 text-sm font-normal"
                            style={inputStyle}
                          >
                            <option value={0}>خيار أ</option>
                            <option value={1}>خيار ب</option>
                            <option value={2}>خيار ج</option>
                            <option value={3}>خيار د</option>
                          </select>
                        </label>
                      </>
                    ) : (
                      <label className="space-y-1 text-xs font-semibold sm:col-span-3">
                        <span>الإجابة الصحيحة المقبولة</span>
                        <input
                          type="text"
                          value={newAnswerText}
                          onChange={(e) => setNewAnswerText(e.target.value)}
                          placeholder="مثال: 31"
                          className="w-full min-h-[42px] rounded-xl px-3 text-sm font-normal"
                          style={inputStyle}
                        />
                      </label>
                    )}

                    <label className="space-y-1 text-xs font-semibold sm:col-span-3">
                      <span>خطوات الحل والتفسير</span>
                      <textarea
                        rows={2}
                        value={newSolution}
                        onChange={(e) => setNewSolution(e.target.value)}
                        placeholder="اشرح فكرة الحل للطالب بعد الإجابة..."
                        className="w-full rounded-xl p-3 text-sm font-normal"
                        style={inputStyle}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addAsPending}
                        onChange={(e) => setAddAsPending(e.target.checked)}
                        className="w-4 h-4 accent-[#0d4430]"
                      />
                      <span>إضافة للمراجعة أولاً (لا يظهر للطالب قبل الاعتماد)</span>
                    </label>

                    <button
                      type="submit"
                      className="min-h-[44px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                    >
                      <Plus className="w-4 h-4" /> حفظ السؤال
                    </button>
                  </div>
                </form>
              )}

              {contentSub === 'essay' && (
                <section className="surface-card p-5 space-y-5">
                  <div>
                    <h2 className="text-lg font-bold">بنك المسائل المقالية (غير المصححة آلياً)</h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      أي مسألة تضيفها هنا تظهر مباشرة للطالب داخل تبويب «تدريبات مقالية» في نفس الوحدة.
                    </p>
                  </div>

                  <form
                    onSubmit={handleCreateEssay}
                    className="rounded-xl p-4 space-y-3"
                    style={{ backgroundColor: 'var(--bg-canvas)', border: '1px solid var(--border-hair)' }}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1 text-xs font-semibold">
                        <span>الوحدة</span>
                        <select
                          value={essayUnit}
                          onChange={(e) => setEssayUnit(e.target.value)}
                          className="w-full min-h-[40px] rounded-xl px-2.5 text-xs font-normal"
                          style={{ ...inputStyle, backgroundColor: 'var(--bg-surface)' }}
                        >
                          {UNITS.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1 text-xs font-semibold">
                        <span>معادلة اختيارية</span>
                        <input
                          type="text"
                          value={essayMath}
                          onChange={(e) => setEssayMath(e.target.value)}
                          placeholder="frac{(−2)³ × 2⁵}{2⁶}"
                          className="w-full min-h-[40px] rounded-xl px-2.5 text-xs font-normal"
                          style={{ ...inputStyle, backgroundColor: 'var(--bg-surface)' }}
                        />
                      </label>
                    </div>
                    <label className="block space-y-1 text-xs font-semibold">
                      <span>نص المسألة المقالية</span>
                      <textarea
                        rows={2}
                        value={essayPrompt}
                        onChange={(e) => setEssayPrompt(e.target.value)}
                        placeholder="أثبت أن... أو أوجد مع خطوات الحل..."
                        className="w-full rounded-xl p-2.5 text-xs font-normal"
                        style={{ ...inputStyle, backgroundColor: 'var(--bg-surface)' }}
                      />
                    </label>
                    <label className="block space-y-1 text-xs font-semibold">
                      <span>الإجابة النموذجية / خطوات الحل</span>
                      <textarea
                        rows={2}
                        value={essayAnswer}
                        onChange={(e) => setEssayAnswer(e.target.value)}
                        placeholder="اكتب الحل المقترح الذي سيظهر للطالب عند الضغط على «اعرض الحل»..."
                        className="w-full rounded-xl p-2.5 text-xs font-normal"
                        style={{ ...inputStyle, backgroundColor: 'var(--bg-surface)' }}
                      />
                    </label>
                    <button
                      type="submit"
                      className="min-h-[40px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                    >
                      <Plus className="w-3.5 h-3.5" /> إضافة مسألة مقالية
                    </button>
                  </form>

                  <div className="divide-y" style={{ borderColor: 'var(--border-hair)' }}>
                    {state.essayItems.map((es) => (
                      <div
                        key={es.id}
                        className="py-3.5 flex items-start justify-between gap-3"
                        style={{ borderColor: 'var(--border-hair)' }}
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {es.gradeName} · {es.unitTitle}
                          </div>
                          <p className="text-sm font-semibold">{es.prompt}</p>
                          {es.math && <MathExpr expr={es.math} className="text-sm font-semibold" />}
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--ok)' }}>
                            الإجابة النموذجية: {es.suggestedAnswer}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              kind: 'essay',
                              id: es.id,
                              label: es.prompt.slice(0, 40),
                            })
                          }
                          aria-label="حذف المسألة المقالية"
                          className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                          style={{ backgroundColor: 'var(--bad-soft)', color: 'var(--bad)' }}
                        >
                          حذف
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {contentSub === 'files' && (
                <section className="surface-card p-5 space-y-4">
                  <div>
                    <h2 className="text-lg font-bold">مرفقات ومذكرات الدروس</h2>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      إضافة محلية تجريبية: تظهر المذكرة فوراً داخل صفحة الدرس للطالب (دون رفع ملفات حقيقية).
                    </p>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!attTitle.trim()) {
                        onToast('اكتب عنوان المذكرة أولاً.');
                        return;
                      }
                      onAddAttachment(attUnit, attTitle.trim(), attType);
                      setAttTitle('');
                    }}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_160px_90px_auto] gap-2"
                  >
                    <input
                      type="text"
                      value={attTitle}
                      onChange={(e) => setAttTitle(e.target.value)}
                      placeholder="عنوان المذكرة..."
                      className="min-h-[42px] rounded-xl px-3 text-xs sm:text-sm"
                      style={inputStyle}
                    />
                    <select
                      value={attUnit}
                      onChange={(e) => setAttUnit(e.target.value)}
                      className="min-h-[42px] rounded-xl px-2.5 text-xs"
                      style={inputStyle}
                    >
                      {UNITS.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.title}
                        </option>
                      ))}
                    </select>
                    <select
                      value={attType}
                      onChange={(e) => setAttType(e.target.value as 'PDF' | 'صورة')}
                      className="min-h-[42px] rounded-xl px-2.5 text-xs"
                      style={inputStyle}
                    >
                      <option value="PDF">PDF</option>
                      <option value="صورة">صورة</option>
                    </select>
                    <button
                      type="submit"
                      className="min-h-[42px] px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                      style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                    >
                      إضافة
                    </button>
                  </form>

                  <div className="divide-y" style={{ borderColor: 'var(--border-hair)' }}>
                    {state.attachments.map((att) => {
                      const uTitle = UNITS.find((u) => u.id === att.unitId)?.title || '';
                      return (
                        <div
                          key={att.id}
                          className="py-3 flex items-center justify-between gap-3"
                          style={{ borderColor: 'var(--border-hair)' }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">{att.title}</div>
                              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                                {uTitle} · {att.fileType} · {att.sizeLabel}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onDeleteAttachment(att.id)}
                            aria-label="حذف المذكرة"
                            className="min-h-[34px] px-2.5 rounded-lg text-xs font-medium cursor-pointer shrink-0"
                            style={{ backgroundColor: 'var(--bad-soft)', color: 'var(--bad)' }}
                          >
                            حذف
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ============== 3. STUDENTS & DEVICES ============== */}
          {section === 'students' && (
            <div className="space-y-5">
              {/* Pending Device Transfer Requests */}
              <section className="surface-card p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Smartphone className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                    <h2 className="text-lg font-bold">
                      طلبات نقل الأجهزة ({state.deviceRequests.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={onSimulateDeviceRequest}
                    className="min-h-[36px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--brand)',
                      border: '1px solid var(--border-hair)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" /> محاكاة طلب جديد
                  </button>
                </div>

                {state.deviceRequests.length === 0 ? (
                  <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                    لا توجد طلبات نقل معلقة حالياً. استخدم زر «محاكاة طلب جديد» لتجربة الاعتماد أو الرفض.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {state.deviceRequests.map((req) => (
                      <div
                        key={req.id}
                        className="rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          border: '1px solid var(--border-hair)',
                        }}
                      >
                        <div className="space-y-1">
                          <div className="text-sm font-bold">
                            {req.studentName}{' '}
                            <span className="math-expr text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                              ({req.studentCode})
                            </span>
                          </div>
                          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                            {req.gradeName} · {req.requestedAt}
                          </div>
                          <p className="text-xs">{req.note}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onHandleDeviceRequest(req.id, true)}
                            className="min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            style={{ backgroundColor: 'var(--ok)', color: '#fff' }}
                          >
                            <Check className="w-3.5 h-3.5" /> موافقة
                          </button>
                          <button
                            type="button"
                            onClick={() => onHandleDeviceRequest(req.id, false)}
                            className="min-h-[40px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            style={{ backgroundColor: 'var(--bad-soft)', color: 'var(--bad)' }}
                          >
                            <X className="w-3.5 h-3.5" /> رفض
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Add demo student */}
              <form onSubmit={handleCreateStudent} className="surface-card p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4.5 h-4.5" style={{ color: 'var(--brand)' }} />
                  <h2 className="text-base font-bold">إضافة طالب تجريبي (بيانات افتراضية فقط)</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px_150px_auto] gap-2">
                  <input
                    type="text"
                    value={newStName}
                    onChange={(e) => setNewStName(e.target.value)}
                    placeholder="اسم مستعار (مثال: طالب تجريبي 7)"
                    className="min-h-[40px] rounded-xl px-3 text-xs sm:text-sm"
                    style={inputStyle}
                  />
                  <input
                    type="text"
                    value={newStCode}
                    onChange={(e) => setNewStCode(e.target.value)}
                    placeholder="كود اختياري"
                    className="min-h-[40px] rounded-xl px-3 text-xs sm:text-sm"
                    style={inputStyle}
                  />
                  <select
                    value={newStGrade}
                    onChange={(e) => setNewStGrade(e.target.value)}
                    className="min-h-[40px] rounded-xl px-2.5 text-xs"
                    style={inputStyle}
                  >
                    {GRADES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.shortName}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="min-h-[40px] px-4 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                    style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                  >
                    إضافة
                  </button>
                </div>
              </form>

              {/* Demo Students Directory */}
              <section className="surface-card overflow-hidden">
                <div
                  className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{ borderBottom: '1px solid var(--border-hair)' }}
                >
                  <h2 className="text-lg font-bold">قائمة طلاب العرض ({filteredStudents.length})</h2>
                  <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                    <select
                      value={studentGradeFilter}
                      onChange={(e) => setStudentGradeFilter(e.target.value)}
                      className="min-h-[40px] rounded-xl px-2.5 text-xs"
                      style={inputStyle}
                    >
                      <option value="all">كل الصفوف</option>
                      {GRADES.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.shortName}
                        </option>
                      ))}
                    </select>
                    <div className="relative w-full sm:w-56">
                      <Search
                        className="w-4 h-4 absolute top-1/2 -translate-y-1/2 right-3 pointer-events-none"
                        style={{ color: 'var(--text-muted)' }}
                      />
                      <input
                        type="search"
                        value={studentQuery}
                        onChange={(e) => setStudentQuery(e.target.value)}
                        placeholder="بحث بالكود أو الاسم..."
                        className="w-full min-h-[40px] rounded-xl pr-9 pl-3 text-xs"
                        style={inputStyle}
                      />
                    </div>
                  </div>
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--border-hair)' }}>
                  {filteredStudents.map((st) => {
                    const gName = GRADES.find((g) => g.id === st.gradeId)?.shortName || '';
                    const isPrimaryDemo = st.code === state.studentCode;
                    return (
                      <div
                        key={st.id}
                        className="px-5 py-3.5 flex items-center justify-between gap-3"
                        style={{ borderColor: 'var(--border-hair)' }}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold">
                            {st.name}{' '}
                            <span className="math-expr text-xs font-normal" style={{ color: 'var(--text-muted)' }}>
                              {st.code}
                            </span>
                            {isPrimaryDemo && (
                              <span className="text-[11px] mr-2 font-medium" style={{ color: 'var(--accent-gold)' }}>
                                · الحساب النشط
                              </span>
                            )}
                          </div>
                          <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            {gName} · {st.attemptsCount} محاولات · {st.lastActive}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-left tabular-nums">
                            <div
                              className="text-sm font-bold"
                              style={{ color: getStatusColor(st.status) }}
                            >
                              {st.avgPct}٪
                            </div>
                            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                              {st.status}
                            </div>
                          </div>
                          {!isPrimaryDemo && (
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({ kind: 'student', id: st.id, label: st.name })
                              }
                              aria-label="حذف طالب تجريبي"
                              className="min-h-[34px] min-w-[34px] rounded-lg inline-flex items-center justify-center cursor-pointer"
                              style={{ backgroundColor: 'var(--bad-soft)', color: 'var(--bad)' }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* ============== 4. SETTINGS & JOURNEY ============== */}
          {section === 'settings' && (
            <div className="space-y-4">
              <section className="surface-card p-5 sm:p-6 space-y-5">
                <div>
                  <h2 className="text-lg font-bold">إعدادات رحلة التعلم والاختبارات</h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    أي تغيير هنا ينعكس فوراً على تجربة الطالب، الوحدات، والتقارير.
                  </p>
                </div>

                <div className="divide-y" style={{ borderColor: 'var(--border-hair)' }}>
                  <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <div className="text-sm font-semibold">قفل الوحدات بالتسلسل</div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        يتطلب إتقان الوحدة السابقة قبل فتح الوحدة التالية في الرئيسية وصفحة الوحدات.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={state.settings.sequentialLock}
                      onChange={(e) => onUpdateSettings({ sequentialLock: e.target.checked })}
                      className="w-5 h-5 accent-[#0d4430] cursor-pointer"
                    />
                  </label>

                  <label className="py-4 flex items-center justify-between gap-4 cursor-pointer">
                    <div>
                      <div className="text-sm font-semibold">ترتيب عشوائي للأسئلة</div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        تغيير ترتيب الأسئلة في كل محاولة جديدة.
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={state.settings.shuffleQuestions}
                      onChange={(e) => onUpdateSettings({ shuffleQuestions: e.target.checked })}
                      className="w-5 h-5 accent-[#0d4430] cursor-pointer"
                    />
                  </label>

                  <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="space-y-1.5 text-sm font-medium">
                      <span className="tabular-nums">مدة الاختبار: {state.settings.quizMinutes} دقيقة</span>
                      <input
                        type="range"
                        min={5}
                        max={45}
                        step={5}
                        value={state.settings.quizMinutes}
                        onChange={(e) =>
                          onUpdateSettings({ quizMinutes: Number(e.target.value) })
                        }
                        className="w-full accent-[#0d4430]"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium">
                      <span className="tabular-nums">حد النجاح: {state.settings.passScore}٪</span>
                      <input
                        type="range"
                        min={50}
                        max={85}
                        step={5}
                        value={state.settings.passScore}
                        onChange={(e) => onUpdateSettings({ passScore: Number(e.target.value) })}
                        className="w-full accent-[#0d4430]"
                      />
                    </label>
                    <label className="space-y-1.5 text-sm font-medium">
                      <span className="tabular-nums">عتبة المراجعة: {weakThreshold}٪</span>
                      <input
                        type="range"
                        min={50}
                        max={80}
                        step={5}
                        value={weakThreshold}
                        onChange={(e) =>
                          onUpdateSettings({ weakThreshold: Number(e.target.value) })
                        }
                        className="w-full accent-[#0d4430]"
                      />
                    </label>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPendingDelete({
                        kind: 'reset',
                        label: 'إعادة ضبط كل بيانات النسخة التجريبية',
                      })
                    }
                    className="min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--bad)',
                      border: '1px solid var(--border-hair)',
                    }}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    إعادة ضبط كل بيانات النسخة التجريبية
                  </button>
                </div>
              </section>

              {/* Classroom / Projector Mode info */}
              <section className="surface-card p-5 space-y-2">
                <div className="flex items-center gap-2">
                  <Presentation className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                  <h3 className="text-base font-bold">وضع العرض الصفي (البروجكتور)</h3>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  افتح أي درس ثم اضغط على زر «وضع العرض» في أعلى الصفحة لعرض شرائح الشرح والقوانين بملء الشاشة مع سبورة كتابة شفافة تدعم القلم واللمس، ومؤقت للحصة، وتكبير الخطوط.
                </p>
              </section>

              {/* Future Supabase readiness checklist */}
              <section className="surface-card p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5" style={{ color: 'var(--brand)' }} />
                  <h3 className="text-base font-bold">جاهزية الربط المستقبلي بـ Supabase</h3>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  هذه النسخة معزولة تماماً وتعمل محلياً عبر المتصفح فقط. قبل أي ربط فعلي مستقبلاً يلزم التحقق من النقاط التالية:
                </p>
                <ul className="space-y-1.5 text-xs sm:text-sm list-disc pr-5" style={{ color: 'var(--text-ink)' }}>
                  <li>مراجعة سياسات أمان الصفوف (RLS) وصلاحيات المعلم مقابل الطالب.</li>
                  <li>فصل مفاتيح الخدمة السرية داخل خادم آمن وعدم تضمينها في ملفات الواجهة.</li>
                  <li>ربط رفع المذكرات (PDF/الصور) بـ Storage مع فحص الحجم والنوع.</li>
                  <li>إضافة طبقة ترجمة عربية لرسائل أخطاء الاتصال بدلاً من عرض الأخطاء الخام.</li>
                </ul>
              </section>
            </div>
          )}
        </div>
      </div>

      {/* ConfirmModal for all destructive actions */}
      <ConfirmModal
        open={Boolean(pendingDelete)}
        title={
          pendingDelete?.kind === 'reset'
            ? 'إعادة ضبط النسخة التجريبية'
            : 'تأكيد الحذف'
        }
        message={
          pendingDelete?.kind === 'reset'
            ? 'سيتم مسح جميع التعديلات والأسئلة المضافة والمحاولات المحلية والعودة للبيانات الافتراضية.'
            : `هل تريد حذف «${pendingDelete?.label || ''}» من النسخة التجريبية؟`
        }
        confirmLabel={pendingDelete?.kind === 'reset' ? 'نعم، أعد الضبط' : 'حذف'}
        cancelLabel="إلغاء"
        danger
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          if (pendingDelete.kind === 'question' && pendingDelete.id) {
            onDeleteQuestion(pendingDelete.id);
          } else if (pendingDelete.kind === 'essay' && pendingDelete.id) {
            onDeleteEssay(pendingDelete.id);
          } else if (pendingDelete.kind === 'student' && pendingDelete.id) {
            onDeleteStudent(pendingDelete.id);
          } else if (pendingDelete.kind === 'reset') {
            onResetDemo();
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
};
