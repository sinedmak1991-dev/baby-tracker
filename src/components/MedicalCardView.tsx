import React, { useMemo, useState } from 'react';
import {
  Activity,
  Baby,
  CalendarClock,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Image as ImageIcon,
  Pencil,
  Plus,
  ShieldCheck,
  Stethoscope,
  Syringe,
  TestTube2,
  Trash2,
} from 'lucide-react';
import type { BabyEvent, PlannedVisit, PlannedVisitCategory } from '../types';
import { addDaysLocal } from '../utils/analytics';
import { calculateBabyAge } from '../utils/babyAge';
import {
  formatVisitCountdownUk,
  formatVisitDisplayTitle,
  getVisitCategoryMeta,
} from '../utils/calendar';
import { formatShortDateUk } from '../utils/export';
import { triggerHaptic } from '../utils/haptics';
import {
  buildMozStageGroups,
  computeMilestoneTargetMs,
  MOZ_SCHEDULE_ITEMS,
  type MozMilestone,
} from '../utils/mozSchedule';
import { getStartOfDay } from '../utils/time';
import type { PlannedVisitPayload } from './PlannedVisitModal';

interface MedicalCardViewProps {
  events: BabyEvent[];
  plannedVisits: PlannedVisit[];
  birthDate: string | null;
  completedMozIds: string[];
  nowMs: number;
  onAddLabTest: () => void;
  onAddPlannedVisit: (prefill?: Partial<PlannedVisitPayload>) => void;
  onEditPlannedVisit: (visit: PlannedVisit) => void;
  onDeletePlannedVisit: (visit: PlannedVisit) => void;
  onExportVisitIcs: (visit: PlannedVisit) => void;
  onCompletePlannedVisit: (visit: PlannedVisit) => void;
  onToggleMozItem: (milestoneId: string) => void;
  onEditLabEvent: (event: BabyEvent) => void;
  onDeleteLabEvent: (event: BabyEvent) => void;
  onViewLabPhoto: (event: BabyEvent) => void;
  onOpenSettings: () => void;
}

type MozFilter = 'all' | 'pending' | 'done';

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

