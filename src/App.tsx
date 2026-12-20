import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookMarked, Clock, Layers } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { LessonView } from './components/LessonView';
import { LoginView } from './components/LoginView';
import {
  ActiveQuizView,
  isAnswerCorrect,
  QuizModeSelectView,
  QuizResultView,
} from './components/QuizEngineView';
import { StudentDashboardView } from './components/StudentDashboardView';
import { StudentHomeView } from './components/StudentHomeView';
import { TeacherDashboardView } from './components/TeacherDashboardView';
import { UnitsView } from './components/UnitsView';
import { BASE_QUESTIONS, DEFAULT_STATE, GRADES, UNITS } from './data/mockPlatform';
import {
  AppView,
  AttemptRecord,
  EssayItem,
  PlatformSettings,
  PrototypeState,
  Question,
  QuizMode,
  QuizSession,
  UserRole,
} from './types';

const STORAGE_KEY = 'malanhaya_proto_v1';

const loadInitialState = (): PrototypeState => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<PrototypeState>;
    return {
      ...DEFAULT_STATE,
      ...parsed,
      settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
      pendingQuestionIds: Array.isArray(parsed.pendingQuestionIds)
        ? parsed.pendingQuestionIds
        : DEFAULT_STATE.pendingQuestionIds,
      deletedQuestionIds: Array.isArray(parsed.deletedQuestionIds)
        ? parsed.deletedQuestionIds
        : DEFAULT_STATE.deletedQuestionIds,
      editedQuestions:
        parsed.editedQuestions && typeof parsed.editedQuestions === 'object'
          ? parsed.editedQuestions
          : DEFAULT_STATE.editedQuestions,
      customQuestions: Array.isArray(parsed.customQuestions)
        ? parsed.customQuestions
        : DEFAULT_STATE.customQuestions,
      essayItems: Array.isArray(parsed.essayItems)
        ? parsed.essayItems
        : DEFAULT_STATE.essayItems,
      students: Array.isArray(parsed.students)
        ? parsed.students
        : DEFAULT_STATE.students,
      deviceRequests: Array.isArray(parsed.deviceRequests)
        ? parsed.deviceRequests
        : DEFAULT_STATE.deviceRequests,
      attachments: Array.isArray(parsed.attachments)
        ? parsed.attachments
        : DEFAULT_STATE.attachments,
      exploredLab: Boolean(parsed.exploredLab),
    };
  } catch {
    return DEFAULT_STATE;
  }
};

