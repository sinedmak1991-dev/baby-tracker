import React, { useEffect } from 'react';
import type { BabyEvent } from '../types';
import { formatClockTime, getEventLabel } from '../utils/time';

interface DeleteConfirmModalProps {
  event: BabyEvent | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: (id: string) => void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  event,
  isDeleting,
  onClose,
  onConfirm,
}) => {
  useEffect(() => {
    if (!event) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [event, onClose]);

  if (!event) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-confirm-title"
    >
      <div
        className="w-full max-w-[380px] rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/60 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3
          id="delete-confirm-title"
          className="text-lg font-bold text-slate-900 dark:text-slate-100"
        >
          Видалити запис?
        </h3>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {getEventLabel(event)} о{' '}
          <span className="font-mono tabular-nums font-medium">
            {formatClockTime(event.startTime)}
          </span>{' '}
          буде видалено на всіх синхронізованих пристроях.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold active:scale-[0.98] transition cursor-pointer"
          >
            Скасувати
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => onConfirm(event.id)}
            className="min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold active:scale-[0.98] transition disabled:opacity-60 cursor-pointer"
          >
            Видалити
          </button>
        </div>
      </div>
    </div>
  );
};
