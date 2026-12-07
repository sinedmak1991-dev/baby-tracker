import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface TemperatureModalProps {
  isOpen: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (temperatureC?: number) => void;
}

const PRESET_TEMPS = [36.6, 36.8, 37.0, 37.2, 37.5, 38.0];

export const TemperatureModal: React.FC<TemperatureModalProps> = ({
  isOpen,
  isSaving,
  onClose,
  onSave,
}) => {
  const [selected, setSelected] = useState<number>(36.6);
  const [customValue, setCustomValue] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelected(36.6);
    setCustomValue('');
    setError(null);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const normalizedCustom = customValue.trim().replace(',', '.');
  const activeTemp =
    normalizedCustom !== '' ? Number(normalizedCustom) : selected;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(activeTemp) || activeTemp < 34 || activeTemp > 42.5) {
      setError('Введіть температуру від 34.0 до 42.5 °C');
      return;
    }
    setError(null);
    onSave(Math.round(activeTemp * 10) / 10);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="temp-modal-title"
    >
      <div
        className="w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1e293b] border-t sm:border border-slate-200/80 dark:border-slate-700/60 px-5 pt-3 pb-safe shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-4 sm:hidden" />

        <div className="flex items-center justify-between gap-3 mb-4">
          <h3
            id="temp-modal-title"
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            🌡️ Температура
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

        <form onSubmit={handleSubmit}>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2.5">
            Швидкий вибір (°C)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {PRESET_TEMPS.map((temp) => {
              const isSelected = normalizedCustom === '' && selected === temp;
              const isElevated = temp >= 37.5;
              return (
                <button
                  key={temp}
                  type="button"
                  onClick={() => {
                    setSelected(temp);
                    setCustomValue('');
                    setError(null);
                  }}
                  className={`min-h-[48px] rounded-2xl text-sm font-bold tabular-nums border active:scale-[0.96] transition cursor-pointer ${
                    isSelected
                      ? isElevated
                        ? 'bg-rose-500 border-rose-500 text-white'
                        : 'bg-indigo-600 dark:bg-indigo-500 border-indigo-600 dark:border-indigo-400 text-white'
                      : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {temp.toFixed(1)} °C
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            <label
              htmlFor="custom-temp-input"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5"
            >
              Або введіть точне значення
            </label>
            <div className="relative">
              <input
                id="custom-temp-input"
                type="text"
                inputMode="decimal"
                placeholder="Наприклад, 36.7"
                value={customValue}
                onChange={(e) => {
                  setCustomValue(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[50px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 px-4 pr-12 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums"
              />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-500 dark:text-slate-400">
                °C
              </span>
            </div>
            {error && (
              <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}
          </div>

          <div className="mt-5 space-y-2.5">
            <button
              type="submit"
              disabled={isSaving}
              className="w-full min-h-[52px] rounded-2xl bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-sm font-bold active:scale-[0.98] transition disabled:opacity-60 tabular-nums cursor-pointer"
            >
              Зберегти · {Number.isFinite(activeTemp) && activeTemp >= 34 && activeTemp <= 42.5 ? `${activeTemp.toFixed(1)} °C` : '—'}
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => onSave(undefined)}
              className="w-full min-h-[46px] rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-[#162032] dark:hover:bg-[#243249] border border-slate-200/80 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 text-xs font-semibold active:scale-[0.98] transition disabled:opacity-60 cursor-pointer"
            >
              Зафіксувати без значення
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
