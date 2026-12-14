import type { BabyEvent, EventType } from '../types';

export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

/** Format milliseconds as HH:MM:SS */
export function formatStopwatch(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

/** Format duration in Ukrainian: "2 год 15 хв", "45 хв", "< 1 хв" */
export function formatDurationUk(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (totalMinutes < 1) {
    return '< 1 хв';
  }
  if (hours === 0) {
    return `${minutes} хв`;
  }
  if (minutes === 0) {
    return `${hours} год`;
  }
  return `${hours} год ${minutes} хв`;
}

/** Format feeding duration in Ukrainian, showing seconds when under 1 minute (e.g. "45 сек", "14 хв", "1 год 5 хв") */
export function formatFeedingDurationUk(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSeconds = Math.floor(safeMs / 1000);
  if (totalSeconds < 60) {
    return `${Math.max(1, totalSeconds)} сек`;
  }
  return formatDurationUk(safeMs);
}

/** Format elapsed time since feeding: "1 год 24 хв тому" or "щойно" */
export function formatElapsedUk(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.floor(safeMs / 60000);
  if (totalMinutes < 1) {
    return 'Щойно';
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${minutes} хв`;
  }
  if (minutes === 0) {
    return `${hours} год`;
  }
  return `${hours} год ${minutes} хв`;
}

/** Format clock time HH:MM */
export function formatClockTime(timestamp: number): string {
  const d = new Date(timestamp);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** Get local midnight (00:00:00.000) of a timestamp */
export function getStartOfDay(timestamp: number): number {
  const d = new Date(timestamp);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Format day group label in Ukrainian: "Сьогодні", "Вчора", or "5 грудня" */
export function formatDayLabel(dayStartMs: number, nowMs: number): string {
  const todayStart = getStartOfDay(nowMs);
  const yesterdayDate = new Date(todayStart);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStart = yesterdayDate.getTime();

  if (dayStartMs === todayStart) return 'Сьогодні';
  if (dayStartMs === yesterdayStart) return 'Вчора';

  const d = new Date(dayStartMs);
  const nowYear = new Date(nowMs).getFullYear();
  const formatted = d.toLocaleDateString('uk-UA', {
    day: 'numeric',
    month: 'long',
    ...(d.getFullYear() !== nowYear ? { year: 'numeric' } : {}),
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

/** Calculate total sleep duration today (from 00:00 to now), accurately clipping overnight sleeps */
export function calculateTodaySleepMs(events: BabyEvent[], nowMs: number): number {
  const todayStart = getStartOfDay(nowMs);
  let total = 0;

  for (const ev of events) {
    if (ev.type !== 'sleep') continue;
    const start = ev.startTime;
    const end = ev.endTime ?? nowMs;
    if (end <= todayStart || start >= nowMs) continue;

    const overlapStart = Math.max(start, todayStart);
    const overlapEnd = Math.min(end, nowMs);
    if (overlapEnd > overlapStart) {
      total += overlapEnd - overlapStart;
    }
  }

  return total;
}

/** Convert timestamp to HTML datetime-local value (YYYY-MM-DDTHH:mm) in local timezone */
export function toDateTimeLocalValue(timestamp: number): string {
  const d = new Date(timestamp);
  const yyyy = d.getFullYear();
  const mm = pad2(d.getMonth() + 1);
  const dd = pad2(d.getDate());
  const hh = pad2(d.getHours());
  const min = pad2(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

/** Parse HTML datetime-local value back to Unix ms */
export function fromDateTimeLocalValue(value: string): number | null {
  if (!value) return null;
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

export function formatBottleUnit(unit?: 'ml' | 'g'): string {
  return unit === 'g' ? 'г' : 'мл';
}

export function getEventLabel(event: BabyEvent): string {
  switch (event.type) {
    case 'sleep':
      return event.endTime === null ? 'Сон (триває)' : 'Сон';
    case 'feed_left':
    case 'feed_right': {
      const sideLabel = event.type === 'feed_left' ? 'Ліва грудь' : 'Права грудь';
      if (event.endTime === null) {
        return `Годування: ${sideLabel} (триває)`;
      }
      if (typeof event.endTime === 'number') {
        const durMs = Math.max(0, event.endTime - event.startTime);
        return `Годування: ${sideLabel} • ${formatFeedingDurationUk(durMs)}`;
      }
      if (typeof event.durationSeconds === 'number' && event.durationSeconds > 0) {
        return `Годування: ${sideLabel} • ${formatFeedingDurationUk(event.durationSeconds * 1000)}`;
      }
      return `Годування: ${sideLabel}`;
    }
    case 'feed_bottle':
      return event.amountMl
        ? `Пляшечка: ${event.amountMl} ${formatBottleUnit(event.unit)}`
        : 'Пляшечка';
    case 'diaper_wet':
      return 'Підгузок · Мокрий';
    case 'diaper_dirty':
      return 'Підгузок · Брудний';
    case 'vitamin_d':
      return event.noteText ? `Вітаміни: ${event.noteText}` : 'Вітаміни';
    case 'medicine':
      return event.noteText ? `Ліки: ${event.noteText}` : 'Ліки';
    case 'spit_up':
      return 'Зригування';
    case 'bath':
      return 'Купання';
    case 'temperature':
      return typeof event.temperatureC === 'number'
        ? `Температура · ${event.temperatureC.toFixed(1)} °C`
        : 'Температура';
    case 'note':
      return event.noteText || 'Нотатка';
  }
}

export function getEventCategory(type: EventType): 'sleep' | 'feeding' | 'care' {
  if (type === 'sleep') return 'sleep';
  if (type === 'feed_left' || type === 'feed_right' || type === 'feed_bottle') return 'feeding';
  return 'care';
}
