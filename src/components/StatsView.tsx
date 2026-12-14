import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleDot,
  ClipboardList,
  Copy,
  Droplet,
} from 'lucide-react';
import type { BabyEvent, GrowthRecord } from '../types';
import { triggerHaptic } from '../utils/haptics';
import {
  formatClockTime,
  formatDayLabel,
  formatDurationUk,
  formatFeedingDurationUk,
  getEventLabel,
  getStartOfDay,
} from '../utils/time';
import {
  addDaysLocal,
  calculateDailySummary,
  calculateLast7DaysSleep,
  formatSelectedDayTitle,
  pluralizeUk,
} from '../utils/analytics';
import { EventRow } from './EventRow';
import { GrowthCard } from './GrowthCard';
import { DailyTimelineCard } from './DailyTimelineCard';

interface StatsViewProps {
  events: BabyEvent[];
  growthRecords: GrowthRecord[];
  nowMs: number;
  selectedDayStart?: number;
  onSelectDayStart?: (dayStart: number) => void;
  onEdit: (event: BabyEvent) => void;
  onDelete: (event: BabyEvent) => void;
  onAddGrowth: (record: {
    startTime: number;
    weightGrams?: number;
    heightCm?: number;
    headCm?: number;
  }) => void;
  onDeleteGrowth: (id: string) => void;
  onNotify: (message: string) => void;
}

type HistoryScope = 'day' | 'all30';

