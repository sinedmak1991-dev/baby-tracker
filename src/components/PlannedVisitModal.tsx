import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  CalendarClock,
  Stethoscope,
  Syringe,
  TestTube2,
  X,
} from 'lucide-react';
import type { PlannedVisit, PlannedVisitCategory } from '../types';
import { addDaysLocal } from '../utils/analytics';
import { PLANNED_VISIT_CATEGORIES } from '../utils/calendar';
import { formatIsoDateLocal } from '../utils/export';
import { triggerHaptic } from '../utils/haptics';
import { getStartOfDay, pad2 } from '../utils/time';

export interface PlannedVisitPayload {
  category: PlannedVisitCategory;
  title: string;
  scheduledAt: number;
}

interface PlannedVisitModalProps {
  isOpen: boolean;
  editingVisit?: PlannedVisit | null;
  prefill?: Partial<PlannedVisitPayload> | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: PlannedVisitPayload, editingId?: string) => void;
}

const CATEGORY_ICONS: Record<PlannedVisitCategory, React.FC<{ className?: string; strokeWidth?: number }>> = {
  pediatrician: Stethoscope,
  vaccine: Syringe,
  specialist: Activity,
  labs: TestTube2,
  other: CalendarClock,
};

function getDefaultDateIso(): string {
  const tomorrowStart = addDaysLocal(getStartOfDay(Date.now()), 1);
  return formatIsoDateLocal(tomorrowStart);
}

function formatTimeInputLocal(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function combineDateAndTime(dateIso: string, timeHm: string): number | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateIso.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeHm.trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);

  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day) ||
    !Number.isFinite(hours) ||
    !Number.isFinite(minutes) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

  const d = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d.getTime();
}

export const PlannedVisitModal: React.FC<PlannedVisitModalProps> = ({
  isOpen,
  editingVisit,
  prefill,
  isSaving,
  onClose,
  onSave,
}) => {
  const [category, setCategory] = useState<PlannedVisitCategory>('pediatrician');
  const [title, setTitle] = useState('');
  const [dateInput, setDateInput] = useState(() => getDefaultDateIso());
  const [timeInput, setTimeInput] = useState('10:00');
  const [error, setError] = useState<string | null>(null);

  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    if (editingVisit) {
      setCategory(editingVisit.category);
      setTitle(editingVisit.title);
      setDateInput(formatIsoDateLocal(editingVisit.scheduledAt));
      setTimeInput(formatTimeInputLocal(editingVisit.scheduledAt));
    } else if (prefill) {
      setCategory(prefill.category ?? 'pediatrician');
      setTitle(prefill.title ?? '');
      if (typeof prefill.scheduledAt === 'number' && Number.isFinite(prefill.scheduledAt)) {
        setDateInput(formatIsoDateLocal(prefill.scheduledAt));
        setTimeInput(formatTimeInputLocal(prefill.scheduledAt));
      } else {
        setDateInput(getDefaultDateIso());
        setTimeInput('10:00');
      }
    } else {
      setCategory('pediatrician');
      setTitle('');
      setDateInput(getDefaultDateIso());
      setTimeInput('10:00');
    }
    setError(null);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, editingVisit, prefill]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingVisit);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    const scheduledAt = combineDateAndTime(dateInput, timeInput);
    if (scheduledAt === null) {
      setError('Вкажіть коректну дату та час візиту');
      return;
    }

    const cleanTitle = title.trim();
    if (category === 'other' && !cleanTitle) {
      setError('Вкажіть назву або коментар для події');
      titleInputRef.current?.focus();
      return;
    }

    setError(null);
    triggerHaptic(15);
    onSave(
      {
        category,
        title: cleanTitle,
        scheduledAt,
      },
      editingVisit?.id
    );
  };

  return createPortal(
    <div
      className="no-print fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-overlay-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="planned-visit-modal-title"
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
            <div className="flex items-center gap-2 min-w-0">
              <CalendarClock
                className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h3
                id="planned-visit-modal-title"
                className="text-lg font-semibold text-slate-900 dark:text-white truncate"
              >
                {isEditing ? 'Редагувати візит' : 'Запланувати візит'}
              </h3>
            </div>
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

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4"
        >
          {/* Category quick tags */}
          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Категорія
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PLANNED_VISIT_CATEGORIES.map((item) => {
                const IconComp = CATEGORY_ICONS[item.id];
                const isSelected = category === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      triggerHaptic(10);
                      setCategory(item.id);
                      setError(null);
                    }}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-all duration-150 active:scale-95 cursor-pointer ${
                      isSelected
                        ? 'theme-nav-active shadow-xs'
                        : 'theme-surface-interactive text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title / Comment */}
          <div>
            <label
              htmlFor="planned-visit-title"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Назва / Коментар
            </label>
            <input
              ref={titleInputRef}
              id="planned-visit-title"
              type="text"
              maxLength={200}
              placeholder="Наприклад: Плановий огляд 2 міс. + БЦЖ"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError(null);
              }}
              className="w-full min-h-[48px] rounded-2xl theme-input border px-4 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
            />
          </div>

          {/* Date & Time inputs */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="planned-visit-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Дата
              </label>
              <input
                id="planned-visit-date"
                type="date"
                required
                value={dateInput}
                onChange={(e) => {
                  setDateInput(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[48px] rounded-2xl theme-input border px-3 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="planned-visit-time"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Час
              </label>
              <input
                id="planned-visit-time"
                type="time"
                required
                value={timeInput}
                onChange={(e) => {
                  setTimeInput(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[48px] rounded-2xl theme-input border px-3 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] tabular-nums"
              />
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Візит миттєво синхронізується на обох телефонах. Після збереження ви зможете додати його в системний календар із нагадуваннями за 24 та 2 години.
          </p>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="pt-1 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[50px] rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-sm font-semibold active:scale-[0.96] transition-all duration-150 cursor-pointer"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[50px] rounded-2xl theme-btn-primary text-sm font-bold active:scale-[0.96] transition-all duration-150 disabled:opacity-60 cursor-pointer"
            >
              {isEditing ? 'Зберегти зміни' : 'Зберегти план'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