export const MedicalCardView: React.FC<MedicalCardViewProps> = ({
  events,
  plannedVisits,
  birthDate,
  completedMozIds,
  nowMs,
  onAddLabTest,
  onAddPlannedVisit,
  onEditPlannedVisit,
  onDeletePlannedVisit,
  onExportVisitIcs,
  onCompletePlannedVisit,
  onToggleMozItem,
  onEditLabEvent,
  onDeleteLabEvent,
  onViewLabPhoto,
  onOpenSettings,
}) => {
  const [mozFilter, setMozFilter] = useState<MozFilter>('all');
  const [userExpandedStages, setUserExpandedStages] = useState<
    Record<number, boolean>
  >({});

  const activeVisits = useMemo(
    () =>
      plannedVisits
        .filter((v) => !v.completed)
        .sort((a, b) => a.scheduledAt - b.scheduledAt),
    [plannedVisits]
  );

  const labTests = useMemo(
    () =>
      events
        .filter((ev) => ev.type === 'lab_test')
        .sort((a, b) => b.startTime - a.startTime),
    [events]
  );

  const completedSet = useMemo(
    () => new Set<string>(completedMozIds),
    [completedMozIds]
  );

  const todayStart = getStartOfDay(nowMs);
  const babyAge = useMemo(
    () => calculateBabyAge(birthDate, todayStart),
    [birthDate, todayStart]
  );

  const mozGroups = useMemo(
    () => buildMozStageGroups(birthDate, todayStart),
    [birthDate, todayStart]
  );

  // Expand the first 2 stages that still have uncompleted items by default
  const defaultExpandedStages = useMemo(() => {
    const expanded = new Set<number>();
    for (const group of mozGroups) {
      const hasPending = group.items.some((item) => !completedSet.has(item.id));
      if (hasPending) {
        expanded.add(group.stageMonths);
        if (expanded.size >= 2) break;
      }
    }
    if (expanded.size === 0 && mozGroups.length > 0) {
      expanded.add(mozGroups[mozGroups.length - 1].stageMonths);
    }
    return expanded;
  }, [mozGroups, completedSet]);

  const totalMozCount = MOZ_SCHEDULE_ITEMS.length;
  const completedMozCount = completedSet.size;
  const mozProgressPct =
    totalMozCount > 0 ? Math.round((completedMozCount / totalMozCount) * 100) : 0;

  const isStageExpanded = (stageMonths: number): boolean => {
    if (stageMonths in userExpandedStages) {
      return userExpandedStages[stageMonths];
    }
    if (mozFilter !== 'all') return true;
    return defaultExpandedStages.has(stageMonths);
  };

  const toggleStageExpanded = (stageMonths: number) => {
    triggerHaptic(10);
    const current = isStageExpanded(stageMonths);
    setUserExpandedStages((prev) => ({
      ...prev,
      [stageMonths]: !current,
    }));
  };

  const handleScheduleMilestone = (milestone: MozMilestone) => {
    triggerHaptic(12);
    const computedMs = computeMilestoneTargetMs(
      birthDate,
      milestone.stageMonths,
      milestone.offsetDays ?? 0
    );
    const tomorrowAt10 = addDaysLocal(todayStart, 1) + 10 * 60 * 60 * 1000;
    const targetMs =
      computedMs !== null && computedMs > nowMs ? computedMs : tomorrowAt10;

    onAddPlannedVisit({
      category: milestone.category,
      title: milestone.title,
      scheduledAt: targetMs,
    });
  };

  return (
    <div className="space-y-4">
      {/* Top 2 primary medical actions */}
      <section aria-label="Швидкі медичні дії" className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onAddLabTest();
          }}
          className="min-h-[60px] rounded-2xl px-3.5 py-3 flex items-center gap-3 theme-card border transition-all duration-150 active:scale-[0.96] cursor-pointer text-left hover:border-teal-500/40"
        >
          <span
            aria-hidden="true"
            className="w-10 h-10 rounded-full bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0"
          >
            <TestTube2 className="w-5 h-5" strokeWidth={1.85} />
          </span>
          <div className="min-w-0">
            <span className="block text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight truncate">
              + Аналіз
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug truncate">
              Результат і фото
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onAddPlannedVisit();
          }}
          className="min-h-[60px] rounded-2xl px-3.5 py-3 flex items-center gap-3 theme-card border transition-all duration-150 active:scale-[0.96] cursor-pointer text-left hover:border-indigo-500/40"
        >
          <span
            aria-hidden="true"
            className="w-10 h-10 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0"
          >
            <CalendarPlus className="w-5 h-5" strokeWidth={1.85} />
          </span>
          <div className="min-w-0">
            <span className="block text-sm font-bold text-slate-900 dark:text-slate-100 leading-tight truncate">
              + Візит / План
            </span>
            <span className="block text-[11px] text-slate-500 dark:text-slate-400 leading-snug truncate">
              Лікар, щеплення
            </span>
          </div>
        </button>
      </section>

      {/* Block 1: Planned Visits & Reminders */}
      <section
        aria-label="Заплановані візити та нагадування"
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
              Заплановані візити
            </h2>
            {activeVisits.length > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md theme-surface border text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                {activeVisits.length}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(12);
              onAddPlannedVisit();
            }}
            className="min-h-[34px] px-2.5 rounded-xl theme-surface-interactive border text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 active:scale-95 transition cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>Додати</span>
          </button>
        </div>

        {activeVisits.length === 0 ? (
          <div className="rounded-2xl theme-surface border px-4 py-6 text-center flex flex-col items-center">
            <div
              aria-hidden="true"
              className="w-14 h-14 rounded-full bg-gradient-to-br from-indigo-500/20 via-indigo-500/10 to-transparent ring-1 ring-indigo-500/20 flex items-center justify-center text-indigo-600 dark:text-indigo-400 mb-3"
            >
              <CalendarClock className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Запланованих візитів поки немає
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-[260px]">
              Додайте візит до педіатра чи щеплення, щоб отримувати нагадування та експортувати в календар.
            </p>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                onAddPlannedVisit();
              }}
              className="mt-4 min-h-[42px] px-4 rounded-xl theme-btn-primary text-xs font-bold inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.96] cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.2} />
              <span>Запланувати перший візит</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {activeVisits.map((visit) => {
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
                          onEditPlannedVisit(visit);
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
                          onDeletePlannedVisit(visit);
                        }}
                        aria-label="Видалити візит"
                        title="Видалити візит"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 active:scale-95 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(10);
                        onExportVisitIcs(visit);
                      }}
                      className="min-h-[40px] px-2.5 rounded-xl theme-surface-interactive border text-[11px] sm:text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-all duration-150 cursor-pointer"
                    >
                      <CalendarPlus
                        className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0"
                        strokeWidth={2}
                      />
                      <span className="truncate">В календар (.ics)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(10);
                        onCompletePlannedVisit(visit);
                      }}
                      className="min-h-[40px] px-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 hover:bg-emerald-500/20 text-[11px] sm:text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center gap-1.5 active:scale-[0.96] transition-all duration-150 cursor-pointer"
                    >
                      <Check className="w-4 h-4 shrink-0" strokeWidth={2.25} />
                      <span>Виконано</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Block 2: Interactive МОЗ Vaccination & Checkup Schedule (0–12 months) */}
      <section
        aria-label="Календар щеплень та оглядів (0–12 міс.)"
        className="rounded-3xl theme-card border p-4 sm:p-5 space-y-3.5"
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <ShieldCheck
                  className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                  Календар щеплень та оглядів
                </h2>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Графік МОЗ (0–12 міс.){babyAge ? ` · Вік малюка: ${babyAge.shortLabel}` : ''}
              </p>
            </div>

            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0 pt-0.5">
              {completedMozCount}/{totalMozCount}
            </span>
          </div>

          {/* Slim completion progress bar */}
          <div className="h-1.5 w-full rounded-full theme-track overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${mozProgressPct}%` }}
            />
          </div>

          {/* Birth date prompt when not configured yet */}
          {!birthDate && (
            <div className="rounded-2xl theme-surface border px-3 py-2.5 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Baby
                  className="w-4 h-4 text-indigo-500 shrink-0"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                  Вкажіть дату народження, щоб розрахувати точні дати щеплень та оглядів.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(12);
                  onOpenSettings();
                }}
                className="min-h-[32px] px-2.5 rounded-xl theme-surface-interactive border text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 whitespace-nowrap active:scale-95 transition cursor-pointer shrink-0"
              >
                Вказати
              </button>
            </div>
          )}

          {/* Segmented filter */}
          <div
            role="tablist"
            aria-label="Фільтр графіка МОЗ"
            className="grid grid-cols-3 gap-1 p-1 rounded-2xl theme-track border"
          >
            {(
              [
                { id: 'all', label: 'Усі' },
                { id: 'pending', label: `Очікують (${totalMozCount - completedMozCount})` },
                { id: 'done', label: `Виконані (${completedMozCount})` },
              ] as { id: MozFilter; label: string }[]
            ).map((tab) => {
              const isActive = mozFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    triggerHaptic(10);
                    setMozFilter(tab.id);
                  }}
                  className={`min-h-[34px] px-1.5 rounded-xl text-[11px] font-semibold transition-all duration-150 whitespace-nowrap truncate cursor-pointer ${
                    isActive
                      ? 'bg-[var(--theme-card-solid)] text-slate-900 dark:text-slate-100 shadow-xs border border-[var(--theme-border)]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Age-stage accordion groups */}
        <div className="space-y-2">
          {mozGroups.map((group) => {
            const visibleItems = group.items.filter((item) => {
              const isDone = completedSet.has(item.id);
              if (mozFilter === 'pending') return !isDone;
              if (mozFilter === 'done') return isDone;
              return true;
            });

            if (visibleItems.length === 0) return null;

            const doneInGroup = group.items.filter((i) =>
              completedSet.has(i.id)
            ).length;
            const allDone = doneInGroup === group.items.length;
            const expanded = isStageExpanded(group.stageMonths);

            const isDueNow =
              !allDone &&
              babyAge !== null &&
              babyAge.totalMonths >= group.stageMonths;

            return (
              <div
                key={group.stageMonths}
                className="rounded-2xl theme-surface border overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => toggleStageExpanded(group.stageMonths)}
                  className="w-full min-h-[46px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition"
                >
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span
                      className={`text-xs sm:text-[13px] font-bold ${
                        allDone
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {group.stageLabel}
                    </span>

                    {group.targetDateLabel && (
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        · ~ {group.targetDateLabel}
                      </span>
                    )}

                    {isDueNow && (
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[10px] font-bold leading-none">
                        Актуально
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        allDone
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {doneInGroup}/{group.items.length}
                    </span>
                    {expanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {expanded && (
                  <div className="border-t border-slate-200/60 dark:border-white/[0.06] divide-y divide-slate-200/50 dark:divide-white/[0.05]">
                    {visibleItems.map((milestone) => {
                      const isDone = completedSet.has(milestone.id);
                      const catMeta = getVisitCategoryMeta(milestone.category);

                      return (
                        <div
                          key={milestone.id}
                          className="px-3 py-2.5 flex items-start gap-2.5"
                        >
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isDone}
                            aria-label={`${milestone.title} — ${isDone ? 'виконано' : 'позначити виконаним'}`}
                            onClick={() => {
                              triggerHaptic(12);
                              onToggleMozItem(milestone.id);
                            }}
                            className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-all duration-150 active:scale-90 cursor-pointer ${
                              isDone
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'theme-input border-slate-300 dark:border-slate-600 text-transparent hover:border-emerald-500'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={3} />
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p
                                className={`text-xs sm:text-[13px] font-semibold leading-snug break-words ${
                                  isDone
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {milestone.title}
                              </p>
                              <span
                                className={`inline-flex items-center px-1.5 py-0.5 rounded-md border text-[9px] font-bold leading-none ${catMeta.pillClass} ${
                                  isDone ? 'opacity-60' : ''
                                }`}
                              >
                                {catMeta.label}
                              </span>
                            </div>

                            <p
                              className={`mt-0.5 text-[11px] leading-snug ${
                                isDone
                                  ? 'text-slate-400 dark:text-slate-500'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {milestone.description}
                            </p>

                            {!isDone && (
                              <button
                                type="button"
                                onClick={() => handleScheduleMilestone(milestone)}
                                className="mt-2 min-h-[30px] px-2.5 rounded-lg theme-surface-interactive border text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 inline-flex items-center gap-1 active:scale-95 transition cursor-pointer"
                              >
                                <CalendarPlus className="w-3.5 h-3.5 shrink-0" strokeWidth={2} />
                                <span>Запланувати</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {mozFilter === 'pending' && completedMozCount === totalMozCount && (
            <div className="rounded-2xl theme-surface border p-4 text-center">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Усі пункти календаря МОЗ (0–12 міс.) виконано!
              </p>
            </div>
          )}

          {mozFilter === 'done' && completedMozCount === 0 && (
            <div className="rounded-2xl theme-surface border p-4 text-center">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Поки немає позначених виконаних пунктів.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Block 3: Lab Test Results */}
      <section
        aria-label="Результати аналізів"
        className="rounded-3xl theme-card border p-4 sm:p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <TestTube2
              className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              Результати аналізів
            </h2>
            {labTests.length > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md theme-surface border text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums">
                {labTests.length}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(12);
              onAddLabTest();
            }}
            className="min-h-[34px] px-2.5 rounded-xl theme-surface-interactive border text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 active:scale-95 transition cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
            <span>Додати</span>
          </button>
        </div>

        {labTests.length === 0 ? (
          <div className="rounded-2xl theme-surface border px-4 py-6 text-center flex flex-col items-center">
            <div
              aria-hidden="true"
              className="w-14 h-14 rounded-full bg-gradient-to-br from-teal-500/20 via-teal-500/10 to-transparent ring-1 ring-teal-500/20 flex items-center justify-center text-teal-600 dark:text-teal-400 mb-3"
            >
              <TestTube2 className="w-6 h-6" strokeWidth={1.75} />
            </div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
              Результатів аналізів ще немає
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-[270px]">
              Зберігайте результати крові, сечі, білірубіну чи УЗД разом із фото бланку — вони автоматично потраплять у PDF-звіт.
            </p>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                onAddLabTest();
              }}
              className="mt-4 min-h-[42px] px-4 rounded-xl bg-teal-600 hover:bg-teal-500 dark:bg-teal-500 dark:hover:bg-teal-400 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-all duration-150 active:scale-[0.96] shadow-sm shadow-teal-500/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" strokeWidth={2.2} />
              <span>Додати перший аналіз</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {labTests.map((ev) => {
              const isAbnormal = ev.labStatus === 'abnormal';
              return (
                <div
                  key={ev.id}
                  className="rounded-2xl theme-surface border p-3 sm:p-3.5 space-y-2 animate-fadeIn"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug break-words">
                          {ev.labTitle || 'Аналіз'}
                        </p>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold leading-none border ${
                            isAbnormal
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                          }`}
                        >
                          {isAbnormal ? 'Відхилення' : 'Норма'}
                        </span>
                      </div>

                      <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        {formatShortDateUk(ev.startTime)}
                      </p>

                      {ev.noteText && (
                        <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300 leading-snug break-words">
                          {ev.noteText}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center shrink-0 -mr-1 -mt-1">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(10);
                          onEditLabEvent(ev);
                        }}
                        aria-label="Редагувати аналіз"
                        title="Редагувати аналіз"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-white/10 active:scale-95 transition cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(15);
                          onDeleteLabEvent(ev);
                        }}
                        aria-label="Видалити аналіз"
                        title="Видалити аналіз"
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 active:scale-95 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {ev.labPhotoDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(12);
                        onViewLabPhoto(ev);
                      }}
                      className="w-full rounded-xl theme-surface-interactive border p-2 flex items-center gap-2.5 text-left active:scale-[0.98] transition cursor-pointer"
                    >
                      <img
                        src={ev.labPhotoDataUrl}
                        alt={`Фото бланку: ${ev.labTitle || 'Аналіз'}`}
                        className="w-11 h-11 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-300">
                          <ImageIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.85} />
                          <span>Відкрити фото бланку</span>
                        </span>
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          Натисніть для перегляду на весь екран
                        </span>
                      </div>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
