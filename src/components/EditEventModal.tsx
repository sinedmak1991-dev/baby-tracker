import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { BabyEvent } from '../types';
import {
  fromDateTimeLocalValue,
  getEventLabel,
  toDateTimeLocalValue,
} from '../utils/time';

interface EditEventModalProps {
  event: BabyEvent | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (
    id: string,
    updates: Partial<
      Pick<BabyEvent, 'startTime' | 'endTime' | 'amountMl' | 'temperatureC' | 'noteText'>
    >
  ) => void;
}

export const EditEventModal: React.FC<EditEventModalProps> = ({
  event,
  isSaving,
  onClose,
  onSave,
}) => {
  const [startValue, setStartValue] = useState('');
  const [endValue, setEndValue] = useState('');
  const [amountValue, setAmountValue] = useState('');
  const [tempValue, setTempValue] = useState('');
  const [noteValue, setNoteValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!event) return;
    setStartValue(toDateTimeLocalValue(event.startTime));
    setEndValue(typeof event.endTime === 'number' ? toDateTimeLocalValue(event.endTime) : '');
    setAmountValue(event.amountMl ? String(event.amountMl) : '');
    setTempValue(typeof event.temperatureC === 'number' ? event.temperatureC.toFixed(1) : '');
    setNoteValue(event.noteText ?? '');
    setError(null);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [event, onClose]);

  if (!event) return null;

  const isSleep = event.type === 'sleep';
  const isTimedFeed =
    (event.type === 'feed_left' || event.type === 'feed_right') &&
    event.endTime !== undefined;
  const hasEndTime = typeof event.endTime === 'number';
  const isBottle = event.type === 'feed_bottle';
  const isTemperature = event.type === 'temperature';
  const isNote = event.type === 'note';

  const nudgeStart = (deltaMinutes: number) => {
    const current = fromDateTimeLocalValue(startValue);
    if (current === null) return;
    setStartValue(toDateTimeLocalValue(current + deltaMinutes * 60000));
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedStart = fromDateTimeLocalValue(startValue);
    if (parsedStart === null) {
      setError('Вкажіть коректний час');
      return;
    }

    const updates: Partial<
      Pick<BabyEvent, 'startTime' | 'endTime' | 'amountMl' | 'temperatureC' | 'noteText'>
    > = {
      startTime: parsedStart,
    };

    if (hasEndTime) {
      const parsedEnd = fromDateTimeLocalValue(endValue);
      if (parsedEnd === null) {
        setError('Вкажіть коректний час завершення');
        return;
      }
      if (parsedEnd <= parsedStart) {
        setError('Час завершення має бути пізніше за початок');
        return;
      }
      updates.endTime = parsedEnd;
    }

    if (isBottle) {
      const parsedMl = Number(amountValue);
      if (!Number.isFinite(parsedMl) || parsedMl < 5 || parsedMl > 500) {
        setError('Об’єм має бути від 5 до 500 мл');
        return;
      }
      updates.amountMl = Math.round(parsedMl);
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

    if (isNote) {
      const trimmed = noteValue.trim();
      if (!trimmed) {
        setError('Текст нотатки не може бути порожнім');
        return;
      }
      updates.noteText = trimmed;
    }

    setError(null);
    onSave(event.id, updates);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-event-title"
    >
      <div
        className="w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1e293b] border-t sm:border border-slate-200/80 dark:border-slate-700/60 px-5 pt-3 pb-safe shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h3
              id="edit-event-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100 truncate"
            >
              {isNote ? 'Редагувати нотатку' : 'Редагувати час'}
            </h3>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
              {getEventLabel(event)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 transition shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isNote && (
            <div>
              <label
                htmlFor="edit-note-text"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
              >
                Текст нотатки
              </label>
              <textarea
                id="edit-note-text"
                rows={3}
                maxLength={300}
                value={noteValue}
                onChange={(e) => {
                  setNoteValue(e.target.value);
                  setError(null);
                }}
                className="w-full rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="edit-start-time"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
            >
              {isSleep
                ? 'Початок сну'
                : isTimedFeed
                  ? 'Початок годування'
                  : 'Дата і час події'}
            </label>
            <input
              id="edit-start-time"
              type="datetime-local"
              value={startValue}
              onChange={(e) => {
                setStartValue(e.target.value);
                setError(null);
              }}
              className="w-full min-h-[50px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 px-4 text-sm font-medium text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums"
            />
            <div className="mt-2 flex items-center gap-2">
              {[-5, -15, -30].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => nudgeStart(delta)}
                  className="min-h-[36px] px-3 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-[#162032] dark:hover:bg-[#243249] text-slate-700 dark:text-slate-300 active:scale-[0.96] transition tabular-nums cursor-pointer"
                >
                  {delta} хв
                </button>
              ))}
            </div>
          </div>

          {hasEndTime && (
            <div>
              <label
                htmlFor="edit-end-time"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
              >
                {isSleep ? 'Пробудження' : 'Завершення годування'}
              </label>
              <input
                id="edit-end-time"
                type="datetime-local"
                value={endValue}
                onChange={(e) => {
                  setEndValue(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[50px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 px-4 text-sm font-medium text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums"
              />
            </div>
          )}

          {isBottle && (
            <div>
              <label
                htmlFor="edit-bottle-ml"
                className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
              >
                Об’єм пляшечки
              </label>
              <div className="relative">
                <input
                  id="edit-bottle-ml"
                  type="number"
                  inputMode="numeric"
                  min={5}
                  max={500}
                  value={amountValue}
                  onChange={(e) => {
                    setAmountValue(e.target.value);
                    setError(null);
                  }}
                  className="w-full min-h-[50px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 px-4 pr-12 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums"
                />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500 dark:text-slate-400">
                  мл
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
                  className="w-full min-h-[50px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 px-4 pr-12 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums"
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
              className="min-h-[52px] rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[52px] rounded-2xl bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-sm font-bold active:scale-[0.98] transition disabled:opacity-60 cursor-pointer"
            >
              Зберегти
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
