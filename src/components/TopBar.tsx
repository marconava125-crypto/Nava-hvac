import { Award, Home, MessageSquare, TrendingUp, User } from 'lucide-react';
import { AppView } from '../types/learning';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onStartNextLesson: () => void;
  nextLessonLabel: string;
  hideMobileTopBar?: boolean;
}

const NAV_ITEMS: {
  id: AppView;
  label: string;
  mobileLabel: string;
  icon: typeof Home;
}[] = [
  { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
  { id: 'progress', label: 'Progress', mobileLabel: 'Progress', icon: TrendingUp },
  { id: 'achievements', label: 'Achievements', mobileLabel: 'Logros', icon: Award },
  { id: 'coach', label: 'AI Coach', mobileLabel: 'AI Coach', icon: MessageSquare },
  { id: 'profile', label: 'Profile', mobileLabel: 'Profile', icon: User },
];

export function HvacHexLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 2.5L35 11.2V28.8L20 37.5L5 28.8V11.2L20 2.5Z"
        fill="#162B4D"
        stroke="#00D6C5"
        strokeWidth="2.4"
      />
      <path
        d="M20 9.5V30.5M10.9 14.75L29.1 25.25M29.1 14.75L10.9 25.25"
        stroke="#00D6C5"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M17.2 11.8L20 14.5L22.8 11.8M17.2 28.2L20 25.5L22.8 28.2"
        stroke="#38BDF8"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="20" r="3.1" fill="#168BFF" stroke="#FFFFFF" strokeWidth="1.4" />
    </svg>
  );
}

export function TopBar({
  activeView,
  onNavigate,
  onStartNextLesson,
  nextLessonLabel,
  hideMobileTopBar = false,
}: TopBarProps) {
  return (
    <>
      <header
        className={`${
          hideMobileTopBar ? 'hidden md:block' : 'block'
        } md:sticky md:top-0 z-30 bg-white/95 dark:bg-[#101D32]/95 backdrop-blur-md border-b border-slate-200 dark:border-[#244D68]/60 transition-colors`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          {/* Zone 1: Brand Emblem & Wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00D6C5] rounded-xl pr-1"
          >
            <HvacHexLogo className="w-8 h-8 shrink-0" />
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#101D32] dark:text-white">
              HVAC English <span className="text-[#168BFF] dark:text-[#00D6C5]">Pro</span>
            </span>
          </button>

          {/* Zone 2: 5 concise single-line navigation links (Desktop/Tablet) */}
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00D6C5] ${
                    isActive
                      ? 'text-[#168BFF] dark:text-[#00D6C5] border-[#168BFF] dark:border-[#00D6C5]'
                      : 'text-slate-600 dark:text-slate-300 border-transparent hover:text-[#101D32] dark:hover:text-white hover:border-slate-300 dark:hover:border-[#244D68]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onStartNextLesson}
              className="min-h-[42px] px-4 py-2 text-sm font-bold text-white dark:text-[#101D32] bg-[#168BFF] hover:bg-[#0D7AE6] dark:bg-[#00D6C5] dark:hover:bg-[#22EAD9] active:scale-[0.98] rounded-xl shadow-[0_6px_20px_rgba(22,139,255,0.28)] dark:shadow-[0_6px_20px_rgba(0,214,197,0.25)] transition-all whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00D6C5]"
            >
              {nextLessonLabel}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile-First Fixed Bottom Thumb Tab Bar (strictly <= 15% viewport height) */}
      <nav
        aria-label="Navegación móvil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#0D182A]/95 backdrop-blur-md border-t border-slate-200 dark:border-[#244D68]/70 grid grid-cols-5 items-center px-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'text-[#168BFF] dark:text-[#00D6C5] font-bold'
                  : 'text-slate-500 dark:text-slate-400 hover:text-[#101D32] dark:hover:text-white'
              }`}
            >
              <Icon
                className={`w-5 h-5 ${
                  isActive ? 'stroke-[2.3]' : 'stroke-[1.75]'
                }`}
                aria-hidden="true"
              />
              <span className="text-[11px] font-medium leading-none">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
