import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { BabyEvent } from '../types';
import { formatDurationUk, getStartOfDay } from '../utils/time';
import {
  addDaysLocal,
  calculateDailySummary,
  calculateLast7DaysSleep,
  formatSelectedDayTitle,
  pluralizeUk,
} from '../utils/analytics';

interface StatsViewProps {
  events: BabyEvent[];
  nowMs: number;
}

export const StatsView: React.FC<StatsViewProps> = ({ events, nowMs }) => {
  const todayStart = getStartOfDay(nowMs);
  const [selectedDayStart, setSelectedDayStart] = useState<number>(todayStart);

  const isToday = selectedDayStart >= todayStart;

  const summary = useMemo(
    () => calculateDailySummary(events, selectedDayStart, nowMs),
    [events, selectedDayStart, nowMs]
  );

  const sevenDayData = useMemo(
    () => calculateLast7DaysSleep(events, nowMs),
    [events, nowMs]
  );

  const maxChartHours = useMemo(() => {
    const maxVal = Math.max(...sevenDayData.days.map((d) => d.hours), 0);
    // Keep a sensible visual scale (at least 12h or rounded up above max)
    return Math.max(12, Math.ceil(maxVal / 2) * 2);
  }, [sevenDayData.days]);

  const weeklyAvgHours = sevenDayData.weeklyAverageMs / (1000 * 60 * 60);
  const avgLineBottomPct =
    weeklyAvgHours > 0
      ? Math.min(100, Math.round((weeklyAvgHours / maxChartHours) * 100))
      : null;

  const selectedDayTitle = formatSelectedDayTitle(selectedDayStart, nowMs);

  const selectedFullDate = useMemo(() => {
    const d = new Date(selectedDayStart);
    return d.toLocaleDateString('uk-UA', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }, [selectedDayStart]);

  const sleepPrimary =
    summary.totalSleepMs >= 60_000
      ? formatDurationUk(summary.totalSleepMs)
      : summary.sleepCount > 0
        ? '< 1 хв'
        : '0 хв';

  const sleepSecondary =
    summary.sleepCount > 0
      ? `${summary.sleepCount} ${pluralizeUk(summary.sleepCount, 'сон', 'сни', 'снів')}`
      : 'Записів сну немає';

  const wakePrimary =
    summary.avgWakeWindowMs !== null
      ? formatDurationUk(summary.avgWakeWindowMs)
      : '—';

  const wakeSecondary =
    summary.wakeWindowCount > 0
      ? `За ${summary.wakeWindowCount} ${pluralizeUk(summary.wakeWindowCount, 'інтервал', 'інтервали', 'інтервалів')}`
      : 'Потрібно ≥ 2 сни';

  const feedPrimary =
    summary.feedCount > 0
      ? `${summary.feedCount} ${pluralizeUk(summary.feedCount, 'раз', 'рази', 'разів')}`
      : '0 разів';

  const feedDetails: string[] = [];
  if (summary.totalBottleMl > 0) {
    feedDetails.push(`${summary.totalBottleMl} мл`);
  }
  if (summary.totalBottleG > 0) {
    feedDetails.push(`${summary.totalBottleG} г`);
  }
  if (summary.avgFeedIntervalMs !== null) {
    feedDetails.push(`інтервал ${formatDurationUk(summary.avgFeedIntervalMs)}`);
  }

  const totalDiapers = summary.wetDiaperCount + summary.dirtyDiaperCount;

  return (
    <div className="space-y-4">
      {/* Date Navigator */}
      <section
        aria-label="Вибір дати"
        className="rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-2"
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedDayStart((prev) => addDaysLocal(prev, -1))}
            aria-label="Попередній день"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800 active:scale-[0.94] transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setSelectedDayStart(todayStart)}
            className="flex-1 min-h-[44px] rounded-2xl px-2 flex flex-col items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800/60 transition cursor-pointer"
            title="Повернутися до сьогодні"
          >
            <span className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight">
              {selectedDayTitle}
            </span>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 capitalize leading-tight mt-0.5">
              {selectedFullDate}
            </span>
          </button>

          <button
            type="button"
            disabled={isToday}
            onClick={() =>
              setSelectedDayStart((prev) => {
                const next = addDaysLocal(prev, 1);
                return next > todayStart ? todayStart : next;
              })
            }
            aria-label="Наступний день"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-slate-800 active:scale-[0.94] transition disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </section>

      {/* Daily Summary 4-Card Grid */}
      <section aria-label="Підсумки дня">
        <div className="flex items-baseline justify-between gap-2 px-1 mb-2.5">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Підсумки дня
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            00:00–23:59
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {/* Card 1: Total Sleep */}
          <div className="rounded-2xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-4 flex flex-col justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Загальний сон
            </p>
            <div className="mt-2">
              <p className="text-xl font-bold tracking-tight text-indigo-700 dark:text-indigo-300 tabular-nums leading-snug">
                {sleepPrimary}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {sleepSecondary}
              </p>
            </div>
          </div>

          {/* Card 2: Average Wake Window */}
          <div className="rounded-2xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-4 flex flex-col justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Середнє неспання
            </p>
            <div className="mt-2">
              <p className="text-xl font-bold tracking-tight text-amber-600 dark:text-amber-300 tabular-nums leading-snug">
                {wakePrimary}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {wakeSecondary}
              </p>
            </div>
          </div>

          {/* Card 3: Feedings */}
          <div className="rounded-2xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-4 flex flex-col justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Годування
            </p>
            <div className="mt-2">
              <p className="text-xl font-bold tracking-tight text-sky-700 dark:text-sky-300 tabular-nums leading-snug">
                {feedPrimary}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400 leading-snug tabular-nums">
                {feedDetails.length > 0
                  ? feedDetails.join(' · ')
                  : summary.feedCount === 1
                    ? '1 запис за добу'
                    : 'Записів немає'}
              </p>
            </div>
          </div>

          {/* Card 4: Diapers */}
          <div className="rounded-2xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-4 flex flex-col justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Підгузки
            </p>
            <div className="mt-2">
              <div className="flex items-center gap-3 text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums leading-snug">
                <span className="inline-flex items-center gap-1">
                  <span aria-hidden="true" className="text-base">
                    🧷
                  </span>
                  <span>{summary.wetDiaperCount}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span aria-hidden="true" className="text-base">
                    💩
                  </span>
                  <span>{summary.dirtyDiaperCount}</span>
                </span>
              </div>
              <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                {totalDiapers > 0
                  ? `Усього ${totalDiapers} · мокрі / брудні`
                  : 'Записів немає'}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 7-Day Sleep Bar Chart */}
      <section
        aria-label="Графік сну за 7 днів"
        className="rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-4 sm:p-5"
      >
        <div className="flex items-baseline justify-between gap-2 mb-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Сон за останні 7 днів
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            год / доба
          </span>
        </div>

        <div className="relative pt-6 pb-1">
          {/* Bar container */}
          <div className="relative h-44 grid grid-cols-7 gap-1.5 sm:gap-2 items-end">
            {/* Subtle dashed weekly average reference line */}
            {avgLineBottomPct !== null && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-amber-400/60 dark:border-amber-400/45 z-10"
                style={{ bottom: `${avgLineBottomPct}%` }}
              />
            )}

            {sevenDayData.days.map((day) => {
              const heightPct =
                day.hours > 0
                  ? Math.max(6, Math.min(100, (day.hours / maxChartHours) * 100))
                  : 0;
              const isSelected = day.dayStart === selectedDayStart;
              const labelText =
                day.hours > 0
                  ? day.hours >= 10
                    ? day.hours.toFixed(1)
                    : day.hours.toFixed(1)
                  : '0';

              return (
                <button
                  key={day.dayStart}
                  type="button"
                  onClick={() => setSelectedDayStart(day.dayStart)}
                  aria-label={`${day.weekdayShort} ${day.dateShort}: ${formatDurationUk(day.totalSleepMs)}`}
                  className="h-full flex flex-col items-center justify-end group focus:outline-none cursor-pointer"
                >
                  <span
                    className={`mb-1.5 text-[11px] font-mono tabular-nums font-semibold leading-none transition-colors ${
                      isSelected
                        ? 'text-indigo-700 dark:text-indigo-200'
                        : day.hours > 0
                          ? 'text-slate-600 dark:text-slate-300'
                          : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {labelText}
                  </span>

                  <div className="w-full h-36 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[34px] rounded-t-xl transition-all duration-300 ${
                        day.hours === 0
                          ? 'h-1.5 rounded-full bg-slate-200 dark:bg-slate-700/60'
                          : isSelected
                            ? 'bg-indigo-600 dark:bg-indigo-400'
                            : 'bg-indigo-400/65 dark:bg-indigo-500/45 group-hover:bg-indigo-500/80 dark:group-hover:bg-indigo-400/70'
                      }`}
                      style={day.hours > 0 ? { height: `${heightPct}%` } : undefined}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          {/* Day & Date X-Axis labels */}
          <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/50 grid grid-cols-7 gap-1.5 sm:gap-2">
            {sevenDayData.days.map((day) => {
              const isSelected = day.dayStart === selectedDayStart;
              return (
                <button
                  key={day.dayStart}
                  type="button"
                  onClick={() => setSelectedDayStart(day.dayStart)}
                  className={`flex flex-col items-center py-0.5 rounded-lg transition cursor-pointer ${
                    isSelected
                      ? 'text-indigo-700 dark:text-indigo-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span className="text-[11px] font-bold leading-tight">
                    {day.weekdayShort}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums opacity-80 leading-tight mt-0.5">
                    {day.dateShort}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Weekly Average Summary Footer */}
        <div className="mt-4 pt-3.5 border-t border-slate-200/70 dark:border-slate-700/50 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Середня тривалість сну за тиждень
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
              {sevenDayData.recordedDaysCount > 0
                ? `На основі ${sevenDayData.recordedDaysCount} ${pluralizeUk(
                    sevenDayData.recordedDaysCount,
                    'дня',
                    'днів',
                    'днів'
                  )} із записами`
                : 'Дані з’являться після першого сну'}
            </p>
          </div>
          <span className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
            {sevenDayData.weeklyAverageMs >= 60_000
              ? formatDurationUk(sevenDayData.weeklyAverageMs)
              : '—'}
          </span>
        </div>
      </section>
    </div>
  );
};
