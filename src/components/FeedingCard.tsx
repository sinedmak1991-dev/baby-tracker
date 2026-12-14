import React from 'react';
import { ArrowLeftRight, Check, Milk, Zap } from 'lucide-react';
import type { BabyEvent } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { formatClockTime, formatStopwatch } from '../utils/time';

interface FeedingCardProps {
  activeFeed: BabyEvent | null;
  lastBreastFeed: BabyEvent | null;
  nowMs: number;
  isSaving: boolean;
  onStartBreastTimer: (side: 'feed_left' | 'feed_right') => void;
  onSwitchBreastSide: (nextSide: 'feed_left' | 'feed_right') => void;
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
  onSwitchBreastSide,
  onLogBreastInstant,
  onFinishFeeding,
  onOpenBottle,
}) => {
  const lastWasLeft = lastBreastFeed?.type === 'feed_left';
  const lastWasRight = lastBreastFeed?.type === 'feed_right';
  const suggestLeft = lastWasRight;
  const suggestRight = lastWasLeft;

  const nextSuggestedSide: 'feed_left' | 'feed_right' = lastWasLeft
    ? 'feed_right'
    : 'feed_left';

  const lastBreastHeaderHint = lastWasLeft
    ? 'Остання: Ліва'
    : lastWasRight
      ? 'Остання: Права'
      : 'Натисніть для таймера';

  if (activeFeed) {
    const isLeft = activeFeed.type === 'feed_left';
    const sideName = isLeft ? 'Ліва грудь' : 'Права грудь';
    const otherSide: 'feed_left' | 'feed_right' = isLeft
      ? 'feed_right'
      : 'feed_left';
    const otherSideLabel = isLeft
      ? 'Перекласти на праву грудь'
      : 'Перекласти на ліву грудь';
    const elapsedMs = Math.max(0, nowMs - activeFeed.startTime);

    return (
      <section
        aria-label="Активне годування"
        className="rounded-3xl border p-5 bg-gradient-to-b from-amber-50/95 to-white dark:from-[#2d2213] dark:to-[#18140f] border-amber-300/80 dark:border-amber-400/35 dark:border-t-amber-200/25 animate-ambient-feed transition-all duration-300"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-300">
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="animate-live-ping absolute inline-flex h-full w-full rounded-full bg-amber-400" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500 dark:bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.85)]" />
            </span>
            <span>Годування: {sideName}</span>
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-amber-200/70 tabular-nums whitespace-nowrap">
            З {formatClockTime(activeFeed.startTime)}
          </span>
        </div>

        <div className="my-5 text-center">
          <div className="font-mono tabular-nums text-[2.5rem] leading-none font-semibold tracking-tight text-amber-950 dark:text-amber-100">
            {formatStopwatch(elapsedMs)}
          </div>
          <p className="mt-2 text-xs font-medium text-slate-500 dark:text-amber-200/70">
            Тривалість годування груддю
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              triggerHaptic(15);
              onFinishFeeding();
            }}
            className="w-full min-h-[56px] rounded-2xl px-5 bg-gradient-to-b from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-base font-bold tracking-tight flex items-center justify-center gap-2 transition-all duration-150 active:scale-95 disabled:opacity-60 shadow-md shadow-amber-500/25 cursor-pointer"
          >
            <Check className="w-5 h-5 shrink-0" strokeWidth={1.75} />
            <span>Завершити годування</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              triggerHaptic(15);
              onSwitchBreastSide(otherSide);
            }}
            className="w-full min-h-[46px] rounded-2xl px-4 bg-white/85 hover:bg-white dark:bg-[#231c13]/90 dark:hover:bg-[#2f2518] border border-amber-200/90 dark:border-amber-400/30 text-amber-900 dark:text-amber-200 text-xs font-semibold flex items-center justify-center gap-2 transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            <span>{otherSideLabel}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Годування"
      className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-4 sm:p-5"
    >
      <div className="flex items-baseline justify-between gap-2 mb-3.5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          Годування
        </h2>
        <span className="text-xs font-medium text-sky-700 dark:text-sky-300/90 text-right truncate">
          {lastBreastHeaderHint}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {/* Left breast — direct timer start */}
        <button
          type="button"
          disabled={isSaving}
          onClick={() => {
            triggerHaptic(15);
            onStartBreastTimer('feed_left');
          }}
          className={`relative min-h-[92px] rounded-2xl px-2 pt-6 pb-3 flex flex-col items-center justify-center gap-1.5 border transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer ${
            suggestLeft
              ? 'bg-sky-50/90 hover:bg-sky-100/80 dark:bg-sky-500/15 dark:hover:bg-sky-500/20 border-sky-400/70 dark:border-sky-400/50 dark:border-t-sky-300/40 text-sky-950 dark:text-sky-100 shadow-xs'
              : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#162032]/90 dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 dark:border-t-white/10 text-slate-900 dark:text-slate-100'
          }`}
        >
          {lastWasLeft && (
            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold tracking-tight leading-none bg-slate-200/90 dark:bg-slate-700/90 text-slate-600 dark:text-slate-300">
              Остання
            </span>
          )}
          {suggestLeft && (
            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold tracking-tight leading-none bg-sky-500/15 dark:bg-sky-400/25 text-sky-700 dark:text-sky-300">
              Наступна
            </span>
          )}
          <span
            aria-hidden="true"
            className={`w-10 h-10 rounded-full flex items-center justify-center text-base font-bold tracking-tight ${
              suggestLeft
                ? 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-400/30'
                : 'bg-slate-200/75 dark:bg-white/10 text-slate-700 dark:text-slate-200'
            }`}
          >
            Л
          </span>
          <span className="text-sm font-semibold whitespace-nowrap">Ліва</span>
        </button>

        {/* Right breast — direct timer start */}
        <button
          type="button"
          disabled={isSaving}
          onClick={() => {
            triggerHaptic(15);
            onStartBreastTimer('feed_right');
          }}
          className={`relative min-h-[92px] rounded-2xl px-2 pt-6 pb-3 flex flex-col items-center justify-center gap-1.5 border transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer ${
            suggestRight
              ? 'bg-sky-50/90 hover:bg-sky-100/80 dark:bg-sky-500/15 dark:hover:bg-sky-500/20 border-sky-400/70 dark:border-sky-400/50 dark:border-t-sky-300/40 text-sky-950 dark:text-sky-100 shadow-xs'
              : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#162032]/90 dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 dark:border-t-white/10 text-slate-900 dark:text-slate-100'
          }`}
        >
          {lastWasRight && (
            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold tracking-tight leading-none bg-slate-200/90 dark:bg-slate-700/90 text-slate-600 dark:text-slate-300">
              Остання
            </span>
          )}
          {suggestRight && (
            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-bold tracking-tight leading-none bg-sky-500/15 dark:bg-sky-400/25 text-sky-700 dark:text-sky-300">
              Наступна
            </span>
          )}
          <span
            aria-hidden="true"
            className={`w-10 h-10 rounded-full flex items-center justify-center text-base font-bold tracking-tight ${
              suggestRight
                ? 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-400/30'
                : 'bg-slate-200/75 dark:bg-white/10 text-slate-700 dark:text-slate-200'
            }`}
          >
            П
          </span>
          <span className="text-sm font-semibold whitespace-nowrap">Права</span>
        </button>

        {/* Bottle */}
        <button
          type="button"
          disabled={isSaving}
          onClick={() => {
            triggerHaptic(15);
            onOpenBottle();
          }}
          className="min-h-[92px] rounded-2xl px-2 pt-6 pb-3 flex flex-col items-center justify-center gap-1.5 border bg-slate-50 hover:bg-slate-100 dark:bg-[#162032]/90 dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 dark:border-t-white/10 text-slate-900 dark:text-slate-100 transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="w-10 h-10 rounded-full flex items-center justify-center bg-sky-500/15 text-sky-600 dark:text-sky-400"
          >
            <Milk className="w-5 h-5" strokeWidth={1.75} />
          </span>
          <span className="text-sm font-semibold whitespace-nowrap">Пляшечка</span>
        </button>
      </div>

      {/* Optional 1-tap instant log without timer */}
      <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/50 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={isSaving}
          onClick={() => {
            triggerHaptic(15);
            onLogBreastInstant(nextSuggestedSide);
          }}
          className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-300 transition-all duration-150 active:scale-95 text-left cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Записати без таймера</span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              triggerHaptic(15);
              onLogBreastInstant('feed_left');
            }}
            className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold border transition-all duration-150 active:scale-95 cursor-pointer ${
              suggestLeft
                ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-300/70 dark:border-sky-400/40 text-sky-800 dark:text-sky-200'
                : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-600 dark:text-slate-300'
            }`}
          >
            Ліва
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              triggerHaptic(15);
              onLogBreastInstant('feed_right');
            }}
            className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold border transition-all duration-150 active:scale-95 cursor-pointer ${
              suggestRight
                ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-300/70 dark:border-sky-400/40 text-sky-800 dark:text-sky-200'
                : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-600 dark:text-slate-300'
            }`}
          >
            Права
          </button>
        </div>
      </div>
    </section>
  );
};
