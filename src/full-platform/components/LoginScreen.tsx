import React, { useState } from 'react';
import { ArrowLeft, BookOpen, Calculator, ShieldCheck } from 'lucide-react';
import type { PlatformCatalog } from '../types';

export interface LoginScreenProps {
  catalog: PlatformCatalog | null;
  onLogin: (code: string, optionalName?: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ catalog, onLogin }) => {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim();
    if (!cleaned) {
      setError('من فضلك أدخل كود الدخول للمتابعة.');
      return;
    }
    setError('');
    onLogin(cleaned, name.trim() || undefined);
  };

  return (
    <div className="math-grid-bg flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="animate-view w-full max-w-[440px]">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--brand)] text-[var(--on-brand)] shadow-md">
            <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
              <path
                d="M32 32c-4-7-9-12-15-12a12 12 0 0 0 0 24c6 0 11-5 15-12s9-12 15-12a12 12 0 0 1 0 24c-6 0-11-5-15-12z"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-[var(--text-ink)] sm:text-3xl">
            مالانهاية للرياضيات
          </h1>
          <p className="mt-1.5 text-sm text-[var(--text-muted)]">
            بوابة دخول موحدة للطالب والمعلم — يتم التعرف على الصلاحية تلقائيًا من الكود
          </p>
        </div>

        <form onSubmit={handleSubmit} className="surface-card space-y-4 p-6 sm:p-7">
          <div>
            <label
              htmlFor="unified-login-code"
              className="mb-1.5 block text-sm font-semibold text-[var(--text-ink)]"
            >
              كود الدخول
            </label>
            <input
              id="unified-login-code"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                if (error) setError('');
              }}
              placeholder="مثال: DEMO-101 أو TCH-2026"
              autoComplete="username"
              dir="ltr"
              className="w-full rounded-xl border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-4 py-3 text-center text-base font-medium tracking-wide text-[var(--text-ink)] transition focus:border-[var(--brand)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="unified-login-name"
              className="mb-1.5 block text-sm font-medium text-[var(--text-muted)]"
            >
              الاسم (اختياري)
            </label>
            <input
              id="unified-login-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="اكتب اسمك للعرض داخل الحساب"
              className="w-full rounded-xl border border-[var(--border-hair)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm text-[var(--text-ink)] transition focus:border-[var(--brand)] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-[var(--bad-soft)] px-3 py-2 text-xs font-medium text-[var(--bad)]">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-[var(--on-brand)] transition hover:bg-[var(--brand-hover)] active:scale-[0.99]"
          >
            <span>دخول إلى المنصة</span>
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="border-t border-[var(--border-hair)] pt-4 text-xs text-[var(--text-muted)]">
            <p className="mb-1.5 font-medium text-[var(--text-ink)]">أكواد التجربة السريعة:</p>
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <div className="rounded-lg bg-[var(--bg-subtle)] px-2.5 py-2">
                <span className="block text-[11px]">حساب طالب</span>
                <code className="font-mono text-xs font-semibold text-[var(--brand)]" dir="ltr">
                  DEMO-101
                </code>
              </div>
              <div className="rounded-lg bg-[var(--bg-subtle)] px-2.5 py-2">
                <span className="block text-[11px]">حساب معلم</span>
                <code className="font-mono text-xs font-semibold text-[var(--brand)]" dir="ltr">
                  TCH-2026
                </code>
              </div>
            </div>
          </div>
        </form>

        {catalog && (
          <div className="mt-5 grid grid-cols-3 gap-2 text-center text-xs text-[var(--text-muted)]">
            <div className="surface-card flex flex-col items-center gap-1 p-3">
              <BookOpen className="h-4 w-4 text-[var(--brand)]" />
              <span className="font-bold tabular-nums text-[var(--text-ink)]">
                {catalog.totals.grades} صفوف
              </span>
              <span>{catalog.totals.units} وحدة</span>
            </div>
            <div className="surface-card flex flex-col items-center gap-1 p-3">
              <Calculator className="h-4 w-4 text-[var(--brand)]" />
              <span className="font-bold tabular-nums text-[var(--text-ink)]">
                {catalog.totals.questions.toLocaleString('en-US')}
              </span>
              <span>سؤال اختبار</span>
            </div>
            <div className="surface-card flex flex-col items-center gap-1 p-3">
              <ShieldCheck className="h-4 w-4 text-[var(--brand)]" />
              <span className="font-bold tabular-nums text-[var(--text-ink)]">
                {catalog.totals.mediaAssets}
              </span>
              <span>صورة فعلية</span>
            </div>
          </div>
        )}

        <p className="mt-4 text-center text-[11px] text-[var(--text-muted)]">
          نسخة تجريبية معزولة بالكامل — البيانات تحفظ محليًا فقط دون التأثير على المنصة القديمة.
        </p>
      </div>
    </div>
  );
};