export default function App() {
  const [state, setState] = useState<PrototypeState>(loadInitialState);
  const [view, setView] = useState<AppView>(() => {
    const initial = loadInitialState();
    if (!initial.role) return 'login';
    return initial.role === 'teacher' ? 'teacher' : 'home';
  });
  const [pendingQuiz, setPendingQuiz] = useState<{
    title: string;
    unitId?: string;
    questions: Question[];
    recommendedMode: QuizMode;
  } | null>(null);
  const [quizSession, setQuizSession] = useState<QuizSession | null>(null);
  const [lastAttempt, setLastAttempt] = useState<AttemptRecord | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  // Persist demo state strictly in localStorage (zero Supabase!)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [state.theme]);

  // Merged live question bank: excludes deleted, applies inline edits, includes custom questions
  const mergedQuestions = useMemo(() => {
    const deletedSet = new Set(state.deletedQuestionIds);
    return [...state.customQuestions, ...BASE_QUESTIONS]
      .filter((q) => !deletedSet.has(q.id))
      .map((q) => {
        const patch = state.editedQuestions[q.id];
        return patch ? { ...q, ...patch } : q;
      });
  }, [state.customQuestions, state.deletedQuestionIds, state.editedQuestions]);

  // Only approved questions appear to students
  const approvedQuestions = useMemo(
    () => mergedQuestions.filter((q) => !state.pendingQuestionIds.includes(q.id)),
    [mergedQuestions, state.pendingQuestionIds]
  );

  const unitsForGrade = useMemo(
    () => UNITS.filter((u) => u.gradeId === state.selectedGradeId),
    [state.selectedGradeId]
  );

  const activeUnit = useMemo(
    () => UNITS.find((u) => u.id === state.activeUnitId) || unitsForGrade[0] || UNITS[0],
    [state.activeUnitId, unitsForGrade]
  );

  const activeLesson = useMemo(
    () =>
      activeUnit?.lessons.find((l) => l.id === state.activeLessonId) || activeUnit?.lessons[0],
    [activeUnit, state.activeLessonId]
  );

  const navigateTo = useCallback((nextView: AppView) => {
    setView(nextView);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleToggleTheme = () => {
    setState((prev) => ({ ...prev, theme: prev.theme === 'light' ? 'dark' : 'light' }));
  };

  const handleDemoLogin = (role: UserRole, identifier?: string) => {
    setState((prev) => ({
      ...prev,
      role,
      studentCode: role === 'student' && identifier ? identifier : prev.studentCode,
    }));
    navigateTo(role === 'teacher' ? 'teacher' : 'home');
    showToast(
      role === 'teacher'
        ? 'تم فتح لوحة المعلم التجريبية (بيانات افتراضية معزولة).'
        : 'تم فتح واجهة الطالب التجريبية.'
    );
  };

  const handleSwitchRole = (role: UserRole) => {
    setState((prev) => ({ ...prev, role }));
    navigateTo(role === 'teacher' ? 'teacher' : 'home');
  };

  const handleSelectGrade = (gradeId: string) => {
    const firstUnit = UNITS.find((u) => u.gradeId === gradeId);
    setState((prev) => ({
      ...prev,
      selectedGradeId: gradeId,
      activeUnitId: firstUnit?.id || null,
      activeLessonId: firstUnit?.lessons[0]?.id || null,
      activeStation: 0,
    }));
  };

  const handleOpenUnit = (unitId: string, lessonId?: string) => {
    const unit = UNITS.find((u) => u.id === unitId);
    if (!unit) return;
    const lesson = unit.lessons.find((l) => l.id === lessonId) || unit.lessons[0];
    setState((prev) => ({
      ...prev,
      selectedGradeId: unit.gradeId,
      activeUnitId: unit.id,
      activeLessonId: lesson?.id || null,
      activeStation: prev.lessonProgress[lesson?.id || '']?.station ?? 0,
    }));
    navigateTo('lesson');
  };

  const handleChangeStation = (station: number) => {
    if (!activeLesson) return;
    setState((prev) => {
      const existing = prev.lessonProgress[activeLesson.id];
      return {
        ...prev,
        activeStation: station,
        lessonProgress: {
          ...prev.lessonProgress,
          [activeLesson.id]: {
            station: Math.max(existing?.station ?? 0, station),
            completed: existing?.completed || station === 4,
          },
        },
      };
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCompleteLesson = () => {
    if (!activeLesson) return;
    setState((prev) => {
      const alreadyDone = prev.lessonProgress[activeLesson.id]?.completed;
      return {
        ...prev,
        points: alreadyDone ? prev.points : prev.points + 25,
        lessonProgress: {
          ...prev.lessonProgress,
          [activeLesson.id]: { station: 4, completed: true },
        },
      };
    });
    showToast('أحسنت! تم تحديد الدرس كمكتمل.');
  };

  const handleLabInteract = useCallback(() => {
    setState((prev) => {
      if (prev.exploredLab) return prev;
      showToast('تم فتح وسام «مستكشف المعمل التفاعلي»!');
      return { ...prev, exploredLab: true, points: prev.points + 15 };
    });
  }, [showToast]);

  const prepareQuestions = (qs: Question[]) => {
    const list = qs.slice();
    if (state.settings.shuffleQuestions) {
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
    }
    return list;
  };

  const openQuizModePicker = (
    title: string,
    questions: Question[],
    recommendedMode: QuizMode,
    unitId?: string
  ) => {
    if (!questions.length) {
      showToast('لا توجد أسئلة معتمدة متاحة لهذا الاختيار حالياً.');
      return;
    }
    setPendingQuiz({
      title,
      unitId,
      questions: prepareQuestions(questions),
      recommendedMode,
    });
    navigateTo('quiz_mode');
  };

  const startQuizNow = (
    title: string,
    questions: Question[],
    mode: QuizMode,
    unitId?: string,
    isRetryMistakes?: boolean
  ) => {
    if (!questions.length) {
      showToast('لا توجد أسئلة معتمدة متاحة لهذا الاختبار حالياً.');
      return;
    }
    const ordered = prepareQuestions(questions);
    setQuizSession({
      id: `qz-${Date.now()}`,
      title,
      unitId,
      mode,
      recommendedMode: mode,
      questions: ordered,
      currentIndex: 0,
      answers: {},
      flagged: {},
      seen: { [ordered[0]?.id || '']: true },
      startedAt: Date.now(),
      durationMinutes: state.settings.quizMinutes,
      screen: 'question',
      isRetryMistakes,
    });
    navigateTo('quiz');
  };

  const handleStartUnitQuiz = (unitId?: string, directMode?: QuizMode, customTitle?: string) => {
    const targetUnit = unitId ? UNITS.find((u) => u.id === unitId) : undefined;
    const pool = targetUnit
      ? approvedQuestions.filter((q) => q.unitId === targetUnit.id)
      : approvedQuestions.filter((q) => q.gradeId === state.selectedGradeId);
    const title =
      customTitle ||
      (targetUnit
        ? `اختبار: ${targetUnit.title}`
        : `اختبار شامل — ${GRADES.find((g) => g.id === state.selectedGradeId)?.shortName || ''}`);
    const finalPool = pool.length ? pool : approvedQuestions.slice(0, 5);

    if (directMode) {
      startQuizNow(title, finalPool, directMode, targetUnit?.id);
    } else {
      openQuizModePicker(title, finalPool, targetUnit ? 'practice' : 'exam', targetUnit?.id);
    }
  };

  const handleStartFixedModel = (modelLabel: string, offset: number, mode: QuizMode) => {
    const gradePool = approvedQuestions.filter((q) => q.gradeId === state.selectedGradeId);
    const source = gradePool.length >= 3 ? gradePool : approvedQuestions;
    const modelQuestions = source.filter((_, idx) => idx % 2 === offset);
    const chosen = modelQuestions.length ? modelQuestions : source.slice(0, 4);
    const gradeShort = GRADES.find((g) => g.id === state.selectedGradeId)?.shortName || '';
    startQuizNow(`${modelLabel} — ${gradeShort}`, chosen, mode);
  };

  const handleStartWeakSkillReview = (skill: string) => {
    const matched = approvedQuestions.filter((q) => q.skill === skill);
    const pool = matched.length
      ? matched
      : approvedQuestions.filter((q) => q.gradeId === state.selectedGradeId).slice(0, 3);
    startQuizNow(`مراجعة سريعة: ${skill}`, pool, 'practice', pool[0]?.unitId);
  };

  const handleAnswer = (questionId: string, value: string | number) => {
    setQuizSession((prev) =>
      prev ? { ...prev, answers: { ...prev.answers, [questionId]: value } } : prev
    );
  };

  const handleToggleFlag = (questionId: string) => {
    setQuizSession((prev) =>
      prev
        ? { ...prev, flagged: { ...prev.flagged, [questionId]: !prev.flagged[questionId] } }
        : prev
    );
  };

  const handleSubmitQuiz = useCallback(() => {
    if (!quizSession) return;
    let score = 0;
    const wrongIds: string[] = [];
    const skillUpdates: Record<string, boolean[]> = {};

    quizSession.questions.forEach((q) => {
      const ok = isAnswerCorrect(q, quizSession.answers[q.id]);
      if (ok) score++;
      else wrongIds.push(q.id);
      skillUpdates[q.skill] = [...(skillUpdates[q.skill] || []), ok];
    });

    const total = quizSession.questions.length;
    const pct = total ? Math.round((score / total) * 100) : 0;
    const durationSec = Math.max(1, Math.floor((Date.now() - quizSession.startedAt) / 1000));

    const attempt: AttemptRecord = {
      id: `att-${Date.now()}`,
      title: quizSession.title,
      unitId: quizSession.unitId,
      date: new Date().toISOString(),
      mode: quizSession.mode,
      score,
      total,
      pct,
      durationSec,
      wrongQuestionIds: wrongIds,
      studentCode: state.studentCode,
    };

    setLastAttempt(attempt);
    setState((prev) => {
      const mergedSkills = { ...prev.skillHistory };
      Object.entries(skillUpdates).forEach(([k, arr]) => {
        mergedSkills[k] = [...(mergedSkills[k] || []), ...arr].slice(-12);
      });
      const updatedAttempts = [attempt, ...prev.attempts].slice(0, 20);
      const myAttempts = updatedAttempts.filter(
        (a) => !a.studentCode || a.studentCode === prev.studentCode
      );
      const myAvg = myAttempts.length
        ? Math.round(myAttempts.reduce((s, a) => s + a.pct, 0) / myAttempts.length)
        : pct;
      const updatedStudents = prev.students.map((st) => {
        if (st.code !== prev.studentCode) return st;
        const status: 'متقدم' | 'مستقر' | 'يحتاج متابعة' =
          myAvg >= 80 ? 'متقدم' : myAvg >= (prev.settings.weakThreshold ?? 70) ? 'مستقر' : 'يحتاج متابعة';
        return {
          ...st,
          attemptsCount: myAttempts.length,
          avgPct: myAvg,
          lastActive: 'الآن',
          status,
        };
      });

      return {
        ...prev,
        points: prev.points + score * 10,
        attempts: updatedAttempts,
        skillHistory: mergedSkills,
        students: updatedStudents,
      };
    });
    navigateTo('quiz_result');
  }, [quizSession, navigateTo, state.studentCode]);

  const handleRetryMistakes = () => {
    if (!quizSession || !lastAttempt) return;
    const missedQs = quizSession.questions.filter((q) =>
      lastAttempt.wrongQuestionIds.includes(q.id)
    );
    if (!missedQs.length) return;
    startQuizNow(`مراجعة الأخطاء: ${quizSession.title}`, missedQs, 'practice', quizSession.unitId, true);
  };

  // ============== Teacher Interconnected CRUD Handlers ==============
  const handleApproveQuestion = (qId: string) => {
    setState((prev) => ({
      ...prev,
      pendingQuestionIds: prev.pendingQuestionIds.filter((id) => id !== qId),
    }));
    showToast('تم اعتماد السؤال وسيظهر الآن للطالب في الاختبارات.');
  };

  const handleUnapproveQuestion = (qId: string) => {
    setState((prev) => ({
      ...prev,
      pendingQuestionIds: prev.pendingQuestionIds.includes(qId)
        ? prev.pendingQuestionIds
        : [...prev.pendingQuestionIds, qId],
    }));
    showToast('تم نقل السؤال للمراجعة وإخفاؤه مؤقتاً عن الطالب.');
  };

  const handleEditQuestion = (qId: string, patch: Partial<Question>) => {
    setState((prev) => ({
      ...prev,
      editedQuestions: {
        ...prev.editedQuestions,
        [qId]: { ...(prev.editedQuestions[qId] || {}), ...patch },
      },
    }));
    showToast('تم حفظ تعديل السؤال وتحديثه في جميع الشاشات.');
  };

  const handleDeleteQuestion = (qId: string) => {
    setState((prev) => ({
      ...prev,
      deletedQuestionIds: prev.deletedQuestionIds.includes(qId)
        ? prev.deletedQuestionIds
        : [...prev.deletedQuestionIds, qId],
      pendingQuestionIds: prev.pendingQuestionIds.filter((id) => id !== qId),
      customQuestions: prev.customQuestions.filter((q) => q.id !== qId),
    }));
    showToast('تم حذف السؤال من النسخة التجريبية.');
  };

  const handleAddQuestion = (q: Question, asPending?: boolean) => {
    setState((prev) => ({
      ...prev,
      customQuestions: [q, ...prev.customQuestions],
      pendingQuestionIds: asPending
        ? [...prev.pendingQuestionIds, q.id]
        : prev.pendingQuestionIds,
    }));
    showToast(
      asPending
        ? 'تمت إضافة السؤال لقائمة المراجعة بانتظار اعتمادك.'
        : 'تمت إضافة السؤال واعتماده — يظهر الآن للطالب.'
    );
  };

  const handleAddEssay = (item: Omit<EssayItem, 'id'>) => {
    setState((prev) => ({
      ...prev,
      essayItems: [{ ...item, id: `es-${Date.now()}` }, ...prev.essayItems],
    }));
    showToast('تمت إضافة المسألة المقالية وستظهر الآن داخل صفحة الوحدة للطالب.');
  };

  const handleDeleteEssay = (id: string) => {
    setState((prev) => ({
      ...prev,
      essayItems: prev.essayItems.filter((es) => es.id !== id),
    }));
    showToast('تم حذف المسألة المقالية من النسخة التجريبية.');
  };

  const handleAddStudent = (name: string, code: string, gradeId: string) => {
    setState((prev) => ({
      ...prev,
      students: [
        {
          id: `ds-${Date.now()}`,
          code,
          name,
          gradeId,
          attemptsCount: 0,
          avgPct: 0,
          lastActive: 'جديد',
          status: 'يحتاج متابعة',
        },
        ...prev.students,
      ],
    }));
    showToast('تمت إضافة الطالب التجريبي وتحديث التقارير.');
  };

  const handleDeleteStudent = (id: string) => {
    setState((prev) => ({
      ...prev,
      students: prev.students.filter((st) => st.id !== id),
    }));
    showToast('تم حذف الطالب التجريبي.');
  };

  const handleDeviceRequest = (reqId: string, approved: boolean) => {
    setState((prev) => ({
      ...prev,
      deviceRequests: prev.deviceRequests.filter((r) => r.id !== reqId),
    }));
    showToast(
      approved ? 'تمت الموافقة على نقل الجهاز (عرض تجريبي).' : 'تم رفض الطلب (عرض تجريبي).'
    );
  };

  const handleSimulateDeviceRequest = () => {
    const sample =
      state.students[Math.floor(Math.random() * state.students.length)] || state.students[0];
    if (!sample) return;
    const gName = GRADES.find((g) => g.id === sample.gradeId)?.shortName || '';
    setState((prev) => ({
      ...prev,
      deviceRequests: [
        {
          id: `dr-${Date.now()}`,
          studentName: sample.name,
          studentCode: sample.code,
          gradeName: gName,
          requestedAt: 'الآن',
          note: 'طلب محاكاة لتفعيل الدخول من جهاز لوحي جديد (مثال عرض فقط).',
        },
        ...prev.deviceRequests,
      ],
    }));
    showToast('تمت إضافة طلب نقل جهاز افتراضي للاختبار.');
  };

  const handleUpdateSettings = (patch: Partial<PlatformSettings>) => {
    setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
    showToast('تم تحديث إعدادات العرض وتطبيقها فوراً.');
  };

  const handleAddAttachment = (unitId: string, title: string, fileType: 'PDF' | 'صورة') => {
    setState((prev) => ({
      ...prev,
      attachments: [
        {
          id: `att-demo-${Date.now()}`,
          unitId,
          title,
          fileType,
          sizeLabel: fileType === 'PDF' ? '510 ك.ب' : '280 ك.ب',
          updatedAt: 'مضاف في العرض',
        },
        ...prev.attachments,
      ],
    }));
    showToast('تمت إضافة المذكرة التجريبية وستظهر الآن للطالب داخل الدرس.');
  };

  const handleDeleteAttachment = (attId: string) => {
    setState((prev) => ({
      ...prev,
      attachments: prev.attachments.filter((a) => a.id !== attId),
    }));
    showToast('تم حذف المذكرة من العرض التجريبي.');
  };

  const handleResetDemo = () => {
    localStorage.removeItem(STORAGE_KEY);
    setState(DEFAULT_STATE);
    navigateTo('login');
    showToast('تمت إعادة ضبط النسخة التجريبية.');
  };

  // Render clean login screen when logged out (zero bottom nav, zero floating buttons!)
  if (view === 'login' || !state.role) {
    return (
      <>
        <LoginView
          theme={state.theme}
          onToggleTheme={handleToggleTheme}
          onDemoLogin={handleDemoLogin}
        />
        {toastMsg && (
          <div className="fixed bottom-6 inset-x-0 flex justify-center px-4 z-50 pointer-events-none">
            <div
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-lg animate-sheet"
              style={{ backgroundColor: 'var(--text-ink)', color: 'var(--bg-canvas)' }}
              role="status"
            >
              {toastMsg}
            </div>
          </div>
        )}
      </>
    );
  }

  const activeGradeName = GRADES.find((g) => g.id === state.selectedGradeId)?.name || '';
  const gradeQuestions = approvedQuestions.filter((q) => q.gradeId === state.selectedGradeId);

  return (
    <>
      <AppShell
        view={view}
        role={state.role}
        theme={state.theme}
        onNavigate={(next) => {
          if (state.role === 'teacher' && next !== 'teacher') {
            setState((p) => ({ ...p, role: 'student' }));
          }
          navigateTo(next);
        }}
        onToggleTheme={handleToggleTheme}
        onSwitchRole={handleSwitchRole}
        onLogout={() => {
          setView('login');
          setQuizSession(null);
        }}
      >
        {view === 'home' && (
          <StudentHomeView
            state={state}
            unitsForGrade={unitsForGrade}
            allQuestions={approvedQuestions}
            onSelectGrade={handleSelectGrade}
            onOpenUnit={handleOpenUnit}
            onStartQuickQuiz={(uid) => handleStartUnitQuiz(uid)}
            onStartWeakSkillReview={handleStartWeakSkillReview}
            onNavigateDashboard={() => navigateTo('dashboard')}
            onToast={showToast}
          />
        )}

        {view === 'units' && (
          <UnitsView
            state={state}
            unitsForGrade={unitsForGrade}
            allQuestions={approvedQuestions}
            onSelectGrade={handleSelectGrade}
            onOpenLesson={(uid, lid) => handleOpenUnit(uid, lid)}
            onStartUnitQuiz={(uid) => handleStartUnitQuiz(uid)}
            onToast={showToast}
          />
        )}

        {view === 'lesson' && activeUnit && activeLesson && (
          <LessonView
            unit={activeUnit}
            lesson={activeLesson}
            station={state.activeStation}
            attachments={state.attachments}
            essayItems={state.essayItems}
            unitQuestions={approvedQuestions.filter((q) => q.unitId === activeUnit.id)}
            isCompleted={Boolean(state.lessonProgress[activeLesson.id]?.completed)}
            onBack={() => navigateTo('units')}
            onSwitchLesson={(lessonId) => handleOpenUnit(activeUnit.id, lessonId)}
            onChangeStation={handleChangeStation}
            onCompleteLesson={handleCompleteLesson}
            onLabInteract={handleLabInteract}
            onStartUnitQuiz={(mode, customTitle) =>
              handleStartUnitQuiz(activeUnit.id, mode, customTitle)
            }
            onToast={showToast}
          />
        )}

        {view === 'all_exams' && (
          <div className="space-y-6 animate-view">
            <div>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {activeGradeName}
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold mt-1">الاختبارات والتدريبات</h1>
            </div>

            <section className="surface-card p-6 sm:p-7 space-y-4">
              <div className="space-y-1.5">
                <h2 className="text-xl font-bold">الاختبار الشامل للصف</h2>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  يجمع الأسئلة المعتمدة من جميع وحدات {activeGradeName} ({gradeQuestions.length} سؤالاً معتمداً) · المدة {state.settings.quizMinutes} دقيقة · حد النجاح {state.settings.passScore}٪.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => handleStartUnitQuiz(undefined, 'exam')}
                  className="min-h-[48px] px-5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                >
                  <span>بدء الامتحان الشامل</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStartUnitQuiz(undefined, 'practice')}
                  className="min-h-[48px] px-4 rounded-xl text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--text-ink)',
                    border: '1px solid var(--border-hair)',
                  }}
                >
                  حل في وضع التدريب
                </button>
              </div>
            </section>

            {/* Fixed Comprehensive Exam Models */}
            <section className="space-y-3">
              <h2 className="text-lg font-bold">نماذج الامتحانات الشاملة الثابتة</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[
                  { label: 'نموذج شامل (أ)', desc: 'توزيعة متوازنة لمراجعة القواعد الأساسية والمهارات التطبيقية.', offset: 0 },
                  { label: 'نموذج شامل (ب)', desc: 'أسئلة بديلة بنفس الوزن لمحاكاة تجربة اختبار إضافية.', offset: 1 },
                ].map((m) => (
                  <div key={m.label} className="surface-card p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        نموذج ثابت · {state.settings.quizMinutes} دقيقة
                      </div>
                      <h3 className="text-lg font-bold">{m.label}</h3>
                      <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {m.desc}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleStartFixedModel(m.label, m.offset, 'exam')}
                        className="flex-1 min-h-[42px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--brand)', color: 'var(--on-brand)' }}
                      >
                        وضع الامتحان
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartFixedModel(m.label, m.offset, 'practice')}
                        className="flex-1 min-h-[42px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-ink)',
                          border: '1px solid var(--border-hair)',
                        }}
                      >
                        وضع التدريب
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold">اختبارات حسب الوحدة</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {unitsForGrade.map((unit) => {
                  const qCount = approvedQuestions.filter((q) => q.unitId === unit.id).length;
                  return (
                    <div key={unit.id} className="surface-card p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                          <Layers className="w-3.5 h-3.5" />
                          <span>{qCount} سؤالاً معتمداً</span>
                          <span>·</span>
                          <Clock className="w-3.5 h-3.5" />
                          <span>{state.settings.quizMinutes} د</span>
                        </div>
                        <h3 className="text-lg font-bold">{unit.title}</h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStartUnitQuiz(unit.id)}
                        className="w-full min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--brand)',
                          border: '1px solid var(--border-hair)',
                        }}
                      >
                        <BookMarked className="w-4 h-4" />
                        <span>اختيار الوضع والبدء</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {view === 'quiz_mode' && pendingQuiz && (
          <QuizModeSelectView
            title={pendingQuiz.title}
            questionCount={pendingQuiz.questions.length}
            minutes={state.settings.quizMinutes}
            recommendedMode={pendingQuiz.recommendedMode}
            onSelectMode={(mode) =>
              startQuizNow(pendingQuiz.title, pendingQuiz.questions, mode, pendingQuiz.unitId)
            }
            onCancel={() => navigateTo('home')}
          />
        )}

        {view === 'quiz' && quizSession && (
          <ActiveQuizView
            session={quizSession}
            unitLaws={
              quizSession.unitId
                ? UNITS.find((u) => u.id === quizSession.unitId)?.laws || []
                : unitsForGrade.flatMap((u) => u.laws)
            }
            onAnswer={handleAnswer}
            onToggleFlag={handleToggleFlag}
            onGoToIndex={(idx) =>
              setQuizSession((prev) =>
                prev
                  ? {
                      ...prev,
                      currentIndex: Math.max(0, Math.min(idx, prev.questions.length - 1)),
                      seen: { ...prev.seen, [prev.questions[idx]?.id || '']: true },
                    }
                  : prev
              )
            }
            onSetScreen={(screen) =>
              setQuizSession((prev) => (prev ? { ...prev, screen } : prev))
            }
            onSubmit={handleSubmitQuiz}
            onExitConfirmed={() => {
              setQuizSession(null);
              navigateTo('home');
            }}
          />
        )}

        {view === 'quiz_result' && quizSession && lastAttempt && (
          <QuizResultView
            session={quizSession}
            attempt={lastAttempt}
            passScore={state.settings.passScore}
            onRetryMistakes={handleRetryMistakes}
            onBackHome={() => navigateTo('home')}
          />
        )}

        {view === 'dashboard' && (
          <StudentDashboardView
            state={state}
            unitsForGrade={unitsForGrade}
            onStartWeakSkillReview={handleStartWeakSkillReview}
            onOpenUnit={(uid) => handleOpenUnit(uid)}
            onResetDemo={handleResetDemo}
          />
        )}

        {view === 'teacher' && (
          <TeacherDashboardView
            state={state}
            allQuestions={mergedQuestions}
            onApproveQuestion={handleApproveQuestion}
            onUnapproveQuestion={handleUnapproveQuestion}
            onEditQuestion={handleEditQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onAddQuestion={handleAddQuestion}
            onAddEssay={handleAddEssay}
            onDeleteEssay={handleDeleteEssay}
            onAddStudent={handleAddStudent}
            onDeleteStudent={handleDeleteStudent}
            onHandleDeviceRequest={handleDeviceRequest}
            onSimulateDeviceRequest={handleSimulateDeviceRequest}
            onUpdateSettings={handleUpdateSettings}
            onAddAttachment={handleAddAttachment}
            onDeleteAttachment={handleDeleteAttachment}
            onResetDemo={handleResetDemo}
            onToast={showToast}
          />
        )}
      </AppShell>

      {/* Clean non-overlapping toast notification */}
      {toastMsg && (
        <div
          className={`fixed inset-x-0 flex justify-center px-4 z-50 pointer-events-none ${
            view === 'quiz' || view === 'quiz_mode' || state.role === 'teacher'
              ? 'bottom-5'
              : 'bottom-20 md:bottom-6'
          }`}
        >
          <div
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold shadow-lg animate-sheet text-center max-w-md"
            style={{ backgroundColor: 'var(--text-ink)', color: 'var(--bg-canvas)' }}
            role="status"
          >
            {toastMsg}
          </div>
        </div>
      )}
    </>
  );
}
