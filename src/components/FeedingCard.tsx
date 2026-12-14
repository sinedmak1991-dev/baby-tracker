import React from 'react';
import { ArrowLeftRight, Check } from 'lucide-react';
import type { BabyEvent } from '../types';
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
        className="rounded-3xl border p-5 bg-sky-50/70 dark:bg-[#142538] border-sky-200/80 dark:border-sky-500/35 transition-colors duration-200"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-sky-800 dark:text-sky-300">
            Годування: {sideName}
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
            Тривалість годування груддю
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={onFinishFeeding}
            className="w-full min-h-[56px] rounded-2xl px-5 bg-sky-600 hover:bg-sky-500 dark:bg-sky-500 dark:hover:bg-sky-400 text-white dark:text-slate-950 text-base font-bold tracking-tight flex items-center justify-center gap-2 active:scale-[0.985] transition disabled:opacity-60 shadow-sm cursor-pointer"
          >
            <Check className="w-5 h-5 shrink-0" />
            <span>Завершити годування</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => onSwitchBreastSide(otherSide)}
            className="w-full min-h-[46px] rounded-2xl px-4 bg-white/80 hover:bg-white dark:bg-[#1e293b]/90 dark:hover:bg-[#263449] border border-sky-200/90 dark:border-sky-400/30 text-sky-900 dark:text-sky-200 text-xs font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4 shrink-0" />
            <span>{otherSideLabel}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Годування"
      className="rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-4 sm:p-5"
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
          onClick={() => onStartBreastTimer('feed_left')}
          className={`relative min-h-[88px] rounded-2xl px-2 pt-6 pb-3 flex flex-col items-center justify-center gap-1 border active:scale-[0.97] transition disabled:opacity-60 cursor-pointer ${
            suggestLeft
              ? 'bg-sky-50/90 hover:bg-sky-100/80 dark:bg-sky-500/15 dark:hover:bg-sky-500/20 border-sky-400/70 dark:border-sky-400/50 text-sky-950 dark:text-sky-100'
              : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100'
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
          <span aria-hidden="true" className="text-2xl leading-none">
            🤱
          </span>
          <span className="text-sm font-semibold whitespace-nowrap">Ліва</span>
        </button>

        {/* Right breast — direct timer start */}
        <button
          type="button"
          disabled={isSaving}
          onClick={() => onStartBreastTimer('feed_right')}
          className={`relative min-h-[88px] rounded-2xl px-2 pt-6 pb-3 flex flex-col items-center justify-center gap-1 border active:scale-[0.97] transition disabled:opacity-60 cursor-pointer ${
            suggestRight
              ? 'bg-sky-50/90 hover:bg-sky-100/80 dark:bg-sky-500/15 dark:hover:bg-sky-500/20 border-sky-400/70 dark:border-sky-400/50 text-sky-950 dark:text-sky-100'
              : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100'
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
          <span aria-hidden="true" className="text-2xl leading-none">
            🤱
          </span>
          <span className="text-sm font-semibold whitespace-nowrap">Права</span>
        </button>

        {/* Bottle */}
        <button
          type="button"
          disabled={isSaving}
          onClick={onOpenBottle}
          className="min-h-[88px] rounded-2xl px-2 pt-6 pb-3 flex flex-col items-center justify-center gap-1 border bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100 active:scale-[0.97] transition disabled:opacity-60 cursor-pointer"
        >
          <span aria-hidden="true" className="text-2xl leading-none">
            🍼
          </span>
          <span className="text-sm font-semibold whitespace-nowrap">Пляшечка</span>
        </button>
      </div>

      {/* Optional 1-tap instant log without timer */}
      <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/50 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={isSaving}
          onClick={() => onLogBreastInstant(nextSuggestedSide)}
          className="min-h-[36px] text-xs font-medium text-slate-500 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-300 active:opacity-75 transition text-left cursor-pointer"
        >
          ⚡ Записати без таймера
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => onLogBreastInstant('feed_left')}
            className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold border active:scale-[0.95] transition cursor-pointer ${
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
            onClick={() => onLogBreastInstant('feed_right')}
            className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold border active:scale-[0.95] transition cursor-pointer ${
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
