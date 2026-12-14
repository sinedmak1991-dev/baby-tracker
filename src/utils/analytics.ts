import type { BabyEvent } from '../types';
import { getStartOfDay, pad2 } from './time';

export interface DailySummary {
  dayStart: number;
  dayEnd: number;
  totalSleepMs: number;
  sleepCount: number;
  avgWakeWindowMs: number | null;
  wakeWindowCount: number;
  feedCount: number;
  breastFeedCount: number;
  totalBreastDurationMs: number;
  timedBreastFeedCount: number;
  bottleFeedCount: number;
  totalBottleMl: number;
  totalBottleG: number;
  avgFeedIntervalMs: number | null;
  wetDiaperCount: number;
  dirtyDiaperCount: number;
}

export interface SevenDaySleepPoint {
  dayStart: number;
  weekdayShort: string;
  dateShort: string;
  totalSleepMs: number;
  hours: number;
  isToday: boolean;
}

const WEEKDAYS_UK = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function pluralizeUk(
  n: number,
  one: string,
  few: string,
  many: string
): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 19) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

export function addDaysLocal(dayStartMs: number, deltaDays: number): number {
  const d = new Date(dayStartMs);
  d.setDate(d.getDate() + deltaDays);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function formatSelectedDayTitle(dayStartMs: number, nowMs: number): string {
  const todayStart = getStartOfDay(nowMs);
  const yesterdayStart = addDaysLocal(todayStart, -1);

  if (dayStartMs === todayStart) return 'Сьогодні';
  if (dayStartMs === yesterdayStart) return 'Вчора';

  const d = new Date(dayStartMs);
  const nowYear = new Date(nowMs).getFullYear();
  const formatted = d.toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'short',
    ...(d.getFullYear() !== nowYear ? { year: 'numeric' } : {}),
  });
  return formatted.replace(/\.$/, '');
}

export function calculateDaySleepStats(
  events: BabyEvent[],
  dayStart: number,
  nowMs: number
): { totalSleepMs: number; sleepCount: number } {
  const dayEnd = addDaysLocal(dayStart, 1);
  const effectiveEnd = Math.min(dayEnd, nowMs);

  let totalSleepMs = 0;
  let sleepCount = 0;

  for (const ev of events) {
    if (ev.type !== 'sleep') continue;
    const start = ev.startTime;
    const end = ev.endTime ?? nowMs;

    if (end <= dayStart || start >= effectiveEnd) continue;

    const overlapStart = Math.max(start, dayStart);
    const overlapEnd = Math.min(end, effectiveEnd);
    if (overlapEnd > overlapStart) {
      totalSleepMs += overlapEnd - overlapStart;
      sleepCount += 1;
    }
  }

  return { totalSleepMs, sleepCount };
}

