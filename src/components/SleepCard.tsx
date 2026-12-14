import React from 'react';
import { Clock } from 'lucide-react';
import type { BabyEvent } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { formatClockTime, formatDurationUk, formatStopwatch } from '../utils/time';

interface SleepCardProps {
  activeSleep: BabyEvent | null;
  lastCompletedSleep: BabyEvent | null;
  wakeWindowMinutes: number;
  nowMs: number;
  isSaving: boolean;
  onToggleSleep: () => void;
}

const WARNING_LEAD_MS = 10 * 60 * 1000; // 10 minutes before target wake window

export const SleepCard: React.FC<SleepCardProps> = ({
  activeSleep,
  lastCompletedSleep,
  wakeWindowMinutes,
  nowMs,
  isSaving,
  onToggleSleep,
}) => {
  const isSleeping = activeSleep !== null;

  const timerMs = isSleeping
    ? Math.max(0, nowMs - activeSleep.startTime)
    : lastCompletedSleep?.endTime
      ? Math.max(0, nowMs - lastCompletedSleep.endTime)
      : null;

  const targetMs = wakeWindowMinutes * 60 * 1000;
  const remainingMs = !isSleeping && timerMs !== null ? targetMs - timerMs : null;
  const isSleepSoon = remainingMs !== null && remainingMs <= WARNING_LEAD_MS;
  const isExceeded = remainingMs !== null && remainingMs <= 0;

  const progressRatio =
    !isSleeping && timerMs !== null && targetMs > 0
      ? Math.min(1, timerMs / targetMs)
      : 0;

  const statusText = isSleeping ? 'Зараз спить' : 'Не спить';

  const sideTimeText = isSleeping
    ? `З ${formatClockTime(activeSleep.startTime)}`
    : lastCompletedSleep?.endTime
      ? `Прокинувся о ${formatClockTime(lastCompletedSleep.endTime)}`
      : 'Перший запис';

  const wakeDetailText = (() => {
    if (isSleeping) return 'Тривалість поточного сну';
    if (timerMs === null) return `Вікно неспання · норма ${wakeWindowMinutes} хв`;
    if (isExceeded) {
      const overMs = Math.abs(remainingMs!);
      return overMs >= 60_000
        ? `Норму ${wakeWindowMinutes} хв перевищено на ${formatDurationUk(overMs)}`
        : `Норму ${wakeWindowMinutes} хв досягнуто`;
    }
    if (isSleepSoon) {
      const minsLeft = Math.max(1, Math.ceil(remainingMs! / 60_000));
      return `До норми ${wakeWindowMinutes} хв залишилось ~${minsLeft} хв`;
    }
    return `Вікно неспання · норма ${wakeWindowMinutes} хв`;
  })();

  const cardSurfaceClass = isSleeping
    ? 'bg-gradient-to-b from-indigo-50/90 to-white dark:from-[#1f294d] dark:to-[#131b36] border-indigo-300/80 dark:border-indigo-400/35 dark:border-t-indigo-200/30 animate-ambient-sleep'
    : isSleepSoon
      ? 'bg-gradient-to-b from-amber-50/85 to-white dark:from-[#2a2216] dark:to-[#191611] border-amber-300/90 dark:border-amber-400/40 dark:border-t-amber-200/25 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(245,158,11,0.28)]'
      : 'bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)]';

  return (
    <section
      aria-label="Контроль сну"
      className={`rounded-3xl border p-5 transition-all duration-300 ${cardSurfaceClass}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className={`inline-flex items-center gap-2 text-sm font-semibold ${
            isSleeping
              ? 'text-indigo-700 dark:text-indigo-300'
              : isSleepSoon
                ? 'text-amber-800 dark:text-amber-300'
                : 'text-slate-800 dark:text-slate-200'
          }`}
        >
          {isSleeping && (
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="animate-live-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 dark:bg-violet-400" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-500 dark:bg-indigo-300 shadow-[0_0_8px_rgba(129,140,248,0.85)]" />
            </span>
          )}
          <span>{statusText}</span>
        </span>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
          {sideTimeText}
        </span>
      </div>

      <div className="my-5 text-center">
        <div
          className={`font-mono tabular-nums text-[2.75rem] sm:text-[3rem] leading-none font-semibold tracking-tight transition-colors ${
            isSleeping
              ? 'text-indigo-950 dark:text-indigo-100'
              : isSleepSoon
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {timerMs !== null ? formatStopwatch(timerMs) : '00:00:00'}
        </div>

        {isSleepSoon && (
          <div className="mt-2.5 inline-flex items-center justify-center gap-1.5 text-sm font-bold text-amber-700 dark:text-amber-300">
            <Clock className="w-4 h-4 shrink-0" />
            <span>Пора готуватися до сну</span>
          </div>
        )}

        <p
          className={`mt-1.5 text-xs font-medium tabular-nums ${
            isSleepSoon
              ? 'text-amber-800/80 dark:text-amber-200/80'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {wakeDetailText}
        </p>

        {!isSleeping && timerMs !== null && (
          <div className="mt-3.5 mx-auto max-w-[240px] h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800/90 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isSleepSoon ? 'bg-amber-400' : 'bg-indigo-500/80 dark:bg-indigo-400/80'
              }`}
              style={{ width: `${Math.round(progressRatio * 100)}%` }}
            />
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={isSaving}
        onClick={() => {
          triggerHaptic(15);
          onToggleSleep();
        }}
        className={`w-full min-h-[58px] rounded-2xl px-5 text-base font-bold tracking-tight flex items-center justify-center gap-2.5 transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer ${
          isSleeping
            ? 'bg-gradient-to-b from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-slate-950 shadow-md shadow-amber-500/20'
            : isSleepSoon
              ? 'bg-gradient-to-b from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-slate-950 shadow-md shadow-amber-500/20'
              : 'bg-gradient-to-b from-indigo-500 to-indigo-600 hover:from-indigo-400 hover:to-indigo-500 text-white shadow-md shadow-indigo-500/25'
        }`}
      >
        {isSleeping ? (
          <>
            <span aria-hidden="true" className="text-xl leading-none">
              ☀️
            </span>
            <span>Прокинувся</span>
          </>
        ) : (
          <>
            <span aria-hidden="true" className="text-xl leading-none">
              💤
            </span>
            <span>Почати сон</span>
          </>
        )}
      </button>
    </section>
  );
};
