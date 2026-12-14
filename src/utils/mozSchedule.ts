import type { PlannedVisitCategory } from '../types';
import { parseBirthDateIso } from './babyAge';
import { formatVisitShortDateUk } from './calendar';

export const MOZ_COMPLETED_STORAGE_KEY = 'baby-tracker-moz-completed-ids';

export interface MozMilestone {
  id: string;
  stageMonths: number;
  stageLabel: string;
  offsetDays?: number;
  category: PlannedVisitCategory;
  title: string;
  description: string;
}

export interface MozStageGroup {
  stageMonths: number;
  stageLabel: string;
  targetDateMs: number | null;
  targetDateLabel: string | null;
  items: MozMilestone[];
}

/**
 * Interactive Ukrainian Ministry of Health (МОЗ) preventive vaccination
 * and routine pediatric checkup calendar for 0–12 months.
 */
export const MOZ_SCHEDULE_ITEMS: MozMilestone[] = [
  // 0 months (maternity hospital)
  {
    id: 'hep_b_1',
    stageMonths: 0,
    stageLabel: 'Пологовий (0 міс.)',
    offsetDays: 1,
    category: 'vaccine',
    title: 'Гепатит B (1-ша доза)',
    description: 'У першу добу після народження',
  },
  {
    id: 'bcg_1',
    stageMonths: 0,
    stageLabel: 'Пологовий (0 міс.)',
    offsetDays: 3,
    category: 'vaccine',
    title: 'БЦЖ (туберкульоз)',
    description: '3–5 доба життя в пологовому будинку',
  },

  // 1 month
  {
    id: 'ped_1m',
    stageMonths: 1,
    stageLabel: '1 місяць',
    category: 'pediatrician',
    title: 'Огляд педіатра (1 міс.)',
    description: 'Зважування, зріст, рефлекси та план розвитку',
  },
  {
    id: 'us_1m',
    stageMonths: 1,
    stageLabel: '1 місяць',
    category: 'specialist',
    title: 'УЗД скринінг (1 міс.)',
    description: 'Нейросонографія та УЗД кульшових суглобів',
  },

  // 2 months
  {
    id: 'ped_2m',
    stageMonths: 2,
    stageLabel: '2 місяці',
    category: 'pediatrician',
    title: 'Огляд педіатра (2 міс.)',
    description: 'Контроль набору ваги перед вакцинацією',
  },
  {
    id: 'hep_b_2',
    stageMonths: 2,
    stageLabel: '2 місяці',
    category: 'vaccine',
    title: 'Гепатит B (2-га доза)',
    description: 'Друга доза за календарем МОЗ',
  },
  {
    id: 'akdp_1',
    stageMonths: 2,
    stageLabel: '2 місяці',
    category: 'vaccine',
    title: 'АКДП + Поліомієліт (ІПВ) + Hib (1-ша доза)',
    description: 'Дифтерія, правець, кашлюк, поліо, Hib-інфекція',
  },

  // 3 months
  {
    id: 'ped_3m',
    stageMonths: 3,
    stageLabel: '3 місяці',
    category: 'pediatrician',
    title: 'Огляд педіатра та невролога (3 міс.)',
    description: 'Оцінка м’язового тонусу й моторних навичок',
  },

  // 4 months
  {
    id: 'ped_4m',
    stageMonths: 4,
    stageLabel: '4 місяці',
    category: 'pediatrician',
    title: 'Огляд педіатра (4 міс.)',
    description: 'Плановий огляд перед 2-ю дозою щеплень',
  },
  {
    id: 'akdp_2',
    stageMonths: 4,
    stageLabel: '4 місяці',
    category: 'vaccine',
    title: 'АКДП + Поліомієліт (ІПВ) + Hib (2-га доза)',
    description: 'Друга доза комплексної вакцинації',
  },

  // 6 months
  {
    id: 'ped_6m',
    stageMonths: 6,
    stageLabel: '6 місяців',
    category: 'pediatrician',
    title: 'Огляд педіатра (6 міс.)',
    description: 'Антропометрія та рекомендації щодо прикорму',
  },
  {
    id: 'hep_b_3',
    stageMonths: 6,
    stageLabel: '6 місяців',
    category: 'vaccine',
    title: 'Гепатит B (3-тя доза)',
    description: 'Завершення курсу вакцинації від гепатиту B',
  },
  {
    id: 'akdp_3',
    stageMonths: 6,
    stageLabel: '6 місяців',
    category: 'vaccine',
    title: 'АКДП + Поліомієліт (ОПВ) (3-тя доза)',
    description: 'Третя доза за графіком МОЗ',
  },

  // 9 months
  {
    id: 'ped_9m',
    stageMonths: 9,
    stageLabel: '9 місяців',
    category: 'labs',
    title: 'Огляд педіатра + ЗАК крові (9 міс.)',
    description: 'Плановий контроль гемоглобіну та розвитку',
  },

  // 12 months
  {
    id: 'ped_12m',
    stageMonths: 12,
    stageLabel: '12 місяців',
    category: 'pediatrician',
    title: 'Комплексний огляд у 1 рік',
    description: 'Педіатр, стоматолог, підсумки першого року',
  },
  {
    id: 'kpk_1',
    stageMonths: 12,
    stageLabel: '12 місяців',
    category: 'vaccine',
    title: 'КПК (кір, паротит, краснуха — 1-ша доза)',
    description: 'Планове щеплення у 12 місяців',
  },
  {
    id: 'hib_3',
    stageMonths: 12,
    stageLabel: '12 місяців',
    category: 'vaccine',
    title: 'Hib-інфекція (3-тя доза)',
    description: 'Ревакцинація за календарем МОЗ у 12 місяців',
  },
];

