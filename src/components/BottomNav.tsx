import React from 'react';

export type AppTab = 'tracker' | 'stats';

interface BottomNavProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onChangeTab,
}) => {
  return (
    <nav
      aria-label="Основна навігація"
      className="fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0b1120]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/80"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="mx-auto max-w-[480px] px-4 h-14 grid grid-cols-2 gap-2 items-center">
        <button
          type="button"
          onClick={() => onChangeTab('tracker')}
          aria-current={activeTab === 'tracker' ? 'page' : undefined}
          className={`min-h-[44px] rounded-2xl px-3 flex items-center justify-center gap-2 text-sm font-semibold transition active:scale-[0.97] whitespace-nowrap cursor-pointer ${
            activeTab === 'tracker'
              ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <span aria-hidden="true" className="text-base leading-none">
            🏠
          </span>
          <span>Трекер</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('stats')}
          aria-current={activeTab === 'stats' ? 'page' : undefined}
          className={`min-h-[44px] rounded-2xl px-3 flex items-center justify-center gap-2 text-sm font-semibold transition active:scale-[0.97] whitespace-nowrap cursor-pointer ${
            activeTab === 'stats'
              ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <span aria-hidden="true" className="text-base leading-none">
            📊
          </span>
          <span>Статистика</span>
        </button>
      </div>
    </nav>
  );
};
