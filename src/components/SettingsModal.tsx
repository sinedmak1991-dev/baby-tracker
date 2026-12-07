import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  wakeWindowMinutes: number;
  isSaving: boolean;
  onClose: () => void;
  onSave: (minutes: number) => void;
}

const PRESET_MINUTES = [60, 75, 90, 120];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  wakeWindowMinutes,
  isSaving,
  onClose,
  onSave,
}) => {
  const [selected, setSelected] = useState<number>(wakeWindowMinutes);
  const [customValue, setCustomValue] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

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
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, wakeWindowMinutes, onClose]);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1e293b] border-t sm:border border-slate-200/80 dark:border-slate-700/60 px-5 pt-3 pb-safe shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between gap-3 mb-2">
          <h3
            id="settings-modal-title"
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            Налаштування
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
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
                  className={`min-h-[52px] rounded-2xl text-sm font-bold tabular-nums border active:scale-[0.96] transition cursor-pointer ${
                    isSelected
                      ? 'bg-amber-400 border-amber-400 text-slate-950'
                      : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100'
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
                className="w-full min-h-[50px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 px-4 pr-12 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 tabular-nums"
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

          <div className="mt-5 grid grid-cols-2 gap-2.5">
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
              className="min-h-[52px] rounded-2xl bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-sm font-bold active:scale-[0.98] transition disabled:opacity-60 tabular-nums cursor-pointer"
            >
              Зберегти · {Number.isFinite(activeMinutes) && activeMinutes > 0 ? Math.round(activeMinutes) : '—'} хв
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
