import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileText, X } from 'lucide-react';
import { pluralizeUk } from '../utils/analytics';
import { formatDateTimeUk } from '../utils/export';

interface SettingsModalProps {
  isOpen: boolean;
  wakeWindowMinutes: number;
  totalEventsCount: number;
  lastBackupAt: number | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (minutes: number) => void;
  onOpenPediatricianReport: () => void;
  onDownloadJsonBackup: () => void;
}

const PRESET_MINUTES = [60, 75, 90, 120];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  wakeWindowMinutes,
  totalEventsCount,
  lastBackupAt,
  isSaving,
  onClose,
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
        className="w-full max-w-[440px] max-h-[90dvh] flex flex-col overflow-hidden my-auto rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/60 dark:border-t-white/10 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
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
            className="min-h-[40px] min-w-[40px] p-2.5 -mr-1.5 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-white/10 active:scale-95 transition shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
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
                className="w-full min-h-[48px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-200 dark:border-slate-700 px-4 pr-12 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400 tabular-nums"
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
              className="min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[48px] rounded-2xl bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-sm font-bold active:scale-[0.98] transition disabled:opacity-60 tabular-nums cursor-pointer"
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
            className="w-full min-h-[50px] px-4 rounded-2xl bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border border-slate-200/90 dark:border-slate-700/60 text-slate-900 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
          >
            <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" strokeWidth={1.75} />
            <span>Звіт для педіатра (PDF)</span>
          </button>

          <button
            type="button"
            onClick={onDownloadJsonBackup}
            className="w-full min-h-[50px] px-4 rounded-2xl bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border border-slate-200/90 dark:border-slate-700/60 text-slate-900 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={1.75} />
            <span>Резервна копія даних (JSON)</span>
          </button>

          <div className="rounded-2xl bg-slate-50/80 dark:bg-[#0f172a]/70 border border-slate-200/60 dark:border-slate-800 px-3.5 py-2.5 text-[11px] text-slate-600 dark:text-slate-400 flex flex-col gap-0.5 tabular-nums">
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
