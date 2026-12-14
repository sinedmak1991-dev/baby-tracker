import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Download, FileText, Palette, X } from 'lucide-react';
import { pluralizeUk } from '../utils/analytics';
import { formatDateTimeUk } from '../utils/export';
import { triggerHaptic } from '../utils/haptics';
import { APP_THEMES, type AppThemeId } from '../utils/theme';

interface SettingsModalProps {
  isOpen: boolean;
  theme: AppThemeId;
  wakeWindowMinutes: number;
  totalEventsCount: number;
  lastBackupAt: number | null;
  isSaving: boolean;
  onClose: () => void;
  onSelectTheme: (theme: AppThemeId) => void;
  onSave: (minutes: number) => void;
  onOpenPediatricianReport: () => void;
  onDownloadJsonBackup: () => void;
}

const PRESET_MINUTES = [60, 75, 90, 120];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  theme,
  wakeWindowMinutes,
  totalEventsCount,
  lastBackupAt,
  isSaving,
  onClose,
  onSelectTheme,
  onSave,
  onOpenPediatricianReport,
  onDownloadJsonBackup,
}) => {
  const [selected, setSelected] = useState<number>(wakeWindowMinutes);
  const [customValue, setCustomValue] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    if (PRESET_MINUTES.includes(wakeWindowMinutes)) {
      setSelected(wakeWindowMinutes);
      setCustomValue('');
    } else {
      setSelected(wakeWindowMinutes);
      setCustomValue(String(wakeWindowMinutes));
    }
    setError(null);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, wakeWindowMinutes]);

  if (!isOpen) return null;

  const activeMinutes =
    customValue.trim() !== '' ? Number(customValue) : selected;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(activeMinutes) || activeMinutes < 15 || activeMinutes > 360) {
      setError('Вкажіть значення від 15 до 360 хвилин');
      return;
    }
    setError(null);
    onSave(Math.round(activeMinutes));
  };

  const recordsWord = pluralizeUk(totalEventsCount, 'запис', 'записи', 'записів');

  return createPortal(
    <div
      className="no-print fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-sm p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] flex items-start sm:items-center justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="w-full max-w-[440px] max-h-[90dvh] flex flex-col overflow-hidden my-auto rounded-3xl theme-modal-card border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 sticky top-0 z-20 theme-modal-header border-b px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <h3
            id="settings-modal-title"
            className="text-lg font-semibold text-slate-900 dark:text-white"
          >
            Налаштування
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="min-h-[40px] min-w-[40px] p-2.5 flex items-center justify-center rounded-xl theme-surface-interactive border text-slate-700 dark:text-slate-200 active:scale-95 transition shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {/* Theme Selector Section */}
          <div className="mb-5 pb-5 border-b border-slate-200/80 dark:border-slate-700/60">
            <div className="flex items-center gap-1.5 mb-2.5">
              <Palette
                className="w-4 h-4 text-[var(--theme-accent-text)] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Тема оформлення
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {APP_THEMES.map((option) => {
                const isSelected = option.id === theme;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      triggerHaptic(12);
                      onSelectTheme(option.id);
                    }}
                    className={`relative rounded-2xl p-2.5 border text-left transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                      isSelected
                        ? 'theme-nav-active shadow-xs'
                        : 'theme-surface-interactive text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {/* Visual mini-preview strip */}
                    <div
                      className="h-9 rounded-xl p-1.5 mb-2 border border-black/10 dark:border-white/10 flex items-center justify-between gap-1.5 overflow-hidden"
                      style={{ backgroundColor: option.bgColor }}
                      aria-hidden="true"
                    >
                      <div
                        className="flex-1 h-full rounded-lg px-2 flex items-center gap-1.5 border border-black/5 dark:border-white/10"
                        style={{ backgroundColor: option.cardColor }}
                      >
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: option.accentColor }}
                        />
                        {option.secondaryAccentColor ? (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: option.secondaryAccentColor }}
                          />
                        ) : (
                          <span
                            className="h-1.5 flex-1 rounded-full opacity-35"
                            style={{
                              backgroundColor: option.isDark ? '#ffffff' : '#0f172a',
                            }}
                          />
                        )}
                      </div>
                      <span
                        className="w-3.5 h-full rounded-md shrink-0"
                        style={{ backgroundColor: option.accentColor }}
                      />
                    </div>

                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <p className="text-xs font-bold leading-tight text-slate-900 dark:text-slate-100">
                          {option.name}
                        </p>
                        <p className="text-[10px] leading-snug mt-0.5 text-slate-500 dark:text-slate-400 break-words whitespace-normal">
                          {option.subtitle}
                        </p>
                      </div>
                      {isSelected && (
                        <span
                          aria-hidden="true"
                          className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                          style={{
                            backgroundColor: option.accentColor,
                            color: option.id === 'oled' ? '#09090b' : '#ffffff',
                          }}
                        >
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
            За 10 хвилин до завершення норми вікна неспання додаток підсвітить таймер бурштиновим кольором і нагадає підготуватися до сну.
          </p>

          <form onSubmit={handleSubmit}>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2.5">
              Норма вікна неспання
            </p>

            <div className="grid grid-cols-4 gap-2">
              {PRESET_MINUTES.map((mins) => {
                const isSelected = customValue.trim() === '' && selected === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      setSelected(mins);
                      setCustomValue('');
                      setError(null);
                    }}
                    className={`min-h-[48px] rounded-2xl text-sm font-bold tabular-nums border active:scale-[0.96] transition cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 border-amber-400 text-[#09090b]'
                        : 'theme-surface-interactive text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {mins} хв
                  </button>
                );
              })}
            </div>

            <div className="mt-4">
              <label
                htmlFor="custom-wake-window"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
              >
                Або власна тривалість (у хвилинах)
              </label>
              <div className="relative">
                <input
                  id="custom-wake-window"
                  type="number"
                  inputMode="numeric"
                  min={15}
                  max={360}
                  step={5}
                  placeholder="Наприклад, 105"
                  value={customValue}
                  onChange={(e) => {
                    setCustomValue(e.target.value);
                    setError(null);
                  }}
                  className="w-full min-h-[48px] rounded-2xl theme-input border px-4 pr-12 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 tabular-nums"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500 dark:text-slate-400">
                  хв
                </span>
              </div>
              {error && (
                <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {error}
                </p>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[48px] rounded-2xl theme-btn-primary text-sm font-bold active:scale-[0.98] transition disabled:opacity-60 tabular-nums cursor-pointer"
              >
                Зберегти · {Number.isFinite(activeMinutes) && activeMinutes > 0 ? Math.round(activeMinutes) : '—'} хв
              </button>
            </div>
          </form>

          {/* Export & Backup Section */}
          <div className="mt-5 pt-5 border-t border-slate-200/80 dark:border-slate-700/60 space-y-2.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Експорт та резервна копія
            </p>

            <button
              type="button"
              onClick={onOpenPediatricianReport}
              className="w-full min-h-[50px] px-4 rounded-2xl theme-surface-interactive border text-slate-900 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[var(--theme-accent-text)] shrink-0" strokeWidth={1.75} />
              <span>Звіт для педіатра (PDF)</span>
            </button>

            <button
              type="button"
              onClick={onDownloadJsonBackup}
              className="w-full min-h-[50px] px-4 rounded-2xl theme-surface-interactive border text-slate-900 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
            >
              <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={1.75} />
              <span>Резервна копія даних (JSON)</span>
            </button>

            <div className="rounded-2xl theme-surface border px-3.5 py-2.5 text-[11px] text-slate-600 dark:text-slate-400 flex flex-col gap-0.5 tabular-nums">
              <div>
                У базі доступно:{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {totalEventsCount} {recordsWord}
                </span>
              </div>
              <div>
                Останній бекап:{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {lastBackupAt ? formatDateTimeUk(lastBackupAt) : 'ще не створювався'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
