import React, { useMemo, useState } from 'react';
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
}

const FILTER_TABS: { id: HistoryFilter; label: string }[] = [
  { id: 'all', label: 'Усі' },
  { id: 'sleep', label: 'Сон' },
  { id: 'feeding', label: 'Годування' },
  { id: 'care', label: 'Догляд' },
];

export const HistoryFeed: React.FC<HistoryFeedProps> = ({
  events,
  nowMs,
  syncStatus,
  onEdit,
  onDelete,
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
        className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-[#131d2f] border border-transparent dark:border-white/5 mb-4"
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
                triggerHaptic(12);
                setFilter(tab.id);
                setVisibleCount(30);
              }}
              className={`min-h-[38px] rounded-xl text-xs font-semibold transition-all duration-150 active:scale-95 whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs dark:border-t dark:border-white/10'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {syncStatus === 'connecting' && events.length === 0 ? (
        <div className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-8 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Завантаження записів...
          </p>
        </div>
      ) : syncStatus === 'error' && events.length === 0 ? (
        <div className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-rose-200 dark:border-rose-500/30 shadow-sm p-6 text-center">
          <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
            Не вдалося отримати дані з Firebase
          </p>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Перевірте правила доступу Firestore для колекції family_7392_secret або інтернет-з’єднання.
          </p>
        </div>
      ) : groupedByDay.length === 0 ? (
        <div className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-8 text-center">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            {filter === 'all' ? 'Записів ще немає' : 'У цій категорії записів ще немає'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Натисніть будь-яку кнопку вище, щоб зафіксувати подію.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDay.map((group) => (
            <div key={group.dayStart}>
              <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-1 mb-2">
                {formatDayLabel(group.dayStart, nowMs)}
              </h3>
              <div className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] divide-y divide-slate-200/70 dark:divide-slate-700/50 overflow-hidden">
                {group.items.map((ev) => (
                  <EventRow
                    key={ev.id}
                    event={ev}
                    nowMs={nowMs}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </div>
            </div>
          ))}

          {filteredEvents.length > visibleCount && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                setVisibleCount((prev) => prev + 30);
              }}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-xs text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-all duration-150 active:scale-95 cursor-pointer"
            >
              Показати старіші записи ({filteredEvents.length - visibleCount})
            </button>
          )}
        </div>
      )}
    </section>
  );
};
