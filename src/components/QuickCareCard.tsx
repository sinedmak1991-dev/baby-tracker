import React, { useEffect, useRef, useState } from 'react';
import {
  Bath,
  CalendarPlus,
  CircleDot,
  Droplet,
  Droplets,
  FileText,
  Pill,
  TestTube2,
  Thermometer,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import type { EventType } from '../types';
import { triggerHaptic } from '../utils/haptics';

export type InstantCareType = Extract<
  EventType,
  'diaper_wet' | 'diaper_dirty' | 'spit_up' | 'bath'
>;

type ActivePanel = 'vitamins' | 'medicine' | 'temperature' | 'note' | null;

interface QuickCareCardProps {
  isSaving: boolean;
  onLogCare: (type: InstantCareType) => void;
  onSaveVitamins: (details?: string) => Promise<boolean>;
  onSaveMedicine: (details?: string) => Promise<boolean>;
  onSaveTemperature: (temperatureC?: number) => Promise<boolean>;
  onSaveNote: (noteText: string) => Promise<boolean>;
  onOpenLabTest: () => void;
  onOpenPlannedVisit: () => void;
}

interface CareButtonItem {
  key: string;
  Icon: LucideIcon;
  badgeClass: string;
  title: string;
  subtitle?: string;
  isActive?: boolean;
  onClick: () => void;
}

const TEMP_PRESETS = ['36.6', '36.8', '37.0', '37.2', '37.5', '38.0'];

export const QuickCareCard: React.FC<QuickCareCardProps> = ({
  isSaving,
  onLogCare,
  onSaveVitamins,
  onSaveMedicine,
  onSaveTemperature,
  onSaveNote,
  onOpenLabTest,
  onOpenPlannedVisit,
}) => {
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [vitaminsText, setVitaminsText] = useState('');
  const [medicineText, setMedicineText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [tempText, setTempText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const vitaminsInputRef = useRef<HTMLInputElement | null>(null);
  const medicineInputRef = useRef<HTMLInputElement | null>(null);
  const noteInputRef = useRef<HTMLInputElement | null>(null);
  const tempInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!activePanel) return;

    const focusTimer = window.setTimeout(() => {
      if (activePanel === 'vitamins') {
        vitaminsInputRef.current?.focus();
      } else if (activePanel === 'medicine') {
        medicineInputRef.current?.focus();
      } else if (activePanel === 'note') {
        noteInputRef.current?.focus();
      } else {
        tempInputRef.current?.focus();
      }
      panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);

    return () => window.clearTimeout(focusTimer);
  }, [activePanel]);

  const closePanel = () => {
    setActivePanel(null);
    setVitaminsText('');
    setMedicineText('');
    setNoteText('');
    setTempText('');
    setError(null);
  };

  const togglePanel = (panel: Exclude<ActivePanel, null>) => {
    setError(null);
    if (activePanel === panel) {
      closePanel();
    } else {
      setVitaminsText('');
      setMedicineText('');
      setNoteText('');
      setTempText('');
      setActivePanel(panel);
    }
  };

  const handleVitaminsSave = async () => {
    if (isSaving) return;
    setError(null);
    const trimmed = vitaminsText.trim();
    const ok = await onSaveVitamins(trimmed || undefined);
    if (ok) {
      closePanel();
    }
  };

  const handleMedicineSave = async () => {
    if (isSaving) return;
    setError(null);
    const trimmed = medicineText.trim();
    const ok = await onSaveMedicine(trimmed || undefined);
    if (ok) {
      closePanel();
    }
  };

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed) {
      setError('Напишіть текст нотатки');
      noteInputRef.current?.focus();
      return;
    }
    setError(null);
    const ok = await onSaveNote(trimmed);
    if (ok) {
      closePanel();
    }
  };

  const handleTempSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = tempText.trim().replace(',', '.');

    if (normalized === '') {
      setError(null);
      const ok = await onSaveTemperature(undefined);
      if (ok) {
        closePanel();
      }
      return;
    }

    const parsed = Number(normalized);
    if (!Number.isFinite(parsed) || parsed < 34 || parsed > 42.5) {
      setError('Введіть число від 34.0 до 42.5 °C або залиште порожнім');
      tempInputRef.current?.focus();
      return;
    }

    setError(null);
    const ok = await onSaveTemperature(Math.round(parsed * 10) / 10);
    if (ok) {
      closePanel();
    }
  };

  const buttons: CareButtonItem[] = [
    {
      key: 'diaper_wet',
      Icon: Droplet,
      badgeClass: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
      title: 'Підгузок',
      subtitle: 'мокрий',
      onClick: () => {
        if (activePanel) closePanel();
        onLogCare('diaper_wet');
      },
    },
    {
      key: 'diaper_dirty',
      Icon: CircleDot,
      badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
      title: 'Підгузок',
      subtitle: 'брудний',
      onClick: () => {
        if (activePanel) closePanel();
        onLogCare('diaper_dirty');
      },
    },
    {
      key: 'vitamin_d',
      Icon: Droplets,
      badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
      title: 'Вітаміни',
      isActive: activePanel === 'vitamins',
      onClick: () => togglePanel('vitamins'),
    },
    {
      key: 'medicine',
      Icon: Pill,
      badgeClass: 'bg-rose-500/15 text-rose-600 dark:text-rose-400',
      title: 'Ліки',
      isActive: activePanel === 'medicine',
      onClick: () => togglePanel('medicine'),
    },
    {
      key: 'spit_up',
      Icon: Waves,
      badgeClass: 'bg-purple-500/15 text-purple-600 dark:text-purple-400',
      title: 'Зригування',
      onClick: () => {
        if (activePanel) closePanel();
        onLogCare('spit_up');
      },
    },
    {
      key: 'bath',
      Icon: Bath,
      badgeClass: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
      title: 'Купання',
      onClick: () => {
        if (activePanel) closePanel();
        onLogCare('bath');
      },
    },
    {
      key: 'temperature',
      Icon: Thermometer,
      badgeClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-400',
      title: 'Температура',
      isActive: activePanel === 'temperature',
      onClick: () => togglePanel('temperature'),
    },
    {
      key: 'note',
      Icon: FileText,
      badgeClass: 'bg-slate-500/15 dark:bg-slate-500/20 text-slate-600 dark:text-slate-300',
      title: 'Нотатка',
      isActive: activePanel === 'note',
      onClick: () => togglePanel('note'),
    },
  ];

  return (
    <section
      aria-label="Швидкий догляд"
      className="rounded-3xl theme-card border p-4 sm:p-5"
    >
      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3.5">
        Швидкий догляд
      </h2>

      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {buttons.map((btn) => {
          const IconComponent = btn.Icon;
          return (
            <button
              key={btn.key}
              type="button"
              disabled={isSaving}
              aria-expanded={btn.isActive !== undefined ? btn.isActive : undefined}
              onClick={() => {
                triggerHaptic(15);
                btn.onClick();
              }}
              className={`min-h-[84px] rounded-2xl px-1 py-2.5 flex flex-col items-center justify-center gap-1.5 border transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer ${
                btn.isActive
                  ? 'theme-nav-active shadow-xs'
                  : 'theme-surface-interactive text-slate-900 dark:text-slate-100'
              }`}
            >
              <span
                aria-hidden="true"
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${btn.badgeClass}`}
              >
                <IconComponent className="w-[18px] h-[18px]" strokeWidth={1.75} />
              </span>
              <span className="text-[11px] sm:text-xs font-semibold leading-tight text-center tracking-[-0.01em] max-w-full px-0.5">
                {btn.title}
              </span>
              {btn.subtitle && (
                <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-none text-center">
                  {btn.subtitle}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Secondary medical quick actions: Lab Tests & Planned Visits */}
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={isSaving}
          onClick={() => {
            triggerHaptic(15);
            if (activePanel) closePanel();
            onOpenLabTest();
          }}
          className="min-h-[56px] rounded-2xl px-3 py-2.5 flex items-center gap-2.5 border theme-surface-interactive text-slate-900 dark:text-slate-100 transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer text-left"
        >
          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0"
          >
            <TestTube2 className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <span className="block text-xs sm:text-[13px] font-semibold leading-tight truncate">
              Аналізи
            </span>
            <span className="block text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 leading-snug truncate">
              Результат і фото
            </span>
          </div>
        </button>

        <button
          type="button"
          disabled={isSaving}
          onClick={() => {
            triggerHaptic(15);
            if (activePanel) closePanel();
            onOpenPlannedVisit();
          }}
          className="min-h-[56px] rounded-2xl px-3 py-2.5 flex items-center gap-2.5 border theme-surface-interactive text-slate-900 dark:text-slate-100 transition-all duration-150 active:scale-[0.98] disabled:opacity-60 cursor-pointer text-left"
        >
          <span
            aria-hidden="true"
            className="w-9 h-9 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0"
          >
            <CalendarPlus className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <span className="block text-xs sm:text-[13px] font-semibold leading-tight truncate">
              Візит / План
            </span>
            <span className="block text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 leading-snug truncate">
              Лікар, щеплення
            </span>
          </div>
        </button>
      </div>

      {/* Inline expandable panel for Vitamins */}
      {activePanel === 'vitamins' && (
        <div
          ref={panelRef}
          className="mt-3.5 pt-3.5 border-t border-slate-200/80 dark:border-slate-700/60 animate-fadeIn"
        >
          <div className="space-y-3">
            <label
              htmlFor="inline-vitamins-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              <Droplets className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Вітаміни</span>
            </label>
            <input
              ref={vitaminsInputRef}
              id="inline-vitamins-input"
              type="text"
              autoFocus
              enterKeyHint="done"
              maxLength={200}
              placeholder="Які вітаміни та дозування? (напр., Вітамін D3 1000 МО)"
              value={vitaminsText}
              onChange={(e) => {
                setVitaminsText(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleVitaminsSave();
                }
              }}
              className="w-full min-h-[48px] rounded-2xl theme-input border px-4 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  triggerHaptic(15);
                  handleVitaminsSave();
                }}
                className="min-h-[48px] rounded-2xl theme-btn-primary text-sm font-bold transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                Зберегти
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  triggerHaptic(10);
                  closePanel();
                }}
                className="min-h-[48px] rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-sm font-semibold transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                Скасувати
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline expandable panel for Medicine */}
      {activePanel === 'medicine' && (
        <div
          ref={panelRef}
          className="mt-3.5 pt-3.5 border-t border-slate-200/80 dark:border-slate-700/60 animate-fadeIn"
        >
          <div className="space-y-3">
            <label
              htmlFor="inline-medicine-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              <Pill className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Ліки</span>
            </label>
            <input
              ref={medicineInputRef}
              id="inline-medicine-input"
              type="text"
              autoFocus
              enterKeyHint="done"
              maxLength={200}
              placeholder="Які ліки та дозування? (напр., Еспумізан 25 кр.)"
              value={medicineText}
              onChange={(e) => {
                setMedicineText(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleMedicineSave();
                }
              }}
              className="w-full min-h-[48px] rounded-2xl theme-input border px-4 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  triggerHaptic(15);
                  handleMedicineSave();
                }}
                className="min-h-[48px] rounded-2xl theme-btn-primary text-sm font-bold transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                Зберегти
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  triggerHaptic(10);
                  closePanel();
                }}
                className="min-h-[48px] rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-sm font-semibold transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                Скасувати
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline expandable panel for Note */}
      {activePanel === 'note' && (
        <div
          ref={panelRef}
          className="mt-3.5 pt-3.5 border-t border-slate-200/80 dark:border-slate-700/60 animate-fadeIn"
        >
          <form onSubmit={handleNoteSubmit} className="space-y-3">
            <label
              htmlFor="inline-note-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              <FileText className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Нова нотатка</span>
            </label>
            <input
              ref={noteInputRef}
              id="inline-note-input"
              type="text"
              autoFocus
              enterKeyHint="done"
              maxLength={300}
              placeholder="Напишіть коментар..."
              value={noteText}
              onChange={(e) => {
                setNoteText(e.target.value);
                setError(null);
              }}
              className="w-full min-h-[48px] rounded-2xl theme-input border px-4 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
            />
            {error && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="submit"
                disabled={isSaving}
                onClick={() => triggerHaptic(15)}
                className="min-h-[48px] rounded-2xl theme-btn-primary text-sm font-bold transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                Зберегти
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  triggerHaptic(10);
                  closePanel();
                }}
                className="min-h-[48px] rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-sm font-semibold transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                Скасувати
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Inline expandable panel for Temperature */}
      {activePanel === 'temperature' && (
        <div
          ref={panelRef}
          className="mt-3.5 pt-3.5 border-t border-slate-200/80 dark:border-slate-700/60 animate-fadeIn"
        >
          <form onSubmit={handleTempSubmit} className="space-y-3">
            <label
              htmlFor="inline-temp-input"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              <Thermometer className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>Температура (°C, можна залишити порожнім)</span>
            </label>

            <div className="grid grid-cols-6 gap-1.5">
              {TEMP_PRESETS.map((preset) => {
                const isSelected = tempText.trim().replace(',', '.') === preset;
                const isHigh = Number(preset) >= 37.5;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      setTempText(preset);
                      setError(null);
                    }}
                    className={`min-h-[40px] rounded-xl text-xs font-bold tabular-nums border transition-all duration-150 active:scale-95 cursor-pointer ${
                      isSelected
                        ? isHigh
                          ? 'bg-rose-500 border-rose-500 text-white'
                          : 'theme-btn-primary border-transparent'
                        : 'theme-surface-interactive text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>

            <div className="relative">
              <input
                ref={tempInputRef}
                id="inline-temp-input"
                type="text"
                inputMode="decimal"
                autoFocus
                enterKeyHint="done"
                placeholder="Наприклад, 36.6"
                value={tempText}
                onChange={(e) => {
                  setTempText(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[48px] rounded-2xl theme-input border px-4 pr-12 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] tabular-nums"
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500 dark:text-slate-400">
                °C
              </span>
            </div>

            {error && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="submit"
                disabled={isSaving}
                onClick={() => triggerHaptic(15)}
                className="min-h-[48px] rounded-2xl theme-btn-primary text-sm font-bold transition-all duration-150 active:scale-95 disabled:opacity-60 tabular-nums cursor-pointer"
              >
                {tempText.trim() !== ''
                  ? `Зберегти · ${tempText.trim().replace(',', '.')}°`
                  : 'Зберегти'}
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  triggerHaptic(10);
                  closePanel();
                }}
                className="min-h-[48px] rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-sm font-semibold transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
              >
                Скасувати
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
