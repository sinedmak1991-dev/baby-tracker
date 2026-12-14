import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { BabyEvent } from '../types';
import { triggerHaptic } from '../utils/haptics';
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
      className="no-print fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-overlay-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-confirm-title"
    >
      <div
        className="w-full max-w-[400px] max-h-[90dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl theme-modal-card border-t border-x sm:border shadow-2xl animate-slide-up pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 sticky top-0 z-20 theme-modal-header border-b">
          <div className="pt-2.5 pb-0.5 flex justify-center" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-slate-400/40 dark:bg-white/20" />
          </div>
          <div className="px-4 sm:px-5 pt-1.5 pb-3.5 flex items-center justify-between gap-3">
            <h3
              id="delete-confirm-title"
              className="text-lg font-semibold text-slate-900 dark:text-white"
            >
              Видалити запис?
            </h3>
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
              className="min-h-[48px] rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-sm font-semibold active:scale-[0.96] transition-all duration-150 cursor-pointer"
            >
              Скасувати
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => {
                triggerHaptic(10);
                onConfirm(event.id);
              }}
              className="min-h-[48px] rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold active:scale-[0.96] transition-all duration-150 disabled:opacity-60 cursor-pointer"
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
