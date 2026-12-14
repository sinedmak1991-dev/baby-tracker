import React from 'react';
import { BarChart3, HeartPulse, Home } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

export type AppTab = 'tracker' | 'stats' | 'medical';

interface BottomNavProps {
  activeTab: AppTab;
  hasUrgentVisit?: boolean;
  onChangeTab: (tab: AppTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  hasUrgentVisit = false,
  onChangeTab,
}) => {
  const handleSelect = (tab: AppTab) => {
    if (tab !== activeTab) {
      triggerHaptic(10);
    }
    onChangeTab(tab);
  };

  return (
    <nav
      aria-label="Основна навігація"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 right-4 z-40 max-w-md mx-auto rounded-full backdrop-blur-xl theme-floating-dock border p-1.5 shadow-2xl"
    >
      <div className="grid grid-cols-3 gap-1 items-center">
        <button
          type="button"
          onClick={() => handleSelect('tracker')}
          aria-current={activeTab === 'tracker' ? 'page' : undefined}
          className={`min-h-[46px] rounded-full px-2.5 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-all duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer ${
            activeTab === 'tracker'
              ? 'theme-nav-active border shadow-xs'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 border border-transparent'
          }`}
        >
          <Home className="w-[17px] h-[17px] shrink-0" strokeWidth={1.9} aria-hidden="true" />
          <span>Трекер</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelect('stats')}
          aria-current={activeTab === 'stats' ? 'page' : undefined}
          className={`min-h-[46px] rounded-full px-2.5 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-all duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer ${
            activeTab === 'stats'
              ? 'theme-nav-active border shadow-xs'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 border border-transparent'
          }`}
        >
          <BarChart3 className="w-[17px] h-[17px] shrink-0" strokeWidth={1.9} aria-hidden="true" />
          <span>Статистика</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelect('medical')}
          aria-current={activeTab === 'medical' ? 'page' : undefined}
          className={`relative min-h-[46px] rounded-full px-2.5 flex items-center justify-center gap-1.5 text-xs sm:text-sm font-semibold transition-all duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer ${
            activeTab === 'medical'
              ? 'theme-nav-active border shadow-xs'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 border border-transparent'
          }`}
        >
          <span className="relative inline-flex shrink-0">
            <HeartPulse className="w-[17px] h-[17px]" strokeWidth={1.9} aria-hidden="true" />
            {hasUrgentVisit && activeTab !== 'medical' && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-indigo-500 ring-2 ring-[var(--theme-card-solid)]"
              />
            )}
          </span>
          <span>Медкарта</span>
        </button>
      </div>
    </nav>
  );
};
