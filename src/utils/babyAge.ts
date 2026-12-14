import { pad2 } from './time';

export const BIRTH_DATE_STORAGE_KEY = 'baby-tracker-birth-date';

export interface BabyAgeInfo {
  totalDays: number;
  totalMonths: number;
  remainingDays: number;
  shortLabel: string;
}

export interface WakeWindowHint {
  ageRangeLabel: string;
  rangeText: string;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseBirthDateIso(iso: string): Date | null {
  const match = ISO_DATE_RE.exec(iso.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const d = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }

  return d;
}

export function isValidBirthDateIso(
  value: unknown,
  referenceMs: number = Date.now()
): value is string {
  if (typeof value !== 'string') return false;
  const parsed = parseBirthDateIso(value);
  if (!parsed) return false;

  const refDate = new Date(referenceMs);
  const todayMidnight = new Date(
    refDate.getFullYear(),
    refDate.getMonth(),
    refDate.getDate(),
    0,
    0,
    0,
    0
  );

  // Must not be in the future and must be within a sensible 10-year window
  const minDate = new Date(
    todayMidnight.getFullYear() - 10,
    todayMidnight.getMonth(),
    todayMidnight.getDate(),
    0,
    0,
    0,
    0
  );

  return parsed.getTime() <= todayMidnight.getTime() && parsed.getTime() >= minDate.getTime();
}

export function getSavedBirthDate(): string | null {
  try {
    const raw = localStorage.getItem(BIRTH_DATE_STORAGE_KEY);
    if (isValidBirthDateIso(raw)) {
      return raw.trim();
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function saveBirthDateLocal(birthDate: string | null): void {
  try {
    if (birthDate && isValidBirthDateIso(birthDate)) {
      localStorage.setItem(BIRTH_DATE_STORAGE_KEY, birthDate.trim());
    } else {
      localStorage.removeItem(BIRTH_DATE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function formatBirthDateUk(iso: string): string {
  const d = parseBirthDateIso(iso);
  if (!d) return iso;
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
}

function getClampedMonthAnniversary(
  birthYear: number,
  birthMonthZeroBased: number,
  birthDay: number,
  monthsToAdd: number
): Date {
  const targetYear = birthYear + Math.floor((birthMonthZeroBased + monthsToAdd) / 12);
  const targetMonth = (birthMonthZeroBased + monthsToAdd) % 12;
  const lastDayOfTargetMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(birthDay, lastDayOfTargetMonth);
  return new Date(targetYear, targetMonth, clampedDay, 0, 0, 0, 0);
}

export function calculateBabyAge(
  birthDateIso: string | null | undefined,
  referenceMs: number = Date.now()
): BabyAgeInfo | null {
  if (!birthDateIso) return null;
  const birth = parseBirthDateIso(birthDateIso);
  if (!birth) return null;

  const ref = new Date(referenceMs);
  const refMidnight = new Date(
    ref.getFullYear(),
    ref.getMonth(),
    ref.getDate(),
    0,
    0,
    0,
    0
  );

  if (birth.getTime() > refMidnight.getTime()) return null;

  const totalDays = Math.max(
    0,
    Math.round((refMidnight.getTime() - birth.getTime()) / 86_400_000)
  );

  const birthYear = birth.getFullYear();
  const birthMonth = birth.getMonth();
  const birthDay = birth.getDate();

  let totalMonths =
    (refMidnight.getFullYear() - birthYear) * 12 +
    (refMidnight.getMonth() - birthMonth);

  let anniversary = getClampedMonthAnniversary(
    birthYear,
    birthMonth,
    birthDay,
    totalMonths
  );

  if (anniversary.getTime() > refMidnight.getTime()) {
    totalMonths = Math.max(0, totalMonths - 1);
    anniversary = getClampedMonthAnniversary(
      birthYear,
      birthMonth,
      birthDay,
      totalMonths
    );
  }

  const remainingDays = Math.max(
    0,
    Math.round((refMidnight.getTime() - anniversary.getTime()) / 86_400_000)
  );

  let shortLabel: string;
  if (totalMonths === 0) {
    if (totalDays < 7) {
      shortLabel = `${totalDays} дн.`;
    } else {
      const weeks = Math.floor(totalDays / 7);
      const rem = totalDays % 7;
      shortLabel = rem > 0 ? `${weeks} тиж. ${rem} дн.` : `${weeks} тиж.`;
    }
  } else if (totalMonths < 24) {
    shortLabel =
      remainingDays > 0
        ? `${totalMonths} міс. ${remainingDays} дн.`
        : `${totalMonths} міс.`;
  } else {
    const years = Math.floor(totalMonths / 12);
    const months = totalMonths % 12;
    shortLabel = months > 0 ? `${years} р. ${months} міс.` : `${years} р.`;
  }

  return {
    totalDays,
    totalMonths,
    remainingDays,
    shortLabel,
  };
}

export function getWakeWindowHintForAge(
  birthDateIso: string | null | undefined,
  referenceMs: number = Date.now()
): WakeWindowHint | null {
  const age = calculateBabyAge(birthDateIso, referenceMs);
  if (!age) return null;

  const m = age.totalMonths;

  if (m < 1) {
    return { ageRangeLabel: '0–1 міс.', rangeText: '45–60 хв' };
  }
  if (m < 2) {
    return { ageRangeLabel: '1–2 міс.', rangeText: '60–75 хв' };
  }
  if (m < 3) {
    return { ageRangeLabel: '2–3 міс.', rangeText: '70–90 хв' };
  }
  if (m < 4) {
    return { ageRangeLabel: '3–4 міс.', rangeText: '75–105 хв' };
  }
  if (m < 5) {
    return { ageRangeLabel: '4–5 міс.', rangeText: '90–120 хв' };
  }
  if (m < 6) {
    return { ageRangeLabel: '5–6 міс.', rangeText: '105–135 хв' };
  }
  if (m < 8) {
    return { ageRangeLabel: '6–8 міс.', rangeText: '120–165 хв' };
  }
  if (m < 10) {
    return { ageRangeLabel: '8–10 міс.', rangeText: '150–210 хв' };
  }
  if (m < 12) {
    return { ageRangeLabel: '10–12 міс.', rangeText: '180–240 хв' };
  }
  return { ageRangeLabel: '12+ міс.', rangeText: '210–300 хв' };
}
