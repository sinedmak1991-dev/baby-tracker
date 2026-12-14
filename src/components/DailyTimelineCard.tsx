import React, { useMemo, useState } from 'react';
import { Clock, X } from 'lucide-react';
import type { BabyEvent } from '../types';
import { addDaysLocal } from '../utils/analytics';
import { triggerHaptic } from '../utils/haptics';
import {
  formatBottleUnit,
  formatClockTime,
  formatDurationUk,
  formatFeedingDurationUk,
  getStartOfDay,
  pad2,
} from '../utils/time';

interface DailyTimelineCardProps {
  events: BabyEvent[];
  nowMs: number;
}

interface SleepSegment {
  key: string;
  event: BabyEvent;
  dayLabel: string;
  leftPct: number;
  widthPct: number;
  continuesFromPrev: boolean;
  continuesToNext: boolean;
  isOngoing: boolean;
}

interface AwakeSegment {
  key: string;
  dayLabel: string;
  startMs: number;
  endMs: number;
  endsAtMidnight: boolean;
  isCurrentAwake: boolean;
  leftPct: number;
  widthPct: number;
}

interface FeedMarker {
  key: string;
  event: BabyEvent;
  dayLabel: string;
  leftPct: number;
}

interface TimelineDayRow {
  dayStart: number;
  label: string;
  isToday: boolean;
  awakeSegments: AwakeSegment[];
  sleepSegments: SleepSegment[];
  feedMarkers: FeedMarker[];
}

type SelectedTimelineItem =
  | {
      kind: 'event';
      key: string;
      dayLabel: string;
      event: BabyEvent;
    }
  | {
      kind: 'awake';
      key: string;
      dayLabel: string;
      startMs: number;
      endMs: number;
      endsAtMidnight: boolean;
      isCurrentAwake: boolean;
    };

const WEEKDAYS_UK = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const HOUR_TICKS = [
  { hour: 0, label: '00:00', pct: 0 },
  { hour: 4, label: '04:00', pct: (4 / 24) * 100 },
  { hour: 8, label: '08:00', pct: (8 / 24) * 100 },
  { hour: 12, label: '12:00', pct: 50 },
  { hour: 16, label: '16:00', pct: (16 / 24) * 100 },
  { hour: 20, label: '20:00', pct: (20 / 24) * 100 },
  { hour: 24, label: '24:00', pct: 100 },
];

const GUIDE_LINES_PCT = HOUR_TICKS.slice(1, -1).map((t) => t.pct);

function formatSelectedEventDetails(event: BabyEvent, nowMs: number): string {
  if (event.type === 'sleep') {
    const startStr = formatClockTime(event.startTime);
    if (event.endTime === null) {
      const dur = formatDurationUk(Math.max(0, nowMs - event.startTime));
      return `Сон: з ${startStr} (триває · ${dur})`;
    }
    const endMs = event.endTime ?? event.startTime;
    const dur = formatDurationUk(Math.max(0, endMs - event.startTime));
    return `Сон: ${startStr} – ${formatClockTime(endMs)} (${dur})`;
  }

  const timeStr = formatClockTime(event.startTime);
  if (event.type === 'feed_bottle') {
    const amountText = event.amountMl
      ? ` ${event.amountMl} ${formatBottleUnit(event.unit)}`
      : '';
    return `Годування: Пляшечка${amountText} о ${timeStr}`;
  }

  const sideName = event.type === 'feed_left' ? 'Ліва грудь' : 'Права грудь';
  if (event.endTime === null) {
    const dur = formatFeedingDurationUk(Math.max(0, nowMs - event.startTime));
    return `Годування: ${sideName} (триває · ${dur}) з ${timeStr}`;
  }
  if (typeof event.endTime === 'number') {
    const dur = formatFeedingDurationUk(Math.max(0, event.endTime - event.startTime));
    return `Годування: ${sideName} • ${dur} (${timeStr}–${formatClockTime(event.endTime)})`;
  }
  if (typeof event.durationSeconds === 'number' && event.durationSeconds > 0) {
    const dur = formatFeedingDurationUk(event.durationSeconds * 1000);
    return `Годування: ${sideName} • ${dur} о ${timeStr}`;
  }
  return `Годування: ${sideName} о ${timeStr}`;
}

