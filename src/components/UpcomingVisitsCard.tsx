import React, { useMemo } from 'react';
import { CalendarClock, ChevronRight } from 'lucide-react';
import type { PlannedVisit } from '../types';
import {
  formatVisitCountdownUk,
  formatVisitDisplayTitle,
} from '../utils/calendar';
import { triggerHaptic } from '../utils/haptics';
import { getStartOfDay } from '../utils/time';

interface UrgentVisitBannerProps {
  visits: PlannedVisit[];
  nowMs: number;
  onOpenMedicalTab: () => void;
}

/**
 * Compact 1-row reminder banner shown on the main "Трекер" screen
 * ONLY when there is an active visit scheduled for today or tomorrow (or overdue).
 */
export const UpcomingVisitsCard: React.FC<UrgentVisitBannerProps> = ({
  visits,
  nowMs,
  onOpenMedicalTab,
}) => {
  const urgentVisits = useMemo(() => {
    const todayStart = getStartOfDay(nowMs);
    const tomorrowEnd = todayStart + 2 * 86_400_000 - 1;
    return visits
      .filter((v) => !v.completed && v.scheduledAt <= tomorrowEnd)
      .sort((a, b) => a.scheduledAt - b.scheduledAt);
  }, [visits, nowMs]);

  if (urgentVisits.length === 0) {
    return null;
  }

  const nextVisit = urgentVisits[0];
  const countdown = formatVisitCountdownUk(nextVisit.scheduledAt, nowMs);
  const title = formatVisitDisplayTitle(nextVisit);
  const extraCount = urgentVisits.length - 1;

  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic(12);
        onOpenMedicalTab();
      }}
      className="w-full rounded-2xl theme-card border px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left transition-all duration-150 active:scale-[0.98] cursor-pointer animate-fadeIn"
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span
          aria-hidden="true"
          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
            countdown.isOverdue
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
              : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
          }`}
        >
          <CalendarClock className="w-4 h-4" strokeWidth={1.9} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
              {title}
            </span>
            {extraCount > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md theme-surface border text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
                +{extraCount}
              </span>
            )}
          </div>
          <p
            className={`text-[11px] font-semibold tabular-nums truncate ${
              countdown.isOverdue
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-indigo-600 dark:text-indigo-300'
            }`}
          >
            {countdown.label}
          </p>
        </div>
      </div>

      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
        <span>Медкарта</span>
        <ChevronRight className="w-3.5 h-3.5" />
      </span>
    </button>
  );
};
