import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { BabyEvent, BottleUnit } from '../types';
import {
  formatBottleUnit,
  formatClockTime,
  formatDayLabel,
  getEventLabel,
  getStartOfDay,
  pad2,
} from '../utils/time';
import { addDaysLocal } from '../utils/analytics';
import { triggerHaptic } from '../utils/haptics';

interface EditEventModalProps {
  event: BabyEvent | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (
    id: string,
    updates: Partial<
      Pick<
        BabyEvent,
        'startTime' | 'endTime' | 'amountMl' | 'unit' | 'temperatureC' | 'noteText'
      >
    >
  ) => void;
}

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const MINUS_NUDGES = [-30, -15, -5, -1];
const PLUS_NUDGES = [1, 5, 15];

interface TimeControlBlockProps {
  idPrefix: string;
  label: string;
  valueMs: number;
  onChangeMs: (nextMs: number) => void;
}

const TimeControlBlock: React.FC<TimeControlBlockProps> = ({
  idPrefix,
  label,
  valueMs,
  onChangeMs,
}) => {
  const dateObj = new Date(valueMs);
  const currentDayStart = getStartOfDay(valueMs);
  const currentHour = dateObj.getHours();
  const currentMinute = dateObj.getMinutes();

  const dayOptions = useMemo(() => {
    const nowMs = Date.now();
    const todayStart = getStartOfDay(nowMs);
    const list: { dayStart: number; label: string }[] = [];
    for (let offset = 0; offset >= -14; offset--) {
      const ds = addDaysLocal(todayStart, offset);
      list.push({ dayStart: ds, label: formatDayLabel(ds, nowMs) });
    }
    if (!list.some((d) => d.dayStart === currentDayStart)) {
      list.push({
        dayStart: currentDayStart,
        label: formatDayLabel(currentDayStart, nowMs),
      });
      list.sort((a, b) => b.dayStart - a.dayStart);
    }
    return list;
  }, [currentDayStart]);

  const setParts = (dayStartMs: number, hour: number, minute: number) => {
    const d = new Date(dayStartMs);
    d.setHours(hour, minute, 0, 0);
    onChangeMs(d.getTime());
  };

  const nudgeMinutes = (delta: number) => {
    triggerHaptic(10);
    onChangeMs(valueMs + delta * 60_000);
  };

  return (
    <div className="rounded-2xl theme-surface border p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {label}
        </span>
        <span className="font-mono tabular-nums text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-none">
          {formatClockTime(valueMs)}
        </span>
      </div>

      {/* Date + Hours + Minutes native <select> controls (16px text-base for zero iOS zoom) */}
      <div className="grid grid-cols-12 gap-2">
        <div className="col-span-6">
          <label
            htmlFor={`${idPrefix}-day`}
            className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
          >
            Дата
          </label>
          <select
            id={`${idPrefix}-day`}
            value={currentDayStart}
            onChange={(e) =>
              setParts(Number(e.target.value), currentHour, currentMinute)
            }
            className="w-full min-h-[44px] rounded-xl theme-input border px-2.5 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
          >
            {dayOptions.map((opt) => (
              <option key={opt.dayStart} value={opt.dayStart}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-3">
          <label
            htmlFor={`${idPrefix}-hour`}
            className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
          >
            Години
          </label>
          <select
            id={`${idPrefix}-hour`}
            value={currentHour}
            onChange={(e) =>
              setParts(currentDayStart, Number(e.target.value), currentMinute)
            }
            className="w-full min-h-[44px] rounded-xl theme-input border px-2 text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
          >
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {pad2(h)}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-3">
          <label
            htmlFor={`${idPrefix}-minute`}
            className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
          >
            Хвилини
          </label>
          <select
            id={`${idPrefix}-minute`}
            value={currentMinute}
            onChange={(e) =>
              setParts(currentDayStart, currentHour, Number(e.target.value))
            }
            className="w-full min-h-[44px] rounded-xl theme-input border px-2 text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
          >
            {MINUTES.map((m) => (
              <option key={m} value={m}>
                {pad2(m)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quick adjustment buttons: 2 tidy rows */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-4 gap-1.5">
          {MINUS_NUDGES.map((delta) => (
            <button
              key={delta}
              type="button"
              onClick={() => nudgeMinutes(delta)}
              className="min-h-[40px] rounded-xl text-xs font-semibold theme-surface-interactive border text-slate-700 dark:text-slate-200 active:scale-[0.96] transition-all duration-150 tabular-nums cursor-pointer"
            >
              {delta} хв
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {PLUS_NUDGES.map((delta) => (
            <button
              key={delta}
              type="button"
              onClick={() => nudgeMinutes(delta)}
              className="min-h-[40px] rounded-xl text-xs font-semibold theme-surface-interactive border text-slate-700 dark:text-slate-200 active:scale-[0.96] transition-all duration-150 tabular-nums cursor-pointer"
            >
              +{delta} хв
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const EditEventModal: React.FC<EditEventModalProps> = ({
  event,
  isSaving,
  onClose,
  onSave,
}) => {
  const [startMs, setStartMs] = useState<number>(Date.now());
  const [endMs, setEndMs] = useState<number | null>(null);
  const [amountValue, setAmountValue] = useState('');
  const [unitValue, setUnitValue] = useState<BottleUnit>('ml');
  const [tempValue, setTempValue] = useState('');
  const [noteValue, setNoteValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Initialize fields only when a different event opens (never reset on 1s timer ticks)
  useEffect(() => {
    if (!event) return;
    setStartMs(event.startTime);
    setEndMs(typeof event.endTime === 'number' ? event.endTime : null);
    setAmountValue(event.amountMl ? String(event.amountMl) : '');
    setUnitValue(event.unit === 'g' ? 'g' : 'ml');
    setTempValue(
      typeof event.temperatureC === 'number' ? event.temperatureC.toFixed(1) : ''
    );
    setNoteValue(event.noteText ?? '');
    setError(null);
  }, [event?.id]);

  useEffect(() => {
    if (!event) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [event?.id]);

  if (!event) return null;

  const isSleep = event.type === 'sleep';
  const isTimedFeed =
    (event.type === 'feed_left' || event.type === 'feed_right') &&
    event.endTime !== undefined;
  const hasEndTime = endMs !== null;
  const isBottle = event.type === 'feed_bottle';
  const isTemperature = event.type === 'temperature';
  const isMedicine = event.type === 'medicine';
  const isVitamins = event.type === 'vitamin_d';
  const isNote = event.type === 'note';
  const isVisit = event.type === 'visit';

  const handleSave = () => {
    if (isSaving) return;

    const updates: Partial<
      Pick<
        BabyEvent,
        'startTime' | 'endTime' | 'amountMl' | 'unit' | 'temperatureC' | 'noteText'
      >
    > = {
      startTime: startMs,
    };

    if (hasEndTime && endMs !== null) {
      if (endMs <= startMs) {
        setError('Час завершення має бути пізніше за початок');
        return;
      }
      updates.endTime = endMs;
    }

    if (isBottle) {
      const parsedMl = Number(amountValue);
      if (!Number.isFinite(parsedMl) || parsedMl < 1 || parsedMl > 500) {
        setError(`Значення має бути від 1 до 500 ${formatBottleUnit(unitValue)}`);
        return;
      }
      updates.amountMl = Math.round(parsedMl);
      updates.unit = unitValue;
    }

    if (isTemperature) {
      const normalized = tempValue.trim().replace(',', '.');
      if (normalized !== '') {
        const parsedTemp = Number(normalized);
        if (!Number.isFinite(parsedTemp) || parsedTemp < 34 || parsedTemp > 42.5) {
          setError('Температура має бути від 34.0 до 42.5 °C');
          return;
        }
        updates.temperatureC = Math.round(parsedTemp * 10) / 10;
      }
    }

    if (isMedicine || isVitamins) {
      updates.noteText = noteValue.trim();
    }

    if (isNote || isVisit) {
      const trimmed = noteValue.trim();
      if (!trimmed) {
        setError(
          isVisit
            ? 'Опис візиту не може бути порожнім'
            : 'Текст нотатки не може бути порожнім'
        );
        return;
      }
      updates.noteText = trimmed;
    }

    setError(null);
    onSave(event.id, updates);
  };

  return createPortal(
    <div
      className="no-print fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-overlay-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-event-title"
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
            <div className="min-w-0">
              <h3
                id="edit-event-title"
                className="text-lg font-semibold text-slate-900 dark:text-white truncate"
              >
                {isNote
                  ? 'Редагувати нотатку'
                  : isVisit
                    ? 'Редагувати візит'
                    : 'Редагувати час'}
              </h3>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                {getEventLabel(event)}
              </p>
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

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
          {(isNote || isMedicine || isVitamins || isVisit) && (
            <div>
              <label
                htmlFor="edit-note-text"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
              >
                {isMedicine
                  ? 'Ліки та дозування (необов’язково)'
                  : isVitamins
                    ? 'Вітаміни та дозування (необов’язково)'
                    : isVisit
                      ? 'Опис візиту / підсумок'
                      : 'Текст нотатки'}
              </label>
              <textarea
                id="edit-note-text"
                rows={isMedicine || isVitamins ? 2 : 3}
                maxLength={300}
                placeholder={
                  isMedicine
                    ? 'Наприклад: Еспумізан 25 кр.'
                    : isVitamins
                      ? 'Наприклад: Вітамін D3 1000 МО'
                      : isVisit
                        ? 'Наприклад: Педіатр: Плановий огляд 2 міс.'
                        : undefined
                }
                value={noteValue}
                onChange={(e) => {
                  setNoteValue(e.target.value);
                  setError(null);
                }}
                className="w-full rounded-2xl theme-input border px-4 py-3 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] resize-none"
              />
            </div>
          )}

          {/* Start Time Picker */}
          <TimeControlBlock
            idPrefix="edit-start"
            label={
              isSleep
                ? 'Початок сну'
                : isTimedFeed
                  ? 'Початок годування'
                  : 'Час події'
            }
            valueMs={startMs}
            onChangeMs={(next) => {
              setStartMs(next);
              setError(null);
            }}
          />

          {/* End Time Picker (for completed sleep / timed breast feeds) */}
          {hasEndTime && endMs !== null && (
            <TimeControlBlock
              idPrefix="edit-end"
              label={isSleep ? 'Пробудження' : 'Завершення годування'}
              valueMs={endMs}
              onChangeMs={(next) => {
                setEndMs(next);
                setError(null);
              }}
            />
          )}

          {isBottle && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="edit-bottle-ml"
                  className="block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Об’єм пляшечки
                </label>
                <div className="inline-flex items-center p-0.5 rounded-xl theme-track border">
                  <button
                    type="button"
                    onClick={() => setUnitValue('ml')}
                    className={`min-h-[28px] px-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      unitValue === 'ml'
                        ? 'bg-[var(--theme-card-solid)] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    мл
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnitValue('g')}
                    className={`min-h-[28px] px-2.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      unitValue === 'g'
                        ? 'bg-[var(--theme-card-solid)] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    г
                  </button>
                </div>
              </div>
              <div className="relative">
                <input
                  id="edit-bottle-ml"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={amountValue}
                  onChange={(e) => {
                    setAmountValue(e.target.value.replace(/[^0-9]/g, '').slice(0, 3));
                    setError(null);
                  }}
                  className="w-full min-h-[50px] rounded-2xl theme-input border px-4 pr-12 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] tabular-nums"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500 dark:text-slate-400">
                  {formatBottleUnit(unitValue)}
                </span>
              </div>
            </div>
          )}

          {isTemperature && (
            <div>
              <label
                htmlFor="edit-temp-c"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
              >
                Температура (необов’язково)
              </label>
              <div className="relative">
                <input
                  id="edit-temp-c"
                  type="text"
                  inputMode="decimal"
                  placeholder="Наприклад, 36.6"
                  value={tempValue}
                  onChange={(e) => {
                    setTempValue(e.target.value);
                    setError(null);
                  }}
                  className="w-full min-h-[50px] rounded-2xl theme-input border px-4 pr-12 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] tabular-nums"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500 dark:text-slate-400">
                  °C
                </span>
              </div>
            </div>
          )}

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
          )}

          <div className="pt-1 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[52px] rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-sm font-semibold active:scale-[0.96] transition-all duration-150 cursor-pointer"
            >
              Скасувати
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                triggerHaptic(10);
                handleSave();
              }}
              className="min-h-[52px] rounded-2xl theme-btn-primary text-sm font-bold active:scale-[0.96] transition-all duration-150 disabled:opacity-60 cursor-pointer"
            >
              Зберегти
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
