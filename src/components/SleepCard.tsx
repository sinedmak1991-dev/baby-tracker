import React from 'react';
import { Clock, Moon, Sun } from 'lucide-react';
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
const SLEEP_CYCLE_REF_MS = 90 * 60 * 1000; // Soft 90-min reference arc during active sleep

const RING_SIZE = 216;
const RING_STROKE = 5;
const RING_RADIUS = (RING_SIZE - RING_STROKE * 2) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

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

  const progressRatio = (() => {
    if (timerMs === null) return 0;
    if (isSleeping) {
      // Smoothly sweeps along a calming 90-min sleep cycle arc (min 6% visible so ring feels live)
      return Math.max(0.06, Math.min(1, timerMs / SLEEP_CYCLE_REF_MS));
    }
    if (targetMs <= 0) return 0;
    return Math.min(1, Math.max(0, timerMs / targetMs));
  })();

  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - progressRatio);

  const ringStrokeColor = isSleeping
    ? 'var(--theme-accent-from)'
    : isExceeded
      ? '#fb923c'
      : isSleepSoon
        ? '#f59e0b'
        : 'var(--theme-accent-from)';

  const statusText = isSleeping ? 'Зараз спить' : 'Не спить';

  const sideTimeText = isSleeping
    ? `З ${formatClockTime(activeSleep.startTime)}`
    : lastCompletedSleep?.endTime
      ? `Прокинувся о ${formatClockTime(lastCompletedSleep.endTime)}`
      : 'Перший запис';

  const ringSubLabel = (() => {
    if (isSleeping) return 'Тривалість сну';
    if (timerMs === null) return `Норма ${wakeWindowMinutes} хв`;
    if (isExceeded) {
      const overMs = Math.abs(remainingMs!);
      return overMs >= 60_000
        ? `+${formatDurationUk(overMs)} понад норму`
        : 'Норму досягнуто';
    }
    if (isSleepSoon) {
      const minsLeft = Math.max(1, Math.ceil(remainingMs! / 60_000));
      return `Ще ~${minsLeft} хв до сну`;
    }
    const minsLeft = Math.max(1, Math.ceil(remainingMs! / 60_000));
    return `Норма ${wakeWindowMinutes} хв · ~${minsLeft} хв`;
  })();

  const cardSurfaceClass = isSleeping
    ? 'theme-sleep-active animate-ambient-sleep'
    : isSleepSoon
      ? 'bg-gradient-to-b from-amber-50/90 to-white dark:from-[#261f14] dark:to-[#15120e] border-amber-400/35 border-t-amber-200/30 shadow-sm dark:shadow-[0_14px_32px_-16px_rgba(245,158,11,0.34)]'
      : 'theme-card';

  const radialGlowStyle: React.CSSProperties = isSleeping
    ? {
        background:
          'radial-gradient(circle, rgba(var(--theme-sleep-glow-rgb), 0.28) 0%, rgba(var(--theme-sleep-glow-rgb), 0.08) 45%, transparent 72%)',
      }
    : isSleepSoon
      ? {
          background:
            'radial-gradient(circle, rgba(245, 158, 11, 0.24) 0%, rgba(245, 158, 11, 0.06) 48%, transparent 72%)',
        }
      : {
          background:
            'radial-gradient(circle, rgba(var(--theme-sleep-glow-rgb), 0.14) 0%, rgba(var(--theme-sleep-glow-rgb), 0.04) 48%, transparent 72%)',
        };

  return (
    <section
      aria-label="Контроль сну"
      className={`relative overflow-hidden rounded-3xl border p-5 transition-all duration-300 ${cardSurfaceClass}`}
    >
      {/* Subtle atmospheric radial glow behind hero ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-[320px] h-[250px] rounded-full blur-2xl transition-opacity duration-500"
        style={radialGlowStyle}
      />

      <div className="relative z-10 flex items-center justify-between gap-3">
        <span
          className={`inline-flex items-center gap-2 text-sm font-semibold ${
            isSleeping
              ? 'text-[var(--theme-accent-text)]'
              : isSleepSoon
                ? 'text-amber-800 dark:text-amber-300'
                : 'text-slate-800 dark:text-slate-200'
          }`}
        >
          {isSleeping && (
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="animate-live-ping absolute inline-flex h-full w-full rounded-full bg-[var(--theme-accent-from)]" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[var(--theme-accent)]" />
            </span>
          )}
          <span>{statusText}</span>
        </span>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
          {sideTimeText}
        </span>
      </div>

      {/* Hero Circular Progress Ring + Live Timer */}
      <div className="relative z-10 my-4 flex flex-col items-center justify-center">
        <div className="relative w-[216px] h-[216px] flex items-center justify-center">
          <svg
            width={RING_SIZE}
            height={RING_SIZE}
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            className="-rotate-90"
            aria-hidden="true"
          >
            {/* Base subtle track ring */}
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              stroke="var(--theme-ring-track)"
              strokeWidth={RING_STROKE}
            />
            {/* Smooth progress arc */}
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              stroke={ringStrokeColor}
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset,stroke] duration-500 ease-out"
            />
          </svg>

          {/* Centered stopwatch digits & quiet status */}
          <div className="absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            <span
              aria-hidden="true"
              className={`mb-1.5 w-7 h-7 rounded-full flex items-center justify-center ${
                isSleeping
                  ? 'bg-[var(--theme-accent-soft)] text-[var(--theme-accent-text)]'
                  : isSleepSoon
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    : 'bg-slate-500/10 text-slate-500 dark:text-slate-400'
              }`}
            >
              {isSleeping ? (
                <Moon className="w-3.5 h-3.5" strokeWidth={2} />
              ) : isSleepSoon ? (
                <Clock className="w-3.5 h-3.5" strokeWidth={2} />
              ) : (
                <Sun className="w-3.5 h-3.5" strokeWidth={2} />
              )}
            </span>

            <div
              className={`font-mono tabular-nums text-[2.15rem] leading-none font-bold tracking-tight transition-colors ${
                isSleeping
                  ? 'text-slate-900 dark:text-slate-50'
                  : isSleepSoon
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-900 dark:text-slate-50'
              }`}
            >
              {timerMs !== null ? formatStopwatch(timerMs) : '00:00:00'}
            </div>

            <p
              className={`mt-2 text-[11px] font-semibold tabular-nums leading-tight ${
                isSleepSoon
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {ringSubLabel}
            </p>
          </div>
        </div>

        {isSleepSoon && (
          <div className="mt-2 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
            <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
            <span>Пора готуватися до сну</span>
          </div>
        )}
      </div>

      <button
        type="button"
        disabled={isSaving}
        onClick={() => {
          triggerHaptic(10);
          onToggleSleep();
        }}
        className={`relative z-10 w-full min-h-[56px] rounded-2xl px-5 text-base font-bold tracking-tight flex items-center justify-center gap-2.5 transition-all duration-150 active:scale-[0.96] disabled:opacity-60 cursor-pointer ${
          isSleeping
            ? 'bg-gradient-to-b from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-[#09090b] shadow-md shadow-amber-500/20'
            : isSleepSoon
              ? 'bg-gradient-to-b from-amber-300 to-amber-400 hover:from-amber-200 hover:to-amber-300 text-[#09090b] shadow-md shadow-amber-500/20'
              : 'theme-btn-primary shadow-md'
        }`}
      >
        {isSleeping ? (
          <>
            <Sun className="w-5 h-5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
            <span>Прокинувся</span>
          </>
        ) : (
          <>
            <Moon className="w-5 h-5 shrink-0" strokeWidth={1.85} aria-hidden="true" />
            <span>Почати сон</span>
          </>
        )}
      </button>
    </section>
  );
};
