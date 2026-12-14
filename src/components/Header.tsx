import React from 'react';
import { Moon, Settings, Sun, AlertTriangle } from 'lucide-react';
import type { SyncStatus } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  syncStatus: SyncStatus;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  syncStatus,
  isDark,
  onToggleTheme,
  onOpenSettings,
}) => {
  const renderSyncIndicator = () => {
    if (syncStatus === 'offline') {
      return (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-orange-700 dark:text-orange-400 leading-snug"
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-orange-500 shrink-0"
          />
          <span>Офлайн-режим (збережено на пристрої)</span>
        </span>
      );
    }

    if (syncStatus === 'error') {
      return (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-rose-600 dark:text-rose-400 leading-snug"
        >
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>Помилка доступу</span>
        </span>
      );
    }

    if (syncStatus === 'pending') {
      return (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 leading-snug"
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-yellow-400 animate-pulse shrink-0"
          />
          <span>Очікує синхронізації...</span>
        </span>
      );
    }

    if (syncStatus === 'connecting') {
      return (
        <span
          role="status"
          aria-live="polite"
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-snug"
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full bg-indigo-400 animate-pulse shrink-0"
          />
          <span>Підключення...</span>
        </span>
      );
    }

    return (
      <span
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 leading-snug"
      >
        <span
          aria-hidden="true"
          className="h-2 w-2 rounded-full bg-emerald-500 shrink-0"
        />
        <span>Синхронізовано</span>
      </span>
    );
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white dark:bg-[#0b1120] border-b border-slate-200 dark:border-slate-800/80 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3">
      <div className="mx-auto max-w-[480px] px-4">
        <div className="min-h-[44px] flex items-center justify-between gap-2">
          <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight whitespace-nowrap truncate">
            Малятко
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => {
                triggerHaptic(15);
                onOpenSettings();
              }}
              aria-label="Налаштування вікна неспання"
              title="Налаштування"
              className="min-h-[42px] min-w-[42px] p-2.5 flex items-center justify-center rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-800 hover:text-slate-950 dark:bg-slate-800/90 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-100 dark:hover:text-white transition-all duration-150 active:scale-95 cursor-pointer"
            >
              <Settings className="w-5 h-5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(15);
                onToggleTheme();
              }}
              aria-label={isDark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
              title={isDark ? 'Світла тема' : 'Темна тема'}
              className="min-h-[42px] min-w-[42px] p-2.5 flex items-center justify-center rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-800 hover:text-slate-950 dark:bg-slate-800/90 dark:hover:bg-slate-700 dark:border-slate-700 dark:text-slate-100 dark:hover:text-white transition-all duration-150 active:scale-95 cursor-pointer"
            >
              {isDark ? (
                <Sun className="w-5 h-5" strokeWidth={1.75} />
              ) : (
                <Moon className="w-5 h-5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>

        <div className="mt-1 flex items-center min-h-[16px]">
          {renderSyncIndicator()}
        </div>
      </div>
    </header>
  );
};
