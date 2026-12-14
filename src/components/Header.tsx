import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Palette, Settings } from 'lucide-react';
import type { SyncStatus } from '../types';
import { triggerHaptic } from '../utils/haptics';
import {
  APP_THEMES,
  getThemeOption,
  type AppThemeId,
} from '../utils/theme';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  syncStatus: SyncStatus;
  theme: AppThemeId;
  onSelectTheme: (theme: AppThemeId) => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  syncStatus,
  theme,
  onSelectTheme,
  onOpenSettings,
}) => {
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const currentThemeOption = getThemeOption(theme);

  useEffect(() => {
    if (!isThemeMenuOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setIsThemeMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsThemeMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isThemeMenuOpen]);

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
    <header className="relative z-30 w-full theme-header border-b px-4 py-3 header-standalone-safe">
      <div className="mx-auto max-w-[480px]">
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
                setIsThemeMenuOpen(false);
                onOpenSettings();
              }}
              aria-label="Налаштування"
              title="Налаштування"
              className="min-h-[42px] min-w-[42px] p-2.5 flex items-center justify-center rounded-xl border theme-surface-interactive text-slate-800 hover:text-slate-950 dark:text-slate-100 dark:hover:text-white transition-all duration-150 active:scale-95 cursor-pointer"
            >
              <Settings className="w-5 h-5" strokeWidth={1.75} />
            </button>

            {/* Theme Palette Dropdown */}
            <div ref={menuContainerRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(12);
                  setIsThemeMenuOpen((prev) => !prev);
                }}
                aria-haspopup="menu"
                aria-expanded={isThemeMenuOpen}
                aria-label={`Тема оформлення: ${currentThemeOption.name}`}
                title={`Тема: ${currentThemeOption.name}`}
                className="relative min-h-[42px] min-w-[42px] p-2.5 flex items-center justify-center rounded-xl border theme-surface-interactive text-slate-800 hover:text-slate-950 dark:text-slate-100 dark:hover:text-white transition-all duration-150 active:scale-95 cursor-pointer"
              >
                <Palette className="w-5 h-5" strokeWidth={1.75} />
                <span
                  aria-hidden="true"
                  className="absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-[var(--theme-surface-subtle)]"
                  style={{ backgroundColor: currentThemeOption.accentColor }}
                />
              </button>

              {isThemeMenuOpen && (
                <div
                  role="menu"
                  aria-label="Вибір теми оформлення"
                  className="absolute right-0 mt-2 w-64 rounded-2xl theme-modal-card border shadow-2xl p-1.5 z-50 animate-fadeIn"
                >
                  <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Тема оформлення
                  </p>
                  <div className="space-y-0.5">
                    {APP_THEMES.map((option) => {
                      const isActive = option.id === theme;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={isActive}
                          onClick={() => {
                            triggerHaptic(12);
                            onSelectTheme(option.id);
                            setIsThemeMenuOpen(false);
                          }}
                          className={`w-full min-h-[44px] px-2.5 py-2 rounded-xl flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer ${
                            isActive
                              ? 'theme-nav-active border'
                              : 'border border-transparent hover:bg-slate-100 dark:hover:bg-white/5 text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              aria-hidden="true"
                              className="w-6 h-6 rounded-full shrink-0 border border-slate-400/40 overflow-hidden grid grid-cols-2 shadow-xs"
                              style={{ backgroundColor: option.bgColor }}
                            >
                              <span style={{ backgroundColor: option.bgColor }} />
                              <span style={{ backgroundColor: option.accentColor }} />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold leading-tight truncate">
                                {option.name}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate mt-0.5">
                                {option.subtitle}
                              </div>
                            </div>
                          </div>
                          {isActive && (
                            <Check
                              className="w-4 h-4 shrink-0"
                              strokeWidth={2.25}
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="mt-1 flex items-center min-h-[16px]">
          {renderSyncIndicator()}
        </div>
      </div>
    </header>
  );
};
