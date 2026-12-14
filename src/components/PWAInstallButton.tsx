import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Share, PlusSquare, MoreVertical, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showGuide]);

  // Hide completely when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable || window.deferredPrompt) {
      const triggered = await install();
      if (triggered) return;
    }
    setShowGuide(true);
  };

  const modalContent = showGuide
    ? createPortal(
        <div
          className="no-print fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-sm p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] flex items-start sm:items-center justify-center"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div
            className="w-full max-w-[420px] max-h-[90dvh] flex flex-col overflow-hidden my-auto rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/60 dark:border-t-white/10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 sticky top-0 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-white/10 px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
              <h3
                id="pwa-guide-title"
                className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-slate-100 min-w-0"
              >
                <Smartphone className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">Встановити на смартфон</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Закрити"
                className="min-h-[40px] min-w-[40px] p-2.5 -mr-1.5 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-white/10 active:scale-95 transition shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" strokeWidth={1.75} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Додайте «Малятко» на головний екран, щоб відкривати трекер в 1 дотик без панелі браузера:
              </p>

              <ol className="mt-4 space-y-3 text-sm text-slate-800 dark:text-slate-200">
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                    <Share className="w-4 h-4" />
                  </span>
                  <span className="leading-snug pt-0.5">
                    <strong>1.</strong> Натисніть кнопку <strong>«Поділитися»</strong> внизу браузера
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                    <PlusSquare className="w-4 h-4" strokeWidth={1.75} />
                  </span>
                  <span className="leading-snug pt-0.5">
                    <strong>2.</strong> Оберіть <strong>«На початковий екран»</strong>
                  </span>
                </li>
              </ol>

              {!isIOS && (
                <div className="mt-4 pt-3.5 border-t border-slate-200/80 dark:border-slate-700/60 flex items-start gap-2.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  <MoreVertical className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />
                  <span>
                    У Chrome на Android також можна натиснути меню <strong>⋮</strong> у верхньому кутку → <strong>«Встановити додаток»</strong> або <strong>«Додати на головний екран»</strong>.
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-5 w-full min-h-[50px] rounded-2xl bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white text-sm font-bold active:scale-[0.98] transition cursor-pointer"
              >
                Зрозуміло
              </button>
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="Встановити додаток на смартфон"
        title="Встановити на головний екран"
        className="inline-flex items-center justify-center gap-1 min-h-[40px] px-2.5 rounded-xl text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 dark:text-indigo-200 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 border border-indigo-200/70 dark:border-indigo-400/25 active:scale-[0.96] transition whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Smartphone className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>Встановити</span>
      </button>

      {modalContent}
    </>
  );
};