function formatAwakeDetails(
  startMs: number,
  endMs: number,
  endsAtMidnight: boolean,
  isCurrentAwake: boolean
): string {
  const startStr = formatClockTime(startMs);
  const endStr = isCurrentAwake
    ? 'зараз'
    : endsAtMidnight
      ? '24:00'
      : formatClockTime(endMs);
  const dur = formatDurationUk(Math.max(0, endMs - startMs));
  return `Не спить: ${startStr} – ${endStr} (${dur})`;
}

export const DailyTimelineCard: React.FC<DailyTimelineCardProps> = ({
  events,
  nowMs,
}) => {
  const [selected, setSelected] = useState<SelectedTimelineItem | null>(null);

  const todayStart = getStartOfDay(nowMs);
  const todayEnd = addDaysLocal(todayStart, 1);
  const nowPctToday = Math.min(
    100,
    Math.max(0, ((nowMs - todayStart) / Math.max(1, todayEnd - todayStart)) * 100)
  );

  const rows: TimelineDayRow[] = useMemo(() => {
    const result: TimelineDayRow[] = [];

    for (let offset = 0; offset >= -6; offset--) {
      const dayStart = addDaysLocal(todayStart, offset);
      const dayEnd = addDaysLocal(dayStart, 1);
      const dayDurationMs = Math.max(1, dayEnd - dayStart);
      const effectiveEnd = Math.min(dayEnd, nowMs);
      const isToday = offset === 0;

      const d = new Date(dayStart);
      const label = isToday
        ? 'Сьогодні'
        : `${WEEKDAYS_UK[d.getDay()]} ${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`;

      const sleepSegments: SleepSegment[] = [];
      const clippedSleeps: { start: number; end: number }[] = [];
      const feedMarkers: FeedMarker[] = [];

      for (const ev of events) {
        if (ev.type === 'sleep') {
          const start = ev.startTime;
          const end = ev.endTime ?? nowMs;
          if (end <= dayStart || start >= effectiveEnd) continue;

          const segStart = Math.max(start, dayStart);
          const segEnd = Math.min(end, effectiveEnd);
          if (segEnd <= segStart) continue;

          clippedSleeps.push({ start: segStart, end: segEnd });

          const rawLeft = ((segStart - dayStart) / dayDurationMs) * 100;
          const rawWidth = ((segEnd - segStart) / dayDurationMs) * 100;
          const leftPct = Math.max(0, Math.min(99.2, rawLeft));
          const widthPct = Math.min(100 - leftPct, Math.max(0.8, rawWidth));

          sleepSegments.push({
            key: `sleep-${ev.id}-${dayStart}`,
            event: ev,
            dayLabel: label,
            leftPct,
            widthPct,
            continuesFromPrev: start < dayStart,
            continuesToNext: end > dayEnd,
            isOngoing: ev.endTime === null && isToday,
          });
        } else if (
          ev.type === 'feed_left' ||
          ev.type === 'feed_right' ||
          ev.type === 'feed_bottle'
        ) {
          if (ev.startTime < dayStart || ev.startTime >= dayEnd) continue;
          const rawLeft = ((ev.startTime - dayStart) / dayDurationMs) * 100;
          const leftPct = Math.max(1.2, Math.min(98.8, rawLeft));

          feedMarkers.push({
            key: `feed-${ev.id}-${dayStart}`,
            event: ev,
            dayLabel: label,
            leftPct,
          });
        }
      }

      // Compute exact awake segments as complement of merged sleeps in [dayStart, effectiveEnd]
      clippedSleeps.sort((a, b) => a.start - b.start);
      const mergedSleeps: { start: number; end: number }[] = [];
      for (const interval of clippedSleeps) {
        const last = mergedSleeps[mergedSleeps.length - 1];
        if (last && interval.start <= last.end) {
          last.end = Math.max(last.end, interval.end);
        } else {
          mergedSleeps.push({ start: interval.start, end: interval.end });
        }
      }

      const awakeSegments: AwakeSegment[] = [];
      let cursor = dayStart;
      for (const s of mergedSleeps) {
        if (s.start > cursor) {
          const leftPct = Math.max(0, ((cursor - dayStart) / dayDurationMs) * 100);
          const widthPct = Math.min(
            100 - leftPct,
            ((s.start - cursor) / dayDurationMs) * 100
          );
          if (widthPct > 0.15) {
            awakeSegments.push({
              key: `awake-${dayStart}-${cursor}`,
              dayLabel: label,
              startMs: cursor,
              endMs: s.start,
              endsAtMidnight: false,
              isCurrentAwake: false,
              leftPct,
              widthPct,
            });
          }
        }
        cursor = Math.max(cursor, s.end);
      }

      if (cursor < effectiveEnd) {
        const leftPct = Math.max(0, ((cursor - dayStart) / dayDurationMs) * 100);
        const widthPct = Math.min(
          100 - leftPct,
          ((effectiveEnd - cursor) / dayDurationMs) * 100
        );
        if (widthPct > 0.15) {
          awakeSegments.push({
            key: `awake-${dayStart}-${cursor}`,
            dayLabel: label,
            startMs: cursor,
            endMs: effectiveEnd,
            endsAtMidnight: !isToday && effectiveEnd === dayEnd,
            isCurrentAwake: isToday,
            leftPct,
            widthPct,
          });
        }
      }

      sleepSegments.sort((a, b) => a.leftPct - b.leftPct);
      feedMarkers.sort((a, b) => a.leftPct - b.leftPct);

      result.push({
        dayStart,
        label,
        isToday,
        awakeSegments,
        sleepSegments,
        feedMarkers,
      });
    }

    return result;
  }, [events, todayStart, nowMs]);

  // Keep selected item synced with live Firestore updates and 1s clock ticks
  const activeSelected = useMemo<SelectedTimelineItem | null>(() => {
    if (!selected) return null;
    if (selected.kind === 'event') {
      const fresh = events.find((ev) => ev.id === selected.event.id);
      if (!fresh) return null;
      return { ...selected, event: fresh };
    }
    for (const row of rows) {
      const freshAwake = row.awakeSegments.find((seg) => seg.key === selected.key);
      if (freshAwake) {
        return {
          kind: 'awake',
          key: freshAwake.key,
          dayLabel: freshAwake.dayLabel,
          startMs: freshAwake.startMs,
          endMs: freshAwake.endMs,
          endsAtMidnight: freshAwake.endsAtMidnight,
          isCurrentAwake: freshAwake.isCurrentAwake,
        };
      }
    }
    return null;
  }, [selected, events, rows]);

  const activeBannerClass = !activeSelected
    ? ''
    : activeSelected.kind === 'awake'
      ? 'bg-emerald-50/90 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-950 dark:text-emerald-100'
      : activeSelected.event.type === 'sleep'
        ? 'bg-indigo-50/90 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-400/30 text-indigo-950 dark:text-indigo-100'
        : 'bg-amber-50/90 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30 text-amber-950 dark:text-amber-100';

  const activeBannerText = !activeSelected
    ? ''
    : activeSelected.kind === 'awake'
      ? formatAwakeDetails(
          activeSelected.startMs,
          activeSelected.endMs,
          activeSelected.endsAtMidnight,
          activeSelected.isCurrentAwake
        )
      : formatSelectedEventDetails(activeSelected.event, nowMs);

  return (
    <section
      aria-label="Шкала доби за останні 7 днів"
      className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-4 sm:p-5"
    >
      <div className="flex items-baseline justify-between gap-2 mb-3.5">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Clock className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Шкала доби</span>
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          таймлайн за 7 днів
        </span>
      </div>

      {/* Hour Axis Header */}
      <div className="flex items-center gap-2 mb-1.5">
        <div className="w-[58px] shrink-0" aria-hidden="true" />
        <div className="relative flex-1 h-4 select-none">
          {HOUR_TICKS.map((tick) => (
            <span
              key={tick.hour}
              style={{ left: `${tick.pct}%` }}
              className={`absolute top-0 text-[9px] sm:text-[10px] font-mono tabular-nums text-slate-400 dark:text-slate-500 leading-none ${
                tick.hour === 0
                  ? 'translate-x-0'
                  : tick.hour === 24
                    ? '-translate-x-full'
                    : '-translate-x-1/2'
              }`}
            >
              {tick.label}
            </span>
          ))}
        </div>
      </div>

      {/* 7 Daily 24-Hour Rows */}
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.dayStart} className="flex items-center gap-2">
            {/* Day Label */}
            <span
              className={`w-[58px] shrink-0 text-[11px] font-semibold tabular-nums leading-tight truncate ${
                row.isToday
                  ? 'text-indigo-700 dark:text-indigo-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {row.label}
            </span>

            {/* 24h Track Bar */}
            <div className="relative flex-1 h-7 rounded-xl bg-slate-100/90 dark:bg-[#131d2e] border border-slate-200/80 dark:border-slate-700/50 overflow-hidden">
              {/* Awake Segments (Soft Green Bars — up to nowMs on Today) */}
              {row.awakeSegments.map((seg) => {
                const isSelected = activeSelected?.key === seg.key;
                return (
                  <button
                    key={seg.key}
                    type="button"
                    aria-label={formatAwakeDetails(
                      seg.startMs,
                      seg.endMs,
                      seg.endsAtMidnight,
                      seg.isCurrentAwake
                    )}
                    onClick={() => {
                      triggerHaptic(10);
                      setSelected((prev) =>
                        prev?.key === seg.key
                          ? null
                          : {
                              kind: 'awake',
                              key: seg.key,
                              dayLabel: seg.dayLabel,
                              startMs: seg.startMs,
                              endMs: seg.endMs,
                              endsAtMidnight: seg.endsAtMidnight,
                              isCurrentAwake: seg.isCurrentAwake,
                            }
                      );
                    }}
                    style={{
                      left: `${seg.leftPct}%`,
                      width: `${seg.widthPct}%`,
                    }}
                    className={`absolute top-1 bottom-1 z-10 cursor-pointer transition bg-emerald-500/35 hover:bg-emerald-500/45 dark:bg-emerald-500/35 dark:hover:bg-emerald-500/45 ${
                      isSelected
                        ? 'ring-2 ring-inset ring-emerald-900 dark:ring-white z-20 bg-emerald-500/50 dark:bg-emerald-500/50'
                        : ''
                    }`}
                  />
                );
              })}

              {/* Subtle vertical 4-hour guide lines */}
              {GUIDE_LINES_PCT.map((pct) => (
                <div
                  key={pct}
                  aria-hidden="true"
                  style={{ left: `${pct}%` }}
                  className="pointer-events-none absolute top-0 bottom-0 border-l border-slate-900/10 dark:border-slate-200/10 z-10"
                />
              ))}

              {/* Current time subtle indicator on Today's row */}
              {row.isToday && (
                <div
                  aria-hidden="true"
                  style={{ left: `${nowPctToday}%` }}
                  className="pointer-events-none absolute top-0 bottom-0 w-[1.5px] bg-slate-500/80 dark:bg-slate-300/70 z-20"
                />
              )}

              {/* Sleep Segments (Indigo / Blue Bars) */}
              {row.sleepSegments.map((seg) => {
                const isSelected = activeSelected?.key === seg.key;
                const radiusClass =
                  seg.continuesFromPrev && seg.continuesToNext
                    ? 'rounded-none'
                    : seg.continuesFromPrev
                      ? 'rounded-r-md'
                      : seg.continuesToNext
                        ? 'rounded-l-md'
                        : 'rounded-md';

                return (
                  <button
                    key={seg.key}
                    type="button"
                    aria-label={formatSelectedEventDetails(seg.event, nowMs)}
                    onClick={() => {
                      triggerHaptic(10);
                      setSelected((prev) =>
                        prev?.key === seg.key
                          ? null
                          : {
                              kind: 'event',
                              key: seg.key,
                              dayLabel: seg.dayLabel,
                              event: seg.event,
                            }
                      );
                    }}
                    style={{
                      left: `${seg.leftPct}%`,
                      width: `${seg.widthPct}%`,
                    }}
                    className={`absolute top-1 bottom-1 z-20 cursor-pointer transition ${radiusClass} ${
                      seg.isOngoing
                        ? 'bg-indigo-500 dark:bg-indigo-400 animate-pulse'
                        : 'bg-indigo-600/90 hover:bg-indigo-600 dark:bg-indigo-500/90 dark:hover:bg-indigo-400'
                    } ${
                      isSelected
                        ? 'ring-2 ring-slate-900 dark:ring-white z-30 brightness-110'
                        : ''
                    }`}
                  />
                );
              })}

              {/* Feeding Markers (Bright Yellow/Amber Dots + Vertical Tick on top) */}
              {row.feedMarkers.map((marker) => {
                const isSelected = activeSelected?.key === marker.key;
                return (
                  <button
                    key={marker.key}
                    type="button"
                    aria-label={formatSelectedEventDetails(marker.event, nowMs)}
                    onClick={() => {
                      triggerHaptic(10);
                      setSelected((prev) =>
                        prev?.key === marker.key
                          ? null
                          : {
                              kind: 'event',
                              key: marker.key,
                              dayLabel: marker.dayLabel,
                              event: marker.event,
                            }
                      );
                    }}
                    style={{ left: `${marker.leftPct}%` }}
                    className="absolute top-0 bottom-0 -translate-x-1/2 w-5 z-30 flex items-center justify-center group cursor-pointer focus:outline-none"
                  >
                    <span
                      aria-hidden="true"
                      className={`absolute top-0.5 bottom-0.5 w-[2px] rounded-full transition ${
                        isSelected
                          ? 'bg-yellow-300 opacity-100'
                          : 'bg-amber-400/90 dark:bg-yellow-300/85 group-hover:bg-yellow-300'
                      }`}
                    />
                    <span
                      aria-hidden="true"
                      className={`relative rounded-full bg-amber-400 dark:bg-yellow-300 border border-slate-900/50 dark:border-slate-950/80 shadow-xs transition ${
                        isSelected
                          ? 'w-3 h-3 ring-2 ring-slate-900 dark:ring-white scale-110'
                          : 'w-2.5 h-2.5 group-hover:scale-110'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Compact 3-Color Legend */}
      <div className="mt-3.5 pt-3 border-t border-slate-200/70 dark:border-slate-700/50 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-3 h-2.5 rounded-sm bg-indigo-600/90 dark:bg-indigo-500/90 inline-block shrink-0"
            />
            <span>Сон</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-3 h-2.5 rounded-sm bg-emerald-500/45 border border-emerald-500/40 inline-block shrink-0"
            />
            <span>Не спить</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full bg-amber-400 dark:bg-yellow-300 border border-slate-900/40 dark:border-slate-950/70 inline-block shrink-0"
            />
            <span>Годування</span>
          </span>
        </div>

        {!activeSelected && (
          <span className="text-[10px] text-slate-400 dark:text-slate-500">
            Натисніть для деталей
          </span>
        )}
      </div>

      {/* Interactive Tap Tooltip Banner */}
      {activeSelected && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-2.5 rounded-2xl px-3.5 py-2.5 border flex items-center justify-between gap-2.5 animate-fadeIn ${activeBannerClass}`}
        >
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-wide opacity-75">
              {activeSelected.dayLabel}
            </p>
            <p className="text-xs font-bold leading-snug tabular-nums mt-0.5 break-words">
              {activeBannerText}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(10);
              setSelected(null);
            }}
            aria-label="Сховати підказку"
            className="min-h-[36px] min-w-[36px] -mr-1 flex items-center justify-center rounded-xl opacity-70 hover:opacity-100 transition-all duration-150 active:scale-95 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
};
