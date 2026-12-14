import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { LabTestStatus } from '../types';
import { formatShortDateUk } from '../utils/export';

export interface PhotoLightboxData {
  photoDataUrl: string;
  title: string;
  dateMs?: number;
  status?: LabTestStatus;
  summary?: string;
}

interface PhotoLightboxModalProps {
  data: PhotoLightboxData | null;
  onClose: () => void;
}

export const PhotoLightboxModal: React.FC<PhotoLightboxModalProps> = ({
  data,
  onClose,
}) => {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!data) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [data]);

  if (!data) return null;

  return createPortal(
    <div
      className="no-print fixed inset-0 z-[60] bg-black/92 backdrop-blur-sm flex flex-col pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={data.title}
    >
      {/* Top bar */}
      <div
        className="shrink-0 px-4 py-2.5 flex items-center justify-between gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm sm:text-base font-semibold text-white break-words leading-snug">
              {data.title}
            </h3>
            {data.status && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[11px] font-bold ${
                  data.status === 'abnormal'
                    ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                    : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                }`}
              >
                {data.status === 'abnormal' ? 'Відхилення' : 'Норма'}
              </span>
            )}
          </div>
          {typeof data.dateMs === 'number' && (
            <p className="text-xs text-slate-300 tabular-nums mt-0.5">
              {formatShortDateUk(data.dateMs)}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити фото"
          className="min-h-[42px] min-w-[42px] p-2.5 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white active:scale-95 transition shrink-0 cursor-pointer"
        >
          <X className="w-5 h-5" strokeWidth={2} />
        </button>
      </div>

      {/* Fullscreen image area */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-3 sm:p-6 overflow-auto">
        <img
          src={data.photoDataUrl}
          alt={data.title}
          onClick={(e) => e.stopPropagation()}
          className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl select-none"
        />
      </div>

      {/* Optional conclusion caption */}
      {data.summary && (
        <div
          className="shrink-0 px-4 pt-2 pb-1 max-w-[640px] mx-auto w-full text-center"
          onClick={(e) => e.stopPropagation()}
        >
          <p className="text-xs sm:text-sm text-slate-200 leading-snug break-words">
            {data.summary}
          </p>
        </div>
      )}
    </div>,
    document.body
  );
};
