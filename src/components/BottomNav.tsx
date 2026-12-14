import React from 'react';
import { BarChart3, Home } from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';

export type AppTab = 'tracker' | 'stats';

interface BottomNavProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
}) => {
  const handleSelect = (tab: AppTab) => {
    if (tab !== activeTab) {
      triggerHaptic(15);
    }
    onChangeTab(tab);
  };

  return (
    <nav
      aria-label="Основна навігація"
      className="fixed bottom-0 left-0 right-0 z-30 bg-white/85 dark:bg-slate-900/80 backdrop-blur-md border-t border-slate-200/80 dark:border-white/10 shadow-[0_-6px_24px_-12px_rgba(15,23,42,0.12)] dark:shadow-[0_-10px_30px_-10px_rgba(2,6,23,0.65)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto max-w-[480px] px-4 h-14 grid grid-cols-2 gap-2 items-center">
        <button
          type="button"
          onClick={() => handleSelect('tracker')}
          aria-current={activeTab === 'tracker' ? 'page' : undefined}
          className={`min-h-[44px] rounded-2xl px-3 flex items-center justify-center gap-2 text-sm font-semibold transition-all duration-150 active:scale-95 whitespace-nowrap cursor-pointer ${
            activeTab === 'tracker'
              ? 'bg-indigo-50/90 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 border border-indigo-200/60 dark:border-white/10 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 border border-transparent'
          }`}
        >
          <Home className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Трекер</span>
        </button>

        <button
          type="button"
          onClick={() => handleSelect('stats')}
          aria-current={activeTab === 'stats' ? 'page' : undefined}
          className={`min-h-[44px] rounded-2xl px-3 flex items-center justify-center gap-2 text-sm font-semibold transition-all duration-150 active:scale-95 whitespace-nowrap cursor-pointer ${
            activeTab === 'stats'
              ? 'bg-indigo-50/90 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 border border-indigo-200/60 dark:border-white/10 shadow-xs'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 border border-transparent'
          }`}
        >
          <BarChart3 className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Статистика</span>
        </button>
      </div>
    </nav>
  );
};
