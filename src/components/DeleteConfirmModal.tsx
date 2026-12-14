import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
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
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!event) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [event]);

  if (!event) return null;

  return createPortal(
    <div
      className="no-print fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-sm p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] flex items-start sm:items-center justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-confirm-title"
    >
      <div
        className="w-full max-w-[380px] max-h-[90dvh] flex flex-col overflow-hidden my-auto rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/60 dark:border-t-white/10 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <h3
            id="delete-confirm-title"
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            Видалити запис?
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
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {getEventLabel(event)} о{' '}
            <span className="font-mono tabular-nums font-medium">
              {formatClockTime(event.startTime)}
            </span>{' '}
            буде видалено на всіх синхронізованих пристроях.
          </p>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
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
    </div>,
    document.body
  );
};
