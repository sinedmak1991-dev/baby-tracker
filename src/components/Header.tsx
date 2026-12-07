import React from 'react';
import { Moon, Settings, Sun, WifiOff, AlertTriangle } from 'lucide-react';
import type { SyncStatus } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  syncStatus: SyncStatus;
  isOnline: boolean;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  syncStatus,
  isOnline,
  isDark,
  onToggleTheme,
  onOpenSettings,
}) => {
  const renderSyncIndicator = () => {
    if (!isOnline) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 whitespace-nowrap leading-none">
          <WifiOff className="w-3 h-3 shrink-0" />
          <span>Офлайн · кеш</span>
        </span>
      );
    }

    if (syncStatus === 'error') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 whitespace-nowrap leading-none">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>Помилка доступу</span>
        </span>
      );
    }

    if (syncStatus === 'connecting') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap leading-none">
          <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse shrink-0" />
          <span>Підключення...</span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap leading-none">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
        <span>Синхронізовано</span>
      </span>
    );
  };

  return (
    <header className="sticky top-0 z-30 pt-safe bg-[#f4f6fa]/90 dark:bg-[#0b1120]/90 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800/80">
      <div className="mx-auto max-w-[480px] px-4 h-14 flex items-center justify-between gap-2">
        <div className="flex flex-col justify-center min-w-0">
          <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap truncate">
            Малятко
          </h1>
          <div className="mt-0.5">{renderSyncIndicator()}</div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Налаштування вікна неспання"
            title="Налаштування"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800 active:scale-[0.94] transition cursor-pointer"
          >
            <Settings className="w-[19px] h-[19px]" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
            title={isDark ? 'Світла тема' : 'Темна тема'}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800 active:scale-[0.94] transition cursor-pointer"
          >
            {isDark ? <Sun className="w-[19px] h-[19px]" /> : <Moon className="w-[19px] h-[19px]" />}
          </button>
        </div>
      </div>
    </header>
  );
};