export const VALID_MOZ_IDS = new Set<string>(
  MOZ_SCHEDULE_ITEMS.map((item) => item.id)
);

export function sanitizeCompletedMozIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && VALID_MOZ_IDS.has(item) && !seen.has(item)) {
      seen.add(item);
      cleaned.push(item);
    }
  }
  return cleaned;
}

export function getSavedCompletedMozIds(): string[] {
  try {
    const raw = localStorage.getItem(MOZ_COMPLETED_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return sanitizeCompletedMozIds(parsed);
  } catch {
    return [];
  }
}

export function saveCompletedMozIdsLocal(ids: string[]): void {
  try {
    localStorage.setItem(
      MOZ_COMPLETED_STORAGE_KEY,
      JSON.stringify(sanitizeCompletedMozIds(ids))
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

/**
 * Computes the target local date (at 10:00 AM) for a given stage relative to birthDate.
 */
export function computeMilestoneTargetMs(
  birthDateIso: string | null | undefined,
  stageMonths: number,
  offsetDays: number = 0
): number | null {
  if (!birthDateIso) return null;
  const birth = parseBirthDateIso(birthDateIso);
  if (!birth) return null;

  const targetYear =
    birth.getFullYear() + Math.floor((birth.getMonth() + stageMonths) / 12);
  const targetMonth = (birth.getMonth() + stageMonths) % 12;
  const lastDayOfMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(birth.getDate(), lastDayOfMonth);

  const d = new Date(targetYear, targetMonth, clampedDay, 10, 0, 0, 0);
  if (offsetDays !== 0) {
    d.setDate(d.getDate() + offsetDays);
  }
  return d.getTime();
}

export function buildMozStageGroups(
  birthDateIso: string | null | undefined,
  nowMs: number = Date.now()
): MozStageGroup[] {
  const map = new Map<number, MozStageGroup>();
  const currentYear = new Date(nowMs).getFullYear();

  for (const item of MOZ_SCHEDULE_ITEMS) {
    let group = map.get(item.stageMonths);
    if (!group) {
      const targetMs = computeMilestoneTargetMs(birthDateIso, item.stageMonths);
      let targetLabel: string | null = null;
      if (targetMs !== null) {
        const targetYear = new Date(targetMs).getFullYear();
        const short = formatVisitShortDateUk(targetMs);
        targetLabel =
          targetYear !== currentYear ? `${short} ${targetYear}` : short;
      }
      group = {
        stageMonths: item.stageMonths,
        stageLabel: item.stageLabel,
        targetDateMs: targetMs,
        targetDateLabel: targetLabel,
        items: [],
      };
      map.set(item.stageMonths, group);
    }
    group.items.push(item);
  }

  return Array.from(map.values()).sort((a, b) => a.stageMonths - b.stageMonths);
}
