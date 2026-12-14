import { COLLECTION_NAME } from '../firebase';
import type { BabyEvent, GrowthRecord, PlannedVisit } from '../types';
import { addDaysLocal, calculateDailySummary, type DailySummary } from './analytics';
import {
  formatBottleUnit,
  formatClockTime,
  formatDurationUk,
  formatFeedingDurationUk,
  getEventLabel,
  getStartOfDay,
  pad2,
} from './time';

export const LAST_BACKUP_STORAGE_KEY = 'baby-tracker-last-backup-at';

export type ReportPeriod = '1d' | '7d' | '14d' | '30d' | 'all';

const WEEKDAYS_UK = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

export function formatShortDateUk(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
}

export function formatDateTimeUk(ms: number): string {
  const d = new Date(ms);
  return `${formatShortDateUk(ms)}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatIsoDateLocal(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function getLastBackupTimestamp(): number | null {
  try {
    const raw = localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveLastBackupTimestamp(ms: number): void {
  try {
    localStorage.setItem(LAST_BACKUP_STORAGE_KEY, String(ms));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

/** Generate and download malyatko-backup-YYYY-MM-DD.json */
export function downloadJsonBackup(
  events: BabyEvent[],
  wakeWindowMinutes: number,
  growthRecords: GrowthRecord[] = [],
  birthDate: string | null = null,
  plannedVisits: PlannedVisit[] = []
): { filename: string; exportedAt: number } {
  const exportedAt = Date.now();
  const dateSlug = formatIsoDateLocal(exportedAt);
  const filename = `malyatko-backup-${dateSlug}.json`;

  const sortedEvents = [...events].sort((a, b) => b.startTime - a.startTime);
  const sortedGrowth = [...growthRecords].sort((a, b) => b.startTime - a.startTime);
  const sortedPlans = [...plannedVisits].sort((a, b) => a.scheduledAt - b.scheduledAt);

  const payload = {
    app: 'Малятко — Трекер сну та годування',
    collection: COLLECTION_NAME,
    exportedAt: new Date(exportedAt).toISOString(),
    exportedAtLocal: formatDateTimeUk(exportedAt),
    birthDate,
    wakeWindowMinutes,
    totalEvents: sortedEvents.length,
    totalGrowthRecords: sortedGrowth.length,
    totalPlannedVisits: sortedPlans.length,
    plannedVisits: sortedPlans,
    growthRecords: sortedGrowth,
    events: sortedEvents,
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  saveLastBackupTimestamp(exportedAt);

  return { filename, exportedAt };
}

export interface ReportDayRow {
  dayStart: number;
  dateLabel: string;
  weekdayLabel: string;
  summary: DailySummary;
  temperatures: string[];
  medicines: string[];
  vitamins: string[];
  notesCount: number;
  events: BabyEvent[];
}

export interface PediatricianReportData {
  period: ReportPeriod;
  periodLabel: string;
  rangeStart: number;
  rangeEnd: number;
  days: ReportDayRow[];
  filteredEvents: BabyEvent[];
  labTests: BabyEvent[];
  highlightedEvents: BabyEvent[];
  avgSleepMsPerDay: number;
  totalFeeds: number;
  totalBreastFeeds: number;
  totalBottleFeeds: number;
  totalBottleMl: number;
  totalBottleG: number;
  totalWetDiapers: number;
  totalDirtyDiapers: number;
  totalTempCount: number;
  totalMedCount: number;
  totalVitaminCount: number;
  totalNoteCount: number;
  totalLabTestCount: number;
}

export function buildPediatricianReport(
  events: BabyEvent[],
  period: ReportPeriod,
  referenceNowMs: number,
  focusDayStartMs?: number
): PediatricianReportData {
  const todayStart = getStartOfDay(referenceNowMs);

  let rangeStart: number;
  let rangeEnd: number = referenceNowMs;
  let endDayStart: number = todayStart;
  let periodLabel: string;

  if (period === '1d') {
    const targetDayStart =
      typeof focusDayStartMs === 'number'
        ? Math.min(getStartOfDay(focusDayStartMs), todayStart)
        : todayStart;
    const isTargetToday = targetDayStart >= todayStart;
    rangeStart = targetDayStart;
    endDayStart = targetDayStart;
    rangeEnd = isTargetToday
      ? referenceNowMs
      : addDaysLocal(targetDayStart, 1) - 1;
    periodLabel = isTargetToday ? 'За 1 день (сьогодні)' : 'За 1 день';
  } else if (period === '7d') {
    rangeStart = addDaysLocal(todayStart, -6);
    periodLabel = 'За останні 7 днів';
  } else if (period === '14d') {
    rangeStart = addDaysLocal(todayStart, -13);
    periodLabel = 'За останні 14 днів';
  } else if (period === '30d') {
    rangeStart = addDaysLocal(todayStart, -29);
    periodLabel = 'За останні 30 днів';
  } else {
    periodLabel = 'За весь завантажений період';
    if (events.length > 0) {
      let minStart = events[0].startTime;
      for (const ev of events) {
        if (ev.startTime < minStart) minStart = ev.startTime;
      }
      rangeStart = getStartOfDay(minStart);
    } else {
      rangeStart = todayStart;
    }
  }

  // Include events within [rangeStart, rangeEnd] plus any sleep overlapping into rangeStart
  const filteredEvents = events
    .filter((ev) => {
      if (ev.type === 'sleep') {
        const end = ev.endTime ?? referenceNowMs;
        return end > rangeStart && ev.startTime <= rangeEnd;
      }
      return ev.startTime >= rangeStart && ev.startTime <= rangeEnd;
    })
    .sort((a, b) => a.startTime - b.startTime);

  // Build ordered list of days from endDayStart backwards down to rangeStart
  const dayStarts: number[] = [];
  let cursor = endDayStart;
  let safety = 0;
  while (cursor >= rangeStart && safety < 400) {
    dayStarts.push(cursor);
    cursor = addDaysLocal(cursor, -1);
    safety += 1;
  }

  const days: ReportDayRow[] = [];

  for (const dayStart of dayStarts) {
    const dayEnd = addDaysLocal(dayStart, 1);
    const dayEvents = filteredEvents
      .filter((ev) => {
        if (ev.type === 'sleep') {
          const end = ev.endTime ?? referenceNowMs;
          return end > dayStart && ev.startTime < dayEnd;
        }
        return ev.startTime >= dayStart && ev.startTime < dayEnd;
      })
      .sort((a, b) => a.startTime - b.startTime);

    // For 30d / all periods, skip completely empty older days to keep PDF concise
    // Always preserve all rows for 1d (1 row), 7d (7 rows), and 14d (14 rows)
    if ((period === '30d' || period === 'all') && dayEvents.length === 0) {
      continue;
    }

    const summary = calculateDailySummary(events, dayStart, referenceNowMs);
    const temperatures: string[] = [];
    const medicines: string[] = [];
    const vitamins: string[] = [];
    let notesCount = 0;

    for (const ev of dayEvents) {
      if (ev.type === 'temperature') {
        const val =
          typeof ev.temperatureC === 'number'
            ? `${ev.temperatureC.toFixed(1)} °C`
            : 'виміряно';
        temperatures.push(`${val} (${formatClockTime(ev.startTime)})`);
      } else if (ev.type === 'medicine') {
        medicines.push(ev.noteText ? ev.noteText : 'Ліки');
      } else if (ev.type === 'vitamin_d') {
        vitamins.push(ev.noteText ? ev.noteText : 'Вітаміни');
      } else if (ev.type === 'note') {
        notesCount += 1;
      }
    }

    const d = new Date(dayStart);
    days.push({
      dayStart,
      dateLabel: formatShortDateUk(dayStart),
      weekdayLabel: WEEKDAYS_UK[d.getDay()],
      summary,
      temperatures,
      medicines,
      vitamins,
      notesCount,
      events: dayEvents,
    });
  }

  const daysWithSleep = days.filter((d) => d.summary.totalSleepMs > 0);
  const avgSleepMsPerDay =
    daysWithSleep.length > 0
      ? daysWithSleep.reduce((sum, d) => sum + d.summary.totalSleepMs, 0) /
        daysWithSleep.length
      : 0;

  let totalFeeds = 0;
  let totalBreastFeeds = 0;
  let totalBottleFeeds = 0;
  let totalBottleMl = 0;
  let totalBottleG = 0;
  let totalWetDiapers = 0;
  let totalDirtyDiapers = 0;
  let totalTempCount = 0;
  let totalMedCount = 0;
  let totalVitaminCount = 0;
  let totalNoteCount = 0;

  for (const d of days) {
    totalFeeds += d.summary.feedCount;
    totalBreastFeeds += d.summary.breastFeedCount;
    totalBottleFeeds += d.summary.bottleFeedCount;
    totalBottleMl += d.summary.totalBottleMl;
    totalBottleG += d.summary.totalBottleG;
    totalWetDiapers += d.summary.wetDiaperCount;
    totalDirtyDiapers += d.summary.dirtyDiaperCount;
  }

  const highlightedEvents: BabyEvent[] = [];
  const labTests: BabyEvent[] = [];
  for (const ev of filteredEvents) {
    if (ev.type === 'temperature') {
      totalTempCount += 1;
      highlightedEvents.push(ev);
    } else if (ev.type === 'medicine') {
      totalMedCount += 1;
      highlightedEvents.push(ev);
    } else if (ev.type === 'vitamin_d') {
      totalVitaminCount += 1;
      highlightedEvents.push(ev);
    } else if (ev.type === 'note') {
      totalNoteCount += 1;
      highlightedEvents.push(ev);
    } else if (ev.type === 'visit') {
      highlightedEvents.push(ev);
    } else if (ev.type === 'lab_test') {
      labTests.push(ev);
    }
  }

  // Show highlighted medical events & lab tests newest-first so doctor sees most recent first
  highlightedEvents.sort((a, b) => b.startTime - a.startTime);
  labTests.sort((a, b) => b.startTime - a.startTime);

  return {
    period,
    periodLabel,
    rangeStart,
    rangeEnd,
    days,
    filteredEvents,
    labTests,
    highlightedEvents,
    avgSleepMsPerDay,
    totalFeeds,
    totalBreastFeeds,
    totalBottleFeeds,
    totalBottleMl,
    totalBottleG,
    totalWetDiapers,
    totalDirtyDiapers,
    totalTempCount,
    totalMedCount,
    totalVitaminCount,
    totalNoteCount,
    totalLabTestCount: labTests.length,
  };
}

export function formatEventTimeRange(ev: BabyEvent, referenceNowMs: number): string {
  const startStr = formatClockTime(ev.startTime);
  if (ev.type === 'sleep') {
    if (ev.endTime === null) {
      const dur = formatDurationUk(Math.max(0, referenceNowMs - ev.startTime));
      return `${startStr} – триває (${dur})`;
    }
    if (typeof ev.endTime === 'number') {
      const dur = formatDurationUk(Math.max(0, ev.endTime - ev.startTime));
      return `${startStr}–${formatClockTime(ev.endTime)} (${dur})`;
    }
  }
  if (ev.type === 'feed_left' || ev.type === 'feed_right') {
    if (ev.endTime === null) {
      const dur = formatFeedingDurationUk(Math.max(0, referenceNowMs - ev.startTime));
      return `${startStr} – триває (${dur})`;
    }
    if (typeof ev.endTime === 'number') {
      const dur = formatFeedingDurationUk(Math.max(0, ev.endTime - ev.startTime));
      return `${startStr}–${formatClockTime(ev.endTime)} (${dur})`;
    }
    if (typeof ev.durationSeconds === 'number' && ev.durationSeconds > 0) {
      return `${startStr} (${formatFeedingDurationUk(ev.durationSeconds * 1000)})`;
    }
  }
  return startStr;
}

export function formatReportEventDescription(ev: BabyEvent): string {
  if (ev.type === 'feed_bottle') {
    return ev.amountMl
      ? `Пляшечка: ${ev.amountMl} ${formatBottleUnit(ev.unit)}`
      : 'Пляшечка';
  }
  if (ev.type === 'lab_test') {
    const title = ev.labTitle || 'Аналіз';
    const statusText = ev.labStatus === 'abnormal' ? 'Є відхилення' : 'В межах норми';
    const summary = ev.noteText?.trim();
    return summary ? `${title} (${statusText}) — ${summary}` : `${title} (${statusText})`;
  }
  return getEventLabel(ev);
}
