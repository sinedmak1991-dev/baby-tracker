import React, { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { BabyEvent, HistoryFilter, SyncStatus } from '../types';
import {
  formatDayLabel,
  getEventCategory,
  getStartOfDay,
} from '../utils/time';
import { triggerHaptic } from '../utils/haptics';
import { EventRow } from './EventRow';

interface HistoryFeedProps {
  events: BabyEvent[];
  nowMs: number;
  syncStatus: SyncStatus;
  onEdit: (event: BabyEvent) => void;
  onDelete: (event: BabyEvent) => void;
  onViewPhoto: (event: BabyEvent) => void;
}

const FILTER_TABS: { id: HistoryFilter; label: string }[] = [
  { id: 'all', label: 'Усі' },
  { id: 'sleep', label: 'Сон' },
  { id: 'feeding', label: 'Годування' },
  { id: 'care', label: 'Догляд' },
  { id: 'labs', label: 'Аналізи' },
];

export const HistoryFeed: React.FC<HistoryFeedProps> = ({
  events,
  nowMs,
  syncStatus,
  onEdit,
  onDelete,
  onViewPhoto,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [visibleCount, setVisibleCount] = useState(30);

  const filteredEvents = useMemo(() => {
    if (filter === 'all') return events;
    return events.filter((ev) => getEventCategory(ev.type) === filter);
  }, [events, filter]);

  const displayedEvents = useMemo(
    () => filteredEvents.slice(0, visibleCount),
    [filteredEvents, visibleCount]
  );

  const groupedByDay = useMemo(() => {
    const groups: { dayStart: number; items: BabyEvent[] }[] = [];
    for (const ev of displayedEvents) {
      const dayStart = getStartOfDay(ev.startTime);
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && lastGroup.dayStart === dayStart) {
        lastGroup.items.push(ev);
      } else {
        groups.push({ dayStart, items: [ev] });
      }
    }
    return groups;
  }, [displayedEvents]);

  return (
    <section aria-label="Історія подій" className="pt-1">
      <div className="flex items-center justify-between gap-2 mb-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
          Історія подій
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
          {filteredEvents.length}{' '}
          {filteredEvents.length === 1
            ? 'запис'
            : filteredEvents.length >= 2 && filteredEvents.length <= 4
              ? 'записи'
              : 'записів'}
        </span>
      </div>

      {/* Interactive segmented filter tabs */}
      <div
        role="tablist"
        aria-label="Фільтр історії"
        className="flex items-center gap-1 p-1 rounded-2xl theme-track border mb-4"
      >
        {FILTER_TABS.map((tab) => {
          const isActive = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                triggerHaptic(10);
                setFilter(tab.id);
                setVisibleCount(30);
              }}
              className={`flex-auto min-h-[38px] px-1.5 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-all duration-150 active:scale-[0.96] whitespace-nowrap cursor-pointer ${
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

      {syncStatus === 'connecting' && events.length === 0 ? (
        <div className="rounded-3xl theme-card border p-8 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Завантаження записів...
          </p>
        </div>
      ) : syncStatus === 'error' && events.length === 0 ? (
        <div className="rounded-3xl theme-card border border-rose-200 dark:border-rose-500/30 p-6 text-center">
          <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
            Не вдалося отримати дані з Firebase
          </p>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Перевірте правила доступу Firestore для колекції family_7392_secret або інтернет-з’єднання.
          </p>
        </div>
      ) : groupedByDay.length === 0 ? (
        <div className="rounded-3xl theme-card border px-5 py-8 text-center flex flex-col items-center">
          <div
            aria-hidden="true"
            className="w-14 h-14 rounded-full bg-gradient-to-br from-indigo-500/20 via-amber-400/12 to-transparent ring-1 ring-indigo-500/15 flex items-center justify-center text-indigo-600 dark:text-indigo-300 mb-3"
          >
            <Sparkles className="w-6 h-6" strokeWidth={1.75} />
          </div>
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {filter === 'all' ? 'Історія поки порожня' : 'У цій категорії записів ще немає'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-[260px]">
            {filter === 'all'
              ? 'Натисніть кнопку сну, годування або догляду вище — запис миттєво з’явиться тут.'
              : 'Спробуйте переглянути всі події або додайте новий запис.'}
          </p>
          {filter !== 'all' && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                setFilter('all');
                setVisibleCount(30);
              }}
              className="mt-4 min-h-[40px] px-4 rounded-xl theme-surface-interactive border text-xs font-semibold text-slate-800 dark:text-slate-100 transition-all duration-150 active:scale-[0.96] cursor-pointer"
            >
              Показати всі події
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDay.map((group) => (
            <div key={group.dayStart}>
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1 mb-2">
                {formatDayLabel(group.dayStart, nowMs)}
              </h3>
              <div className="rounded-3xl theme-card border divide-y divide-slate-200/60 dark:divide-white/[0.06] overflow-hidden">
                {group.items.map((ev) => (
                  <EventRow
                    key={ev.id}
                    event={ev}
                    nowMs={nowMs}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    onViewPhoto={onViewPhoto}
                  />
                ))}
              </div>
            </div>
          ))}

          {filteredEvents.length > visibleCount && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                setVisibleCount((prev) => prev + 30);
              }}
              className="w-full min-h-[46px] rounded-2xl theme-card border text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-all duration-150 active:scale-[0.96] tabular-nums cursor-pointer"
            >
              Показати старіші записи ({filteredEvents.length - visibleCount})
            </button>
          )}
        </div>
      )}
    </section>
  );
};
