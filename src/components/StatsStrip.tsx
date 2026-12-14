import React from 'react';
import type { BabyEvent } from '../types';
import {
  formatBottleUnit,
  formatClockTime,
  formatDurationUk,
  formatElapsedUk,
} from '../utils/time';

interface StatsStripProps {
  todaySleepMs: number;
  todaySleepCount: number;
  isSleeping: boolean;
  lastFeed: BabyEvent | null;
  nowMs: number;
}

export const StatsStrip: React.FC<StatsStripProps> = ({
  todaySleepMs,
  todaySleepCount,
  isSleeping,
  lastFeed,
  nowMs,
}) => {
  const sleepLabel =
    todaySleepMs < 60000 && todaySleepCount === 0
      ? '0 хв'
      : formatDurationUk(todaySleepMs);

  const sleepSubtext = isSleeping
    ? 'Зараз спить'
    : todaySleepCount === 0
      ? 'З 00:00 сьогодні'
      : `${todaySleepCount} ${
          todaySleepCount === 1
            ? 'сон'
            : todaySleepCount >= 2 && todaySleepCount <= 4
              ? 'сни'
              : 'снів'
        } сьогодні`;

  const isFeedActive =
    lastFeed !== null &&
    (lastFeed.type === 'feed_left' || lastFeed.type === 'feed_right') &&
    lastFeed.endTime === null;

  const feedElapsed = !lastFeed
    ? '—'
    : isFeedActive
      ? 'Зараз'
      : formatElapsedUk(nowMs - (lastFeed.endTime ?? lastFeed.startTime));

  const feedSubtext = (() => {
    if (!lastFeed) return 'Ще немає записів';
    const timeStr = formatClockTime(lastFeed.startTime);
    if (isFeedActive) {
      return lastFeed.type === 'feed_left' ? `Ліва · з ${timeStr}` : `Права · з ${timeStr}`;
    }
    if (lastFeed.type === 'feed_left') return `Ліва · ${timeStr}`;
    if (lastFeed.type === 'feed_right') return `Права · ${timeStr}`;
    if (lastFeed.type === 'feed_bottle') {
      return lastFeed.amountMl
        ? `${lastFeed.amountMl} ${formatBottleUnit(lastFeed.unit)} · ${timeStr}`
        : `Пляшечка · ${timeStr}`;
    }
    return timeStr;
  })();

  return (
    <section aria-label="Статистика за сьогодні" className="grid grid-cols-2 gap-3">
      <div className="rounded-2xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-4">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Сон за сьогодні
        </p>
        <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
          {sleepLabel}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
          {sleepSubtext}
        </p>
      </div>

      <div className="rounded-2xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-4">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Останнє годування
        </p>
        <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
          {feedElapsed}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
          {feedSubtext}
        </p>
      </div>
    </section>
  );
};