export const StatsView: React.FC<StatsViewProps> = ({
  events,
  growthRecords,
  nowMs,
  selectedDayStart: controlledDayStart,
  onSelectDayStart,
  onEdit,
  onDelete,
  onAddGrowth,
  onDeleteGrowth,
  onNotify,
}) => {
  const todayStart = getStartOfDay(nowMs);
  const [internalDayStart, setInternalDayStart] = useState<number>(todayStart);
  const selectedDayStart = controlledDayStart ?? internalDayStart;
  const setSelectedDayStart = (updater: number | ((prev: number) => number)) => {
    const next = typeof updater === 'function' ? updater(selectedDayStart) : updater;
    if (onSelectDayStart) {
      onSelectDayStart(next);
    } else {
      setInternalDayStart(next);
    }
  };
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [historyScope, setHistoryScope] = useState<HistoryScope>('day');
  const [copiedJustNow, setCopiedJustNow] = useState<boolean>(false);
  const [chartMounted, setChartMounted] = useState<boolean>(false);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setChartMounted(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const isToday = selectedDayStart >= todayStart;

  const summary = useMemo(
    () => calculateDailySummary(events, selectedDayStart, nowMs),
    [events, selectedDayStart, nowMs]
  );

  const sevenDayData = useMemo(
    () => calculateLast7DaysSleep(events, nowMs),
    [events, nowMs]
  );

  // All events for the selected day in chronological order (00:00 -> 23:59)
  const selectedDayEvents = useMemo(() => {
    const dayEnd = addDaysLocal(selectedDayStart, 1);
    return events
      .filter((ev) => {
        if (ev.type === 'sleep') {
          const end = ev.endTime ?? nowMs;
          return end > selectedDayStart && ev.startTime < dayEnd;
        }
        return ev.startTime >= selectedDayStart && ev.startTime < dayEnd;
      })
      .sort((a, b) => a.startTime - b.startTime);
  }, [events, selectedDayStart, nowMs]);

  // All 30-day loaded events grouped by date (newest day first)
  const all30DayGroups = useMemo(() => {
    const groups: { dayStart: number; items: BabyEvent[] }[] = [];
    for (const ev of events) {
      const dayStart = getStartOfDay(ev.startTime);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.dayStart === dayStart) {
        lastGroup.items.push(ev);
      } else {
        groups.push({ dayStart, items: [ev] });
      }
    }
    return groups;
  }, [events]);

  const maxChartHours = useMemo(() => {
    const maxVal = Math.max(...sevenDayData.days.map((d) => d.hours), 0);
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
  if (summary.totalBreastDurationMs > 0) {
    feedDetails.push(`грудь ${formatFeedingDurationUk(summary.totalBreastDurationMs)}`);
  }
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

  const buildDoctorReportText = (): string => {
    const dateHeader = new Date(selectedDayStart).toLocaleDateString('uk-UA', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const lines: string[] = [
      `Звіт за ${dateHeader}`,
      '',
      'Підсумки доби:',
      `• Загальний сон: ${sleepPrimary} (${sleepSecondary})`,
      `• Середнє вікно неспання: ${wakePrimary}`,
      `• Годування: ${feedPrimary}${feedDetails.length > 0 ? ` (${feedDetails.join(', ')})` : ''}`,
      `• Підгузки: ${summary.wetDiaperCount} мокрих, ${summary.dirtyDiaperCount} брудних`,
      '',
      `Хронологія подій (${selectedDayEvents.length}):`,
    ];

    if (selectedDayEvents.length === 0) {
      lines.push('— Записів за цей день немає');
    } else {
      for (const ev of selectedDayEvents) {
        const label = getEventLabel(ev);
        const isTimed =
          ev.type === 'sleep' ||
          ((ev.type === 'feed_left' || ev.type === 'feed_right') &&
            ev.endTime !== undefined);

        if (isTimed) {
          if (ev.type === 'sleep') {
            const duration = formatDurationUk(
              Math.max(0, (ev.endTime ?? nowMs) - ev.startTime)
            );
            const timeRange =
              ev.endTime === null
                ? `з ${formatClockTime(ev.startTime)} (${duration}, триває)`
                : `${formatClockTime(ev.startTime)}–${formatClockTime(ev.endTime!)} (${duration})`;
            lines.push(`${timeRange} — ${label}`);
          } else if (ev.endTime === null) {
            const duration = formatFeedingDurationUk(Math.max(0, nowMs - ev.startTime));
            lines.push(`з ${formatClockTime(ev.startTime)} (${duration}) — ${label}`);
          } else {
            const duration = formatFeedingDurationUk(
              Math.max(0, ev.endTime! - ev.startTime)
            );
            lines.push(
              `${formatClockTime(ev.startTime)}–${formatClockTime(ev.endTime!)} (${duration}) — ${label}`
            );
          }
        } else {
          lines.push(`${formatClockTime(ev.startTime)} — ${label}`);
        }
      }
    }

    return lines.join('\n');
  };

  const handleCopyDoctorReport = async () => {
    const report = buildDoctorReportText();
    let copied = false;

    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(report);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = report;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedJustNow(true);
      onNotify('Звіт для лікаря скопійовано');
      window.setTimeout(() => setCopiedJustNow(false), 2200);
    } else {
      onNotify('Не вдалося скопіювати звіт');
    }
  };

  const dayEventsCount = selectedDayEvents.length;
  const dayEventsWord = pluralizeUk(dayEventsCount, 'подія', 'події', 'подій');

  return (
    <div className="space-y-4">
      {/* Date Navigator */}
      <section
        aria-label="Вибір дати"
        className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-2"
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(12);
              setSelectedDayStart((prev) => addDaysLocal(prev, -1));
            }}
            aria-label="Попередній день"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-white/10 transition-all duration-150 active:scale-95 cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(12);
              setSelectedDayStart(todayStart);
            }}
            className="flex-1 min-h-[44px] rounded-2xl px-2 flex flex-col items-center justify-center hover:bg-slate-50 dark:hover:bg-white/5 transition-all duration-150 active:scale-95 cursor-pointer"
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
            onClick={() => {
              triggerHaptic(12);
              setSelectedDayStart((prev) => {
                const next = addDaysLocal(prev, 1);
                return next > todayStart ? todayStart : next;
              });
            }}
            aria-label="Наступний день"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-2xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-slate-100 dark:hover:bg-white/10 transition-all duration-150 active:scale-95 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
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
          <div className="rounded-2xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-4 flex flex-col justify-between">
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
          <div className="rounded-2xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-4 flex flex-col justify-between">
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
          <div className="rounded-2xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-4 flex flex-col justify-between">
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
          <div className="rounded-2xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-4 flex flex-col justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Підгузки
            </p>
            <div className="mt-2">
              <div className="flex items-center gap-3 text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums leading-snug">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-6 h-6 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0"
                  >
                    <Droplet className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </span>
                  <span>{summary.wetDiaperCount}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-6 h-6 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0"
                  >
                    <CircleDot className="w-3.5 h-3.5" strokeWidth={1.75} />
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
        className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-4 sm:p-5"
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
          <div className="relative h-44 grid grid-cols-7 gap-1.5 sm:gap-2 items-end">
            {avgLineBottomPct !== null && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-amber-400/60 dark:border-amber-400/45 z-10 transition-opacity duration-500"
                style={{
                  bottom: `${avgLineBottomPct}%`,
                  opacity: chartMounted ? 1 : 0,
                }}
              />
            )}

            {sevenDayData.days.map((day) => {
              const heightPct =
                day.hours > 0
                  ? Math.max(6, Math.min(100, (day.hours / maxChartHours) * 100))
                  : 0;
              const isSelected = day.dayStart === selectedDayStart;
              const labelText = day.hours > 0 ? day.hours.toFixed(1) : '0';

              return (
                <button
                  key={day.dayStart}
                  type="button"
                  onClick={() => {
                    triggerHaptic(12);
                    setSelectedDayStart(day.dayStart);
                  }}
                  aria-label={`${day.weekdayShort} ${day.dateShort}: ${formatDurationUk(day.totalSleepMs)}`}
                  className="h-full flex flex-col items-center justify-end group focus:outline-none active:scale-95 transition-transform duration-150 cursor-pointer"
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
                      className={`w-full max-w-[34px] rounded-t-xl transition-all duration-500 ease-out ${
                        day.hours === 0
                          ? 'h-1.5 rounded-full bg-slate-200 dark:bg-slate-700/60'
                          : isSelected
                            ? 'bg-gradient-to-t from-indigo-600 to-indigo-500 dark:from-indigo-500 dark:to-indigo-300 shadow-sm shadow-indigo-500/30'
                            : 'bg-indigo-400/65 dark:bg-indigo-500/45 group-hover:bg-indigo-500/80 dark:group-hover:bg-indigo-400/70'
                      }`}
                      style={
                        day.hours > 0
                          ? { height: chartMounted ? `${heightPct}%` : '0%' }
                          : undefined
                      }
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/50 grid grid-cols-7 gap-1.5 sm:gap-2">
            {sevenDayData.days.map((day) => {
              const isSelected = day.dayStart === selectedDayStart;
              return (
                <button
                  key={day.dayStart}
                  type="button"
                  onClick={() => {
                    triggerHaptic(12);
                    setSelectedDayStart(day.dayStart);
                  }}
                  className={`flex flex-col items-center py-0.5 rounded-lg transition-all duration-150 active:scale-95 cursor-pointer ${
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

      {/* 7-Day 24-Hour Pattern Timeline */}
      <DailyTimelineCard events={events} nowMs={nowMs} />

      {/* Anthropometry & Growth Card */}
      <GrowthCard
        records={growthRecords}
        nowMs={nowMs}
        onAddRecord={onAddGrowth}
        onDeleteRecord={onDeleteGrowth}
      />

      {/* Detailed History Toggle & Expandable Section */}
      <section aria-label="Детальна історія подій" className="space-y-3">
        <button
          type="button"
          aria-expanded={isHistoryOpen}
          onClick={() => {
            triggerHaptic(15);
            setIsHistoryOpen((prev) => !prev);
          }}
          className="w-full min-h-[56px] rounded-2xl px-4 bg-gradient-to-b from-white to-slate-50/90 hover:from-slate-50 hover:to-slate-100/80 dark:from-slate-800/95 dark:to-[#131d2f] dark:hover:from-slate-800 dark:hover:to-[#1b273d] border border-slate-200/80 dark:border-slate-700/60 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] flex items-center justify-between gap-3 text-left transition-all duration-150 active:scale-95 cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            <ClipboardList className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              Історія за обраний день ({dayEventsCount} {dayEventsWord})
            </span>
          </span>
          {isHistoryOpen ? (
            <ChevronUp className="w-5 h-5 text-slate-400 shrink-0" />
          ) : (
            <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
          )}
        </button>

        {isHistoryOpen && (
          <div className="space-y-3 animate-fadeIn">
            {/* Compact 2-mode scope switcher */}
            <div
              role="tablist"
              aria-label="Період історії"
              className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-[#131d2f] border border-transparent dark:border-white/5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={historyScope === 'day'}
                onClick={() => {
                  triggerHaptic(12);
                  setHistoryScope('day');
                }}
                className={`min-h-[40px] rounded-xl text-xs font-semibold transition-all duration-150 active:scale-95 whitespace-nowrap cursor-pointer ${
                  historyScope === 'day'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs dark:border-t dark:border-white/10'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                За обраний день
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={historyScope === 'all30'}
                onClick={() => {
                  triggerHaptic(12);
                  setHistoryScope('all30');
                }}
                className={`min-h-[40px] rounded-xl text-xs font-semibold transition-all duration-150 active:scale-95 whitespace-nowrap cursor-pointer ${
                  historyScope === 'all30'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs dark:border-t dark:border-white/10'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Вся історія (30 днів)
              </button>
            </div>

            {/* Copy Doctor Report Button */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(15);
                handleCopyDoctorReport();
              }}
              className="w-full min-h-[48px] rounded-2xl px-4 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 border border-indigo-200/80 dark:border-indigo-400/30 dark:border-t-indigo-300/30 text-indigo-800 dark:text-indigo-200 text-xs font-bold flex items-center justify-center gap-2 transition-all duration-150 active:scale-95 cursor-pointer"
            >
              {copiedJustNow ? (
                <>
                  <Check className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>Звіт за {selectedDayTitle.toLowerCase()} скопійовано</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span>Скопіювати звіт для лікаря ({selectedDayTitle})</span>
                </>
              )}
            </button>

            {/* Mode 1: Selected Day Chronological Feed */}
            {historyScope === 'day' ? (
              selectedDayEvents.length === 0 ? (
                <div className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm p-6 text-center">
                  <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                    За {selectedDayTitle.toLowerCase()} записів немає
                  </p>
                </div>
              ) : (
                <div className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] divide-y divide-slate-200/70 dark:divide-slate-700/50 overflow-hidden">
                  {selectedDayEvents.map((ev) => (
                    <EventRow
                      key={ev.id}
                      event={ev}
                      nowMs={nowMs}
                      onEdit={onEdit}
                      onDelete={onDelete}
                    />
                  ))}
                </div>
              )
            ) : all30DayGroups.length === 0 ? (
              <div className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm p-6 text-center">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  За останні 30 днів записів ще немає
                </p>
              </div>
            ) : (
              /* Mode 2: Full 30-Day Grouped History */
              <div className="space-y-4">
                {all30DayGroups.map((group) => (
                  <div key={group.dayStart}>
                    <div className="flex items-center justify-between px-1 mb-2">
                      <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {formatDayLabel(group.dayStart, nowMs)}
                      </h3>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                        {group.items.length}{' '}
                        {pluralizeUk(group.items.length, 'запис', 'записи', 'записів')}
                      </span>
                    </div>
                    <div className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] divide-y divide-slate-200/70 dark:divide-slate-700/50 overflow-hidden">
                      {group.items.map((ev) => (
                        <EventRow
                          key={ev.id}
                          event={ev}
                          nowMs={nowMs}
                          onEdit={onEdit}
                          onDelete={onDelete}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
