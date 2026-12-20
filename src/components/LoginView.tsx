import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Moon, Sun, UserRound, ShieldCheck } from 'lucide-react';
import { TEACHER_PROFILE } from '../data/mockPlatform';
import { ThemeMode, UserRole } from '../types';
import { BrandLogoMark } from './MathText';

interface LoginViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onDemoLogin: (role: UserRole, identifier?: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ theme, onToggleTheme, onDemoLogin }) => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = identifier.trim();
    if (!cleaned) {
      setError('من فضلك أدخل كود الطالب أو البريد الإلكتروني للمعلم.');
      return;
    }
    setError('');
    // Smart automatic role detection in the demo (no confusing dual submit buttons!)
    const inferredRole: UserRole = cleaned.includes('@') ? 'teacher' : 'student';
    onDemoLogin(inferredRole, cleaned);
  };

  return (
    <div
      className="min-h-dvh flex flex-col justify-between math-grid-bg"
      style={{ backgroundColor: 'var(--bg-canvas)' }}
    >
      {/* Minimal top strip: brand + theme button only — zero navigation clutter */}
      <header className="w-full max-w-6xl mx-auto px-5 py-4 pt-safe flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandLogoMark className="w-8 h-8 shrink-0" />
          <span
            className="text-lg font-bold whitespace-nowrap"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--text-ink)' }}
          >
            {TEACHER_PROFILE.platformName}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'light' ? 'تفعيل الوضع الداكن' : 'تفعيل الوضع الفاتح'}
          className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center cursor-pointer transition-colors"
          style={{
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-hair)',
            color: 'var(--text-ink)',
          }}
        >
          {theme === 'light' ? <Moon className="w-4.5 h-4.5" /> : <Sun className="w-4.5 h-4.5" />}
        </button>
      </header>

      {/* Main split on desktop, clean centered card on mobile */}
      <main className="w-full max-w-5xl mx-auto px-5 py-6 md:py-10 grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-8 lg:gap-12 items-center">
        {/* Editorial introduction (hidden clutter on small phones, clean lead on desktop) */}
        <section className="space-y-4 text-right order-2 lg:order-1 hidden lg:block">
          <p className="text-xs font-semibold" style={{ color: 'var(--accent-gold)' }}>
            المرحلة الإعدادية والثانوية · نسخة تجريبية مستقلة
          </p>
          <h1
            className="text-4xl font-bold leading-tight"
            style={{ fontFamily: 'var(--font-display)', color: 'var(--text-ink)' }}
          >
            مساحة أهدأ وأوضح لفهم الرياضيات وإتقانها
          </h1>
          <p className="text-base leading-relaxed max-w-lg" style={{ color: 'var(--text-muted)' }}>
            رحلة درس منظمة من خمس محطات، تدريبات واختبارات خالية من التشتيت، ومعاينة متكاملة لتجربة الطالب والمعلم — معزولة تماماً عن المنصة الأصلية وقاعدة بياناتها.
          </p>

          <div
            className="pt-4 grid grid-cols-3 gap-5 max-w-lg"
            style={{ borderTop: '1px solid var(--border-hair)' }}
          >
            <div>
              <div className="text-2xl font-bold tabular-nums" style={{ color: 'var(--brand)' }}>
                5
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                محطات لكل درس
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold tabular-nums" style={{ color: 'var(--brand)' }}>
                4
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                أقسام مبسطة للمعلم
              </div>
            </div>
            <div>
              <div className="text-2xl font-bold tabular-nums" style={{ color: 'var(--brand)' }}>
                0%
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                اتصال ببيانات حقيقية
              </div>
            </div>
          </div>
        </section>

        {/* Single unified login card */}
        <section className="surface-card p-6 sm:p-8 w-full max-w-md mx-auto order-1 lg:order-2 animate-view">
          <div className="space-y-1.5 mb-6">
            <h1 className="text-2xl sm:text-3xl font-bold">تسجيل الدخول</h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              زر واحد ذكي يميّز بين الطالب والمعلم تلقائياً.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="demo-identifier" className="block text-sm font-medium">
                كود الطالب أو البريد الإلكتروني للمعلم
              </label>
              <input
                id="demo-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => {
                  setIdentifier(e.target.value);
                  if (error) setError('');
                }}
                placeholder="مثال: DEMO-101 أو teacher@example.com"
                className="w-full min-h-[48px] rounded-xl px-3.5 text-sm transition-colors"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  border: '1px solid var(--border-hair)',
                  color: 'var(--text-ink)',
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="demo-password" className="block text-sm font-medium">
                كلمة المرور
              </label>
              <div className="relative">
                <input
                  id="demo-password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[48px] rounded-xl pr-3.5 pl-12 text-sm transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    border: '1px solid var(--border-hair)',
                    color: 'var(--text-ink)',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  className="absolute inset-y-0 left-0 w-11 flex items-center justify-center cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {showPass ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
            </div>

            {error && (
              <p className="text-xs font-medium" role="alert" style={{ color: 'var(--bad)' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.99]"
              style={{
                backgroundColor: 'var(--brand)',
                color: 'var(--on-brand)',
              }}
            >
              <span>دخول</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </form>

          {/* Isolated quick demo preview section */}
          <div
            className="mt-6 pt-5 space-y-2.5"
            style={{ borderTop: '1px solid var(--border-hair)' }}
          >
            <p className="text-xs text-center" style={{ color: 'var(--text-muted)' }}>
              أو استكشف التصميم الجديد فوراً ببيانات نموذجية:
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onDemoLogin('student')}
                className="min-h-[44px] rounded-xl px-3 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-ink)',
                  border: '1px solid var(--border-hair)',
                }}
              >
                <UserRound className="w-4 h-4" />
                <span>تجربة الطالب</span>
              </button>
              <button
                type="button"
                onClick={() => onDemoLogin('teacher')}
                className="min-h-[44px] rounded-xl px-3 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-ink)',
                  border: '1px solid var(--border-hair)',
                }}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>تجربة المعلم</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-5 py-4 pb-safe text-center">
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {TEACHER_PROFILE.demoContactNote}
        </p>
      </footer>
    </div>
  );
};
