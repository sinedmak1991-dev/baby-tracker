import React, { useMemo, useState } from 'react';
import {
  Activity,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Pencil,
  Plus,
  Stethoscope,
  Syringe,
  TestTube2,
  Trash2,
} from 'lucide-react';
import type { PlannedVisit, PlannedVisitCategory } from '../types';
import {
  formatVisitCountdownUk,
  formatVisitDisplayTitle,
  getVisitCategoryMeta,
} from '../utils/calendar';
import { triggerHaptic } from '../utils/haptics';

interface UpcomingVisitsCardProps {
  visits: PlannedVisit[];
  nowMs: number;
  onAddVisit: () => void;
  onEditVisit: (visit: PlannedVisit) => void;
  onDeleteVisit: (visit: PlannedVisit) => void;
  onExportIcs: (visit: PlannedVisit) => void;
  onCompleteVisit: (visit: PlannedVisit) => void;
}

const CATEGORY_ICONS: Record<
  PlannedVisitCategory,
  React.FC<{ className?: string; strokeWidth?: number }>
> = {
  pediatrician: Stethoscope,
  vaccine: Syringe,
  specialist: Activity,
  labs: TestTube2,
  other: CalendarClock,
};

export const UpcomingVisitsCard: React.FC<UpcomingVisitsCardProps> = ({
  visits,
  nowMs,
  onAddVisit,
  onEditVisit,
  onDeleteVisit,
  onExportIcs,
  onCompleteVisit,
}) => {
  const [showAll, setShowAll] = useState(false);

  const activeVisits = useMemo(
    () =>
      visits
        .filter((v) => !v.completed)
        .sort((a, b) => a.scheduledAt - b.scheduledAt),
    [visits]
  );

  if (activeVisits.length === 0) {
    return null;
  }

  const visibleVisits = showAll ? activeVisits : activeVisits.slice(0, 2);
  const hiddenCount = Math.max(0, activeVisits.length - 2);

  return (
    <section
      aria-label="Найближчі плани"
      className="rounded-3xl theme-card border p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CalendarClock
            className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0"
            strokeWidth={1.9}
            aria-hidden="true"
          />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            Найближчі плани
          </h2>
          <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md theme-surface border text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
            {activeVisits.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(12);
            onAddVisit();
          }}
          className="min-h-[34px] px-2.5 rounded-xl theme-surface-interactive border text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 active:scale-95 transition cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
          <span>Додати</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {visibleVisits.map((visit) => {
          const catMeta = getVisitCategoryMeta(visit.category);
          const IconComp = CATEGORY_ICONS[visit.category];
          const displayTitle = formatVisitDisplayTitle(visit);
          const countdown = formatVisitCountdownUk(visit.scheduledAt, nowMs);
          const showCategoryChip =
            displayTitle.toLowerCase() !== catMeta.label.toLowerCase();

          return (
            <div
              key={visit.id}
              className="rounded-2xl theme-surface border p-3 sm:p-3.5 space-y-2.5 animate-fadeIn"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                  <span
                    aria-hidden="true"
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${catMeta.badgeClass}`}
                  >
                    <IconComp className="w-[18px] h-[18px]" strokeWidth={1.8} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
                        {displayTitle}
                      </p>
                      {showCategoryChip && (
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[10px] font-bold leading-none ${catMeta.pillClass}`}
                        >
                          {catMeta.label}
                        </span>
                      )}
                    </div>

                    <div
                      className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                        countdown.isOverdue
                          ? 'text-amber-700 dark:text-amber-300'
                          : countdown.isUrgent
                            ? 'text-indigo-600 dark:text-indigo-300'
                            : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.9} />
                      <span>{countdown.label}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center shrink-0 -mr-1 -mt-1">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(10);
                      onEditVisit(visit);
                    }}
                    aria-label="Редагувати візит"
                    title="Редагувати візит"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-white/10 active:scale-95 transition cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(15);
                      onDeleteVisit(visit);
                    }}
                    aria-label="Видалити візит"
                    title="Видалити візит"
                    className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 active:scale-95 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Card actions: Add to Phone Calendar (.ics) & Mark Completed */}
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(12);
                    onExportIcs(visit);
                  }}
                  className="min-h-[40px] px-2.5 rounded-xl theme-surface-interactive border text-[11px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer"
                >
                  <CalendarPlus
                    className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0"
                    strokeWidth={2}
                  />
                  <span className="truncate">В календар телефону</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(15);
                    onCompleteVisit(visit);
                  }}
                  className="min-h-[40px] px-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-[11px] sm:text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition cursor-pointer"
                >
                  <Check className="w-4 h-4 shrink-0" strokeWidth={2.25} />
                  <span>Виконано</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            setShowAll((prev) => !prev);
          }}
          className="w-full min-h-[38px] rounded-xl theme-surface-interactive border text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center justify-center gap-1 active:scale-[0.98] transition cursor-pointer"
        >
          {showAll ? (
            <>
              <ChevronUp className="w-4 h-4" />
              <span>Показати лише 2 найближчі</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-4 h-4" />
              <span>Показати ще {hiddenCount}</span>
            </>
          )}
        </button>
      )}
    </section>
  );
};
