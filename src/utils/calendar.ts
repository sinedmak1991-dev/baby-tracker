import type { PlannedVisit, PlannedVisitCategory } from '../types';
import { pluralizeUk } from './analytics';
import { formatIsoDateLocal } from './export';
import { formatClockTime, getStartOfDay, pad2 } from './time';

export interface VisitCategoryMeta {
  id: PlannedVisitCategory;
  label: string;
  shortLabel: string;
  badgeClass: string;
  pillClass: string;
}

export const PLANNED_VISIT_CATEGORIES: VisitCategoryMeta[] = [
  {
    id: 'pediatrician',
    label: 'Педіатр',
    shortLabel: 'Педіатр',
    badgeClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    pillClass:
      'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
  },
  {
    id: 'vaccine',
    label: 'Щеплення',
    shortLabel: 'Щеплення',
    badgeClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    pillClass:
      'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
  },
  {
    id: 'specialist',
    label: 'УЗД / Спеціаліст',
    shortLabel: 'УЗД / Спеціаліст',
    badgeClass: 'bg-violet-500/15 text-violet-600 dark:text-violet-400',
    pillClass:
      'bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25',
  },
  {
    id: 'labs',
    label: 'Аналізи',
    shortLabel: 'Аналізи',
    badgeClass: 'bg-teal-500/15 text-teal-600 dark:text-teal-400',
    pillClass:
      'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25',
  },
  {
    id: 'other',
    label: 'Інше',
    shortLabel: 'Інше',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    pillClass:
      'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25',
  },
];

const SHORT_MONTHS_UK = [
  'січ.',
  'лют.',
  'бер.',
  'квіт.',
  'трав.',
  'черв.',
  'лип.',
  'серп.',
  'вер.',
  'жовт.',
  'лист.',
  'груд.',
];

export function getVisitCategoryMeta(
  category: PlannedVisitCategory
): VisitCategoryMeta {
  return (
    PLANNED_VISIT_CATEGORIES.find((item) => item.id === category) ??
    PLANNED_VISIT_CATEGORIES[PLANNED_VISIT_CATEGORIES.length - 1]
  );
}

export function formatVisitShortDateUk(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()} ${SHORT_MONTHS_UK[d.getMonth()]}`;
}

export interface VisitCountdownInfo {
  label: string;
  isUrgent: boolean;
  isOverdue: boolean;
}

/**
 * Formats relative countdown for a scheduled visit in Ukrainian:
 * e.g. "Сьогодні о 10:30", "Завтра о 10:30", "Через 4 дні • 22 груд. о 10:30"
 */
export function formatVisitCountdownUk(
  scheduledAt: number,
  nowMs: number
): VisitCountdownInfo {
  const todayStart = getStartOfDay(nowMs);
  const visitDayStart = getStartOfDay(scheduledAt);
  const diffDays = Math.round((visitDayStart - todayStart) / 86_400_000);
  const timeStr = formatClockTime(scheduledAt);
  const shortDate = formatVisitShortDateUk(scheduledAt);

  if (diffDays < 0) {
    return {
      label: `Минув • ${shortDate} о ${timeStr}`,
      isUrgent: true,
      isOverdue: true,
    };
  }

  if (diffDays === 0) {
    const isOverdue = scheduledAt < nowMs;
    return {
      label: `Сьогодні о ${timeStr}`,
      isUrgent: true,
      isOverdue,
    };
  }

  if (diffDays === 1) {
    return {
      label: `Завтра о ${timeStr}`,
      isUrgent: true,
      isOverdue: false,
    };
  }

  const dayWord = pluralizeUk(diffDays, 'день', 'дні', 'днів');
  return {
    label: `Через ${diffDays} ${dayWord} • ${shortDate}, ${timeStr}`,
    isUrgent: diffDays <= 2,
    isOverdue: false,
  };
}

export function formatVisitDisplayTitle(visit: PlannedVisit): string {
  const catLabel = getVisitCategoryMeta(visit.category).label;
  const cleanTitle = visit.title.trim();
  if (!cleanTitle) return catLabel;
  if (cleanTitle.toLowerCase() === catLabel.toLowerCase()) return catLabel;
  return cleanTitle;
}

export function formatVisitHistorySummary(visit: PlannedVisit): string {
  const catLabel = getVisitCategoryMeta(visit.category).label;
  const cleanTitle = visit.title.trim();
  if (!cleanTitle || cleanTitle.toLowerCase() === catLabel.toLowerCase()) {
    return catLabel;
  }
  return `${catLabel}: ${cleanTitle}`;
}

function formatIcsUtcDateTime(ms: number): string {
  const d = new Date(ms);
  return (
    `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}` +
    `T${pad2(d.getUTCHours())}${pad2(d.getUTCMinutes())}${pad2(d.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

/**
 * Fold iCalendar lines to <= 75 octets per RFC 5545 while keeping UTF-8 characters intact.
 */
function foldIcsLine(line: string): string {
  if (line.length <= 70) return line;
  const parts: string[] = [];
  let cursor = 0;
  let chunkSize = 70;
  while (cursor < line.length) {
    const slice = line.slice(cursor, cursor + chunkSize);
    parts.push(cursor === 0 ? slice : ` ${slice}`);
    cursor += chunkSize;
    chunkSize = 69;
  }
  return parts.join('\r\n');
}

/**
 * Generates an RFC 5545 .ics calendar file with 2 built-in VALARM notifications:
 * 24 hours before (-P1D) and 2 hours before (-PT2H).
 */
export function buildVisitIcsContent(visit: PlannedVisit): string {
  const catLabel = getVisitCategoryMeta(visit.category).label;
  const summaryRaw =
    visit.title.trim() &&
    visit.title.trim().toLowerCase() !== catLabel.toLowerCase()
      ? `Малятко · ${catLabel}: ${visit.title.trim()}`
      : `Малятко · ${catLabel}`;

  const descriptionLines = [
    `Категорія: ${catLabel}`,
    visit.title.trim() ? `Деталі: ${visit.title.trim()}` : '',
    'Створено в додатку «Малятко»',
  ].filter(Boolean);

  const startMs = visit.scheduledAt;
  const endMs = startMs + 60 * 60 * 1000; // Default 1-hour appointment block
  const nowUtc = formatIcsUtcDateTime(Date.now());
  const uid = `malyatko-visit-${visit.id}@malyatko.app`;

  const rawLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Malyatko//Baby Tracker Visits//UK',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowUtc}`,
    `DTSTART:${formatIcsUtcDateTime(startMs)}`,
    `DTEND:${formatIcsUtcDateTime(endMs)}`,
    `SUMMARY:${escapeIcsText(summaryRaw)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join('\n'))}`,
    `CATEGORIES:${escapeIcsText(catLabel)}`,
    'STATUS:CONFIRMED',
    // Alarm 1: 24 hours before
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P1D',
    `DESCRIPTION:${escapeIcsText(`Завтра: ${summaryRaw}`)}`,
    'END:VALARM',
    // Alarm 2: 2 hours before
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT2H',
    `DESCRIPTION:${escapeIcsText(`Через 2 години: ${summaryRaw}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${rawLines.map(foldIcsLine).join('\r\n')}\r\n`;
}

/** Triggers download / calendar import of the generated .ics file */
export function downloadVisitIcs(visit: PlannedVisit): { filename: string } {
  const icsContent = buildVisitIcsContent(visit);
  const dateSlug = formatIsoDateLocal(visit.scheduledAt);
  const filename = `malyatko-visit-${dateSlug}.ics`;

  const blob = new Blob([icsContent], {
    type: 'text/calendar;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { filename };
}