export function calculateDailySummary(
  events: BabyEvent[],
  dayStart: number,
  nowMs: number
): DailySummary {
  const dayEnd = addDaysLocal(dayStart, 1);
  const { totalSleepMs, sleepCount } = calculateDaySleepStats(
    events,
    dayStart,
    nowMs
  );

  // Average wake window between consecutive sleeps on this day
  const allSleeps = events
    .filter((ev) => ev.type === 'sleep')
    .sort((a, b) => a.startTime - b.startTime);

  const wakeWindows: number[] = [];
  const MAX_REASONABLE_WAKE_MS = 16 * 60 * 60 * 1000;

  for (let i = 1; i < allSleeps.length; i++) {
    const prev = allSleeps[i - 1];
    const curr = allSleeps[i];
    if (typeof prev.endTime !== 'number') continue;

    const gap = curr.startTime - prev.endTime;
    if (gap <= 0 || gap > MAX_REASONABLE_WAKE_MS) continue;

    // Count wake windows whose sleep onset falls on the selected day
    if (curr.startTime >= dayStart && curr.startTime < dayEnd) {
      wakeWindows.push(gap);
    }
  }

  const avgWakeWindowMs =
    wakeWindows.length > 0
      ? wakeWindows.reduce((sum, w) => sum + w, 0) / wakeWindows.length
      : null;

  // Feedings on the selected day
  const dayFeedings = events
    .filter(
      (ev) =>
        (ev.type === 'feed_left' ||
          ev.type === 'feed_right' ||
          ev.type === 'feed_bottle') &&
        ev.startTime >= dayStart &&
        ev.startTime < dayEnd
    )
    .sort((a, b) => a.startTime - b.startTime);

  let breastFeedCount = 0;
  let totalBreastDurationMs = 0;
  let timedBreastFeedCount = 0;
  let bottleFeedCount = 0;
  let totalBottleMl = 0;
  let totalBottleG = 0;
  const effectiveEnd = Math.min(dayEnd, nowMs);

  for (const feed of dayFeedings) {
    if (feed.type === 'feed_bottle') {
      bottleFeedCount += 1;
      if (typeof feed.amountMl === 'number') {
        if (feed.unit === 'g') {
          totalBottleG += feed.amountMl;
        } else {
          totalBottleMl += feed.amountMl;
        }
      }
    } else {
      breastFeedCount += 1;
      if (feed.endTime === null) {
        const dur = Math.max(0, effectiveEnd - feed.startTime);
        if (dur > 0) {
          totalBreastDurationMs += dur;
          timedBreastFeedCount += 1;
        }
      } else if (typeof feed.endTime === 'number') {
        const dur = Math.max(0, feed.endTime - feed.startTime);
        if (dur > 0) {
          totalBreastDurationMs += dur;
          timedBreastFeedCount += 1;
        }
      } else if (typeof feed.durationSeconds === 'number' && feed.durationSeconds > 0) {
        totalBreastDurationMs += feed.durationSeconds * 1000;
        timedBreastFeedCount += 1;
      }
    }
  }

  let avgFeedIntervalMs: number | null = null;
  if (dayFeedings.length >= 2) {
    let intervalSum = 0;
    for (let i = 1; i < dayFeedings.length; i++) {
      intervalSum += dayFeedings[i].startTime - dayFeedings[i - 1].startTime;
    }
    avgFeedIntervalMs = intervalSum / (dayFeedings.length - 1);
  }

  // Diapers on the selected day
  let wetDiaperCount = 0;
  let dirtyDiaperCount = 0;

  for (const ev of events) {
    if (ev.startTime < dayStart || ev.startTime >= dayEnd) continue;
    if (ev.type === 'diaper_wet') wetDiaperCount += 1;
    if (ev.type === 'diaper_dirty') dirtyDiaperCount += 1;
  }

  return {
    dayStart,
    dayEnd,
    totalSleepMs,
    sleepCount,
    avgWakeWindowMs,
    wakeWindowCount: wakeWindows.length,
    feedCount: dayFeedings.length,
    breastFeedCount,
    totalBreastDurationMs,
    timedBreastFeedCount,
    bottleFeedCount,
    totalBottleMl,
    totalBottleG,
    avgFeedIntervalMs,
    wetDiaperCount,
    dirtyDiaperCount,
  };
}

export function calculateLast7DaysSleep(
  events: BabyEvent[],
  nowMs: number
): {
  days: SevenDaySleepPoint[];
  weeklyAverageMs: number;
  recordedDaysCount: number;
} {
  const todayStart = getStartOfDay(nowMs);
  const days: SevenDaySleepPoint[] = [];

  for (let offset = -6; offset <= 0; offset++) {
    const dayStart = addDaysLocal(todayStart, offset);
    const d = new Date(dayStart);
    const { totalSleepMs } = calculateDaySleepStats(events, dayStart, nowMs);
    const hours = totalSleepMs / (1000 * 60 * 60);

    days.push({
      dayStart,
      weekdayShort: WEEKDAYS_UK[d.getDay()],
      dateShort: `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`,
      totalSleepMs,
      hours,
      isToday: offset === 0,
    });
  }

  const daysWithSleep = days.filter((d) => d.totalSleepMs > 0);
  const recordedDaysCount = daysWithSleep.length;
  const weeklyAverageMs =
    recordedDaysCount > 0
      ? daysWithSleep.reduce((sum, d) => sum + d.totalSleepMs, 0) /
        recordedDaysCount
      : 0;

  return {
    days,
    weeklyAverageMs,
    recordedDaysCount,
  };
}
