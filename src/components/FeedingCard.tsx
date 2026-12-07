import React, { useEffect, useState } from 'react';
import { Check, Timer, X } from 'lucide-react';
import type { BabyEvent } from '../types';
import { formatClockTime, formatStopwatch } from '../utils/time';

interface FeedingCardProps {
  activeFeed: BabyEvent | null;
  lastBreastFeed: BabyEvent | null;
  nowMs: number;
  isSaving: boolean;
  onStartBreastTimer: (side: 'feed_left' | 'feed_right') => void;
  onLogBreastInstant: (side: 'feed_left' | 'feed_right') => void;
  onFinishFeeding: () => void;
  onOpenBottle: () => void;
}

export const FeedingCard: React.FC<FeedingCardProps> = ({
  activeFeed,
  lastBreastFeed,
  nowMs,
  isSaving,
  onStartBreastTimer,
  onLogBreastInstant,
  onFinishFeeding,
  onOpenBottle,
}) => {
  const [pendingSide, setPendingSide] = useState<'feed_left' | 'feed_right' | null>(null);

  useEffect(() => {
    if (!pendingSide) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPendingSide(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [pendingSide]);

  const lastBreastLabel =
    lastBreastFeed?.type === 'feed_left'
      ? 'Минулого разу: Ліва грудь'
      : lastBreastFeed?.type === 'feed_right'
        ? 'Минулого разу: Права грудь'
        : 'Ще не зафіксовано';

  const suggestLeft = lastBreastFeed?.type === 'feed_right';
  const suggestRight = lastBreastFeed?.type === 'feed_left';

  if (activeFeed) {
    const sideName = activeFeed.type === 'feed_left' ? 'Ліва грудь' : 'Права грудь';
    const elapsedMs = Math.max(0, nowMs - activeFeed.startTime);

    return (
      <section
        aria-label="Активне годування"
        className="rounded-3xl border p-5 bg-sky-50/70 dark:bg-[#142538] border-sky-200/80 dark:border-sky-500/35 transition-colors duration-200"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-sky-800 dark:text-sky-300">
            Годування · {sideName}
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            З {formatClockTime(activeFeed.startTime)}
          </span>
        </div>

        <div className="my-5 text-center">
          <div className="font-mono tabular-nums text-[2.5rem] leading-none font-semibold tracking-tight text-sky-950 dark:text-sky-100">
            {formatStopwatch(elapsedMs)}
          </div>
          <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Таймер грудного годування
          </p>
        </div>

        <button
          type="button"
          disabled={isSaving}
          onClick={onFinishFeeding}
          className="w-full min-h-[56px] rounded-2xl px-5 bg-sky-600 hover:bg-sky-500 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-base font-bold tracking-tight flex items-center justify-center gap-2 active:scale-[0.985] transition disabled:opacity-60 shadow-sm cursor-pointer"
        >
          <Check className="w-5 h-5 shrink-0" />
          <span>Завершити годування</span>
        </button>
      </section>
    );
  }

  return (
    <>
      <section
        aria-label="Годування"
        className="rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-4 sm:p-5"
      >
        <div className="flex items-baseline justify-between gap-2 mb-3.5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            Годування
          </h2>
          <span className="text-xs font-medium text-sky-700 dark:text-sky-300/90 text-right truncate">
            {lastBreastLabel}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => setPendingSide('feed_left')}
            className={`min-h-[80px] rounded-2xl px-2 py-3 flex flex-col items-center justify-center gap-1.5 border active:scale-[0.97] transition disabled:opacity-60 cursor-pointer ${
              suggestLeft
                ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-400/40 text-sky-950 dark:text-sky-100'
                : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100'
            }`}
          >
            <span aria-hidden="true" className="text-2xl leading-none">
              🤱
            </span>
            <span className="text-sm font-semibold whitespace-nowrap">Ліва</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => setPendingSide('feed_right')}
            className={`min-h-[80px] rounded-2xl px-2 py-3 flex flex-col items-center justify-center gap-1.5 border active:scale-[0.97] transition disabled:opacity-60 cursor-pointer ${
              suggestRight
                ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-400/40 text-sky-950 dark:text-sky-100'
                : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100'
            }`}
          >
            <span aria-hidden="true" className="text-2xl leading-none">
              🤱
            </span>
            <span className="text-sm font-semibold whitespace-nowrap">Права</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={onOpenBottle}
            className="min-h-[80px] rounded-2xl px-2 py-3 flex flex-col items-center justify-center gap-1.5 border bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100 active:scale-[0.97] transition disabled:opacity-60 cursor-pointer"
          >
            <span aria-hidden="true" className="text-2xl leading-none">
              🍼
            </span>
            <span className="text-sm font-semibold whitespace-nowrap">Пляшечка</span>
          </button>
        </div>
      </section>

      {/* Choice bottom-sheet: Start Timer or Log Instantly */}
      {pendingSide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4"
          onClick={() => setPendingSide(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="breast-mode-title"
        >
          <div
            className="w-full max-w-[480px] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1e293b] border-t sm:border border-slate-200/80 dark:border-slate-700/60 px-5 pt-3 pb-safe shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-4 sm:hidden" />

            <div className="flex items-center justify-between gap-3 mb-4">
              <h3
                id="breast-mode-title"
                className="text-lg font-bold text-slate-900 dark:text-slate-100"
              >
                🤱 {pendingSide === 'feed_left' ? 'Ліва грудь' : 'Права грудь'}
              </h3>
              <button
                type="button"
                onClick={() => setPendingSide(null)}
                aria-label="Закрити"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  const side = pendingSide;
                  setPendingSide(null);
                  onStartBreastTimer(side);
                }}
                className="w-full min-h-[56px] rounded-2xl px-4 bg-sky-600 hover:bg-sky-500 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-sm font-bold flex items-center justify-center gap-2.5 active:scale-[0.98] transition disabled:opacity-60 cursor-pointer"
              >
                <Timer className="w-5 h-5 shrink-0" />
                <span>Запустити таймер годування</span>
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  const side = pendingSide;
                  setPendingSide(null);
                  onLogBreastInstant(side);
                }}
                className="w-full min-h-[54px] rounded-2xl px-4 bg-slate-100 hover:bg-slate-200 dark:bg-[#162032] dark:hover:bg-[#243249] border border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60 cursor-pointer"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>Зафіксувати миттєво</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
