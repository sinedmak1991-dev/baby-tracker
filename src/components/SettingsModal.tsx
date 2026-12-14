import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Baby, Check, Download, FileText, Palette, X } from 'lucide-react';
import { pluralizeUk } from '../utils/analytics';
import {
  calculateBabyAge,
  getWakeWindowHintForAge,
  isValidBirthDateIso,
} from '../utils/babyAge';
import { formatDateTimeUk, formatIsoDateLocal } from '../utils/export';
import { triggerHaptic } from '../utils/haptics';
import { APP_THEMES, type AppThemeId } from '../utils/theme';

interface SettingsModalProps {
  isOpen: boolean;
  theme: AppThemeId;
  wakeWindowMinutes: number;
  birthDate: string | null;
  totalEventsCount: number;
  lastBackupAt: number | null;
  isSaving: boolean;
  onClose: () => void;
  onSelectTheme: (theme: AppThemeId) => void;
  onSave: (minutes: number, birthDate: string | null) => void;
  onOpenPediatricianReport: () => void;
  onDownloadJsonBackup: () => void;
}

const PRESET_MINUTES = [60, 75, 90, 120];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  theme,
  wakeWindowMinutes,
  birthDate,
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
  const [birthDateInput, setBirthDateInput] = useState<string>(birthDate ?? '');
  const [birthDateError, setBirthDateError] = useState<string | null>(null);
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
    setBirthDateInput(birthDate ?? '');
    setBirthDateError(null);
    setError(null);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, wakeWindowMinutes, birthDate]);

  if (!isOpen) return null;

  const activeMinutes =
    customValue.trim() !== '' ? Number(customValue) : selected;
  const maxDateIso = formatIsoDateLocal(Date.now());
  const trimmedBirthDate = birthDateInput.trim();
  const draftAgeInfo =
    trimmedBirthDate && isValidBirthDateIso(trimmedBirthDate)
      ? calculateBabyAge(trimmedBirthDate)
      : null;
  const draftWakeHint =
    trimmedBirthDate && isValidBirthDateIso(trimmedBirthDate)
      ? getWakeWindowHintForAge(trimmedBirthDate)
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmedBirthDate !== '' && !isValidBirthDateIso(trimmedBirthDate)) {
      setBirthDateError('Вкажіть коректну дату народження (не пізніше сьогодні)');
      return;
    }
    if (!Number.isFinite(activeMinutes) || activeMinutes < 15 || activeMinutes > 360) {
      setError('Вкажіть значення від 15 до 360 хвилин');
      return;
    }
    setBirthDateError(null);
    setError(null);
    onSave(Math.round(activeMinutes), trimmedBirthDate || null);
  };

  const recordsWord = pluralizeUk(totalEventsCount, 'запис', 'записи', 'записів');

  return createPortal(
    <div
      className="no-print fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-overlay-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="w-full max-w-[460px] max-h-[90dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl theme-modal-card border-t border-x sm:border shadow-2xl animate-slide-up pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 sticky top-0 z-20 theme-modal-header border-b">
          <div className="pt-2.5 pb-0.5 flex justify-center" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-slate-400/40 dark:bg-white/20" />
          </div>
          <div className="px-4 sm:px-5 pt-1.5 pb-3.5 flex items-center justify-between gap-3">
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
              className="min-h-[40px] min-w-[40px] p-2.5 flex items-center justify-center rounded-xl theme-surface-interactive border text-slate-700 dark:text-slate-200 active:scale-[0.96] transition-all duration-150 shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
          {/* Theme Selector Section */}
          <div className="mb-5 pb-5 border-b border-slate-200/60 dark:border-white/[0.08]">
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
                      triggerHaptic(10);
                      onSelectTheme(option.id);
                    }}
                    className={`relative rounded-2xl p-2.5 border text-left transition-all duration-150 active:scale-[0.96] cursor-pointer ${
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

          <form onSubmit={handleSubmit}>
            {/* Baby Profile Section */}
            <div className="mb-5 pb-5 border-b border-slate-200/60 dark:border-white/[0.08]">
              <div className="flex items-center gap-1.5 mb-2.5">
                <Baby
                  className="w-4 h-4 text-[var(--theme-accent-text)] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Профіль малюка
                </p>
              </div>

              <label
                htmlFor="baby-birth-date"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
              >
                Дата народження дитини
              </label>

              <div className="flex items-center gap-2">
                <input
                  id="baby-birth-date"
                  type="date"
                  max={maxDateIso}
                  value={birthDateInput}
                  onChange={(e) => {
                    setBirthDateInput(e.target.value);
                    setBirthDateError(null);
                  }}
                  className="flex-1 min-w-0 min-h-[48px] rounded-2xl theme-input border px-3.5 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-400 tabular-nums"
                />
                {birthDateInput !== '' && (
                  <button
                    type="button"
                    onClick={() => {
                      setBirthDateInput('');
                      setBirthDateError(null);
                    }}
                    aria-label="Очистити дату народження"
                    title="Очистити дату"
                    className="min-h-[48px] min-w-[44px] px-2.5 flex items-center justify-center rounded-2xl theme-surface-interactive border text-slate-600 dark:text-slate-300 active:scale-95 transition shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" strokeWidth={1.75} />
                  </button>
                )}
              </div>

              {birthDateError && (
                <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {birthDateError}
                </p>
              )}

              {draftAgeInfo && draftWakeHint && (
                <div className="mt-2.5 rounded-2xl theme-surface border px-3.5 py-2.5 text-xs space-y-1">
                  <div className="text-slate-600 dark:text-slate-300">
                    Вік малюка:{' '}
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {draftAgeInfo.shortLabel}
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 leading-snug">
                    Орієнтовна норма неспання ({draftWakeHint.ageRangeLabel}):{' '}
                    <span className="font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                      {draftWakeHint.rangeText}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Це довідковий орієнтир — нижче ви можете встановити будь-яку власну норму.
                  </p>
                </div>
              )}
            </div>

            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Норма вікна неспання
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-3">
              За 10 хвилин до завершення норми вікна неспання додаток підсвітить таймер бурштиновим кольором і нагадає підготуватися до сну.
            </p>

            <div className="grid grid-cols-4 gap-2">
              {PRESET_MINUTES.map((mins) => {
                const isSelected = customValue.trim() === '' && selected === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      setSelected(mins);
                      setCustomValue('');
                      setError(null);
                    }}
                    className={`min-h-[48px] rounded-2xl text-sm font-bold tabular-nums border active:scale-[0.96] transition-all duration-150 cursor-pointer ${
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
                className="min-h-[48px] rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-sm font-semibold active:scale-[0.96] transition-all duration-150 cursor-pointer"
              >
                Скасувати
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="min-h-[48px] rounded-2xl theme-btn-primary text-sm font-bold active:scale-[0.96] transition-all duration-150 disabled:opacity-60 tabular-nums cursor-pointer"
              >
                Зберегти · {Number.isFinite(activeMinutes) && activeMinutes > 0 ? Math.round(activeMinutes) : '—'} хв
              </button>
            </div>
          </form>

          {/* Export & Backup Section */}
          <div className="mt-5 pt-5 border-t border-slate-200/60 dark:border-white/[0.08] space-y-2.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Експорт та резервна копія
            </p>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                onOpenPediatricianReport();
              }}
              className="w-full min-h-[50px] px-4 rounded-2xl theme-surface-interactive border text-slate-900 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.96] transition-all duration-150 cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[var(--theme-accent-text)] shrink-0" strokeWidth={1.75} />
              <span>Звіт для педіатра (PDF)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                onDownloadJsonBackup();
              }}
              className="w-full min-h-[50px] px-4 rounded-2xl theme-surface-interactive border text-slate-900 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.96] transition-all duration-150 cursor-pointer"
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
