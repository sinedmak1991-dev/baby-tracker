import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Milk, X } from 'lucide-react';
import type { BottleUnit } from '../types';
import { formatBottleUnit } from '../utils/time';

interface BottleModalProps {
  isOpen: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSave: (amount: number, unit: BottleUnit) => void;
}

const PRESET_AMOUNTS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 150];

export const BottleModal: React.FC<BottleModalProps> = ({
  isOpen,
  isSaving,
  onClose,
  onSave,
}) => {
  const [customMl, setCustomMl] = useState<string>('');
  const [unit, setUnit] = useState<BottleUnit>('ml');
  const [error, setError] = useState<string | null>(null);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCustomMl('');
        setError(null);
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  if (!isOpen) return null;

  const unitLabel = formatBottleUnit(unit);

  const handleClose = () => {
    setCustomMl('');
    setError(null);
    onClose();
  };

  const handlePresetTap = (amount: number) => {
    if (isSaving) return;
    setCustomMl('');
    setError(null);
    onSave(amount, unit);
  };

  const handleCustomSave = () => {
    if (isSaving) return;
    const parsed = Number(customMl.trim());
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 500) {
      setError(`Введіть число від 1 до 500 ${unitLabel}`);
      return;
    }
    setError(null);
    setCustomMl('');
    onSave(Math.round(parsed), unit);
  };

  const canSaveCustom = customMl.trim() !== '' && !isSaving;

  return createPortal(
    <div
      className="no-print fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-sm p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] flex items-start sm:items-center justify-center"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bottle-modal-title"
    >
      <div
        className="w-full max-w-[440px] max-h-[90dvh] flex flex-col overflow-hidden my-auto rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/60 dark:border-t-white/10 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <h3
            id="bottle-modal-title"
            className="flex items-center gap-2.5 text-lg font-bold text-slate-900 dark:text-slate-100 min-w-0"
          >
            <span
              aria-hidden="true"
              className="w-8 h-8 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0"
            >
              <Milk className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <span className="truncate">Годування з пляшечки</span>
          </h3>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Закрити"
            className="min-h-[40px] min-w-[40px] p-2.5 -mr-1.5 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-white/10 active:scale-95 transition shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
        {/* Unit selector + 1-tap instant preset grid */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Натисніть для миттєвого запису
          </p>
          <div
            role="group"
            aria-label="Одиниця виміру"
            className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-[#0f172a] border border-slate-200/80 dark:border-slate-700/60"
          >
            <button
              type="button"
              onClick={() => setUnit('ml')}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                unit === 'ml'
                  ? 'bg-white dark:bg-[#1e293b] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              мл
            </button>
            <button
              type="button"
              onClick={() => setUnit('g')}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
                unit === 'g'
                  ? 'bg-white dark:bg-[#1e293b] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              г
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {PRESET_AMOUNTS.map((val) => (
            <button
              key={val}
              type="button"
              disabled={isSaving}
              onClick={() => handlePresetTap(val)}
              className="min-h-[48px] rounded-2xl text-sm font-bold tabular-nums border bg-slate-50 hover:bg-sky-50 hover:border-sky-300 dark:bg-[#162032] dark:hover:bg-sky-500/20 dark:hover:border-sky-400/50 border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100 active:scale-[0.95] transition disabled:opacity-50 cursor-pointer"
            >
              {val} <span className="text-[11px] font-medium opacity-75">{unitLabel}</span>
            </button>
          ))}
        </div>

        {/* Separate manual input block */}
        <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-700/60">
          <label
            htmlFor="bottle-custom-ml"
            className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-2"
          >
            Власний об’єм
          </label>
          <div className="flex items-center gap-2">
            <input
              id="bottle-custom-ml"
              type="number"
              inputMode="numeric"
              min={1}
              max={500}
              placeholder={`Інший об'єм, ${unitLabel}`}
              value={customMl}
              onChange={(e) => {
                setCustomMl(e.target.value);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (canSaveCustom) handleCustomSave();
                }
              }}
              className="flex-1 min-w-0 min-h-[50px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-300 dark:border-slate-600 px-4 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500 tabular-nums"
            />
            <button
              type="button"
              disabled={!canSaveCustom}
              onClick={handleCustomSave}
              className="min-h-[50px] px-5 rounded-2xl bg-sky-600 hover:bg-sky-500 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-sm font-bold active:scale-[0.97] transition disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Зберегти
            </button>
          </div>
          {error && (
            <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
        </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
