import React from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Home,
  LayoutDashboard,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  UserRound,
} from 'lucide-react';
import { AppView, ThemeMode, UserRole } from '../types';
import { BrandLogoMark } from './MathText';

interface AppShellProps {
  view: AppView;
  role: UserRole;
  theme: ThemeMode;
  onNavigate: (view: AppView) => void;
  onToggleTheme: () => void;
  onSwitchRole: (role: UserRole) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

const STUDENT_NAV: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'الرئيسية', icon: Home },
  { id: 'units', label: 'الوحدات', icon: BookOpen },
  { id: 'all_exams', label: 'الاختبارات', icon: ClipboardCheck },
  { id: 'dashboard', label: 'لوحتي', icon: LayoutDashboard },
];

export const AppShell: React.FC<AppShellProps> = ({
  view,
  role,
  theme,
  onNavigate,
  onToggleTheme,
  onSwitchRole,
  onLogout,
  children,
}) => {
  // Distraction-free screens: hide bottom navigation on active quiz/mode views!
  const hideBottomNav = view === 'quiz' || view === 'quiz_mode' || role === 'teacher';

  const isNavActive = (id: AppView) => {
    if (id === 'units') return view === 'units' || view === 'lesson';
    if (id === 'all_exams') return view === 'all_exams' || view === 'quiz_result';
    return view === id;
  };

  return (
    <div className="min-h-dvh flex flex-col" style={{ backgroundColor: 'var(--bg-canvas)' }}>
      {/* Clean 3-zone top bar (<= 56px height on mobile, crisp single row on desktop) */}
      <header
        className="sticky top-0 z-30 backdrop-blur-md pt-safe"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 90%, transparent)',
          borderBottom: '1px solid var(--border-hair)',
        }}
      >
        <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 md:gap-8">
          {/* Zone 1: Brand wordmark (single clean line) */}
          <button
            type="button"
            onClick={() => onNavigate(role === 'teacher' ? 'teacher' : 'home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BrandLogoMark className="w-7 h-7 shrink-0" />
            <span
              className="text-base sm:text-lg font-bold tracking-tight"
              style={{ fontFamily: 'var(--font-display)', color: 'var(--text-ink)' }}
            >
              مالانهاية
            </span>
          </button>

          {/* Zone 2: Primary nav links on desktop (clean typography, zero pills) */}
          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium"
            aria-label="التنقل الرئيسي"
          >
            {role === 'student' ? (
              STUDENT_NAV.map((item) => {
                const active = isNavActive(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className="relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    style={{
                      color: active ? 'var(--brand)' : 'var(--text-muted)',
                      fontWeight: active ? 700 : 500,
                    }}
                  >
                    {item.label}
                    {active && (
                      <span
                        className="absolute inset-x-0 -bottom-[17px] h-0.5 rounded-full"
                        style={{ backgroundColor: 'var(--brand)' }}
                      />
                    )}
                  </button>
                );
              })
            ) : (
              <span className="text-sm font-semibold whitespace-nowrap" style={{ color: 'var(--brand)' }}>
                لوحة المعلم — النسخة التجريبية
              </span>
            )}
          </nav>

          {/* Zone 3: Single focused action area (role preview + theme) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSwitchRole(role === 'student' ? 'teacher' : 'student')}
              className="min-h-[38px] px-2.5 sm:px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-ink)',
                border: '1px solid var(--border-hair)',
              }}
              title={role === 'student' ? 'معاينة لوحة المعلم' : 'معاينة واجهة الطالب'}
            >
              {role === 'student' ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
                  <span className="hidden sm:inline">معاينة المعلم</span>
                  <span className="sm:hidden">المعلم</span>
                </>
              ) : (
                <>
                  <UserRound className="w-3.5 h-3.5" style={{ color: 'var(--brand)' }} />
                  <span className="hidden sm:inline">معاينة الطالب</span>
                  <span className="sm:hidden">الطالب</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح'}
              className="min-w-[38px] min-h-[38px] rounded-lg flex items-center justify-center cursor-pointer transition-colors shrink-0"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-ink)',
              }}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onLogout}
              aria-label="شاشة الدخول"
              title="شاشة الدخول"
              className="flex min-w-[38px] min-h-[38px] rounded-lg items-center justify-center cursor-pointer transition-colors shrink-0"
              style={{
                color: 'var(--text-muted)',
              }}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main content container */}
      <main
        className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 ${
          hideBottomNav ? 'pb-10' : 'pb-24 md:pb-10'
        }`}
      >
        {children}
      </main>

      {/* Mobile Bottom Tab Bar (64px height, hidden during login & active quizzes!) */}
      {!hideBottomNav && (
        <nav
          aria-label="التنقل السفلي"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 backdrop-blur-md pb-safe"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
            borderTop: '1px solid var(--border-hair)',
          }}
        >
          <div className="grid grid-cols-4 h-16 items-center px-1">
            {STUDENT_NAV.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className="min-h-[48px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
                  style={{
                    color: active ? 'var(--brand)' : 'var(--text-muted)',
                  }}
                >
                  <Icon className="w-5 h-5" />
                  <span
                    className="text-[11px] leading-none whitespace-nowrap"
                    style={{ fontWeight: active ? 700 : 500 }}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
