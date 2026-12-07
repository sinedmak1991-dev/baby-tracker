import React from 'react';
import { Clock } from 'lucide-react';
import type { BabyEvent } from '../types';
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
    ? 'bg-indigo-50/70 dark:bg-[#1b2541] border-indigo-200/80 dark:border-indigo-500/30'
    : isSleepSoon
      ? 'bg-amber-50/70 dark:bg-[#231e16] border-amber-300/90 dark:border-amber-500/40'
      : 'bg-white dark:bg-[#1e293b] border-slate-200/80 dark:border-slate-700/50';

  return (
    <section
      aria-label="Контроль сну"
      className={`rounded-3xl border p-5 transition-colors duration-200 ${cardSurfaceClass}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className={`text-sm font-semibold ${
            isSleeping
              ? 'text-indigo-700 dark:text-indigo-300'
              : isSleepSoon
                ? 'text-amber-800 dark:text-amber-300'
                : 'text-slate-800 dark:text-slate-200'
          }`}
        >
          {statusText}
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
          <div className="mt-3.5 mx-auto max-w-[240px] h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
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
        onClick={onToggleSleep}
        className={`w-full min-h-[58px] rounded-2xl px-5 text-base font-bold tracking-tight flex items-center justify-center gap-2.5 active:scale-[0.985] transition disabled:opacity-60 cursor-pointer ${
          isSleeping
            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm'
            : isSleepSoon
              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm'
              : 'bg-indigo-600 hover:bg-indigo-500 dark:bg-indigo-500 dark:hover:bg-indigo-400 text-white shadow-sm'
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
