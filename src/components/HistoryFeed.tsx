import React, { useMemo, useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { BabyEvent, HistoryFilter, SyncStatus } from '../types';
import {
  formatClockTime,
  formatDayLabel,
  formatDurationUk,
  getEventCategory,
  getEventLabel,
  getStartOfDay,
} from '../utils/time';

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

function getEventIcon(event: BabyEvent): { emoji: string; tintClass: string } {
  switch (event.type) {
    case 'sleep':
      return {
        emoji: event.endTime == null ? '💤' : '🌙',
        tintClass: 'bg-indigo-50 dark:bg-indigo-500/15',
      };
    case 'feed_left':
    case 'feed_right':
      return {
        emoji: '🤱',
        tintClass: 'bg-sky-50 dark:bg-sky-500/15',
      };
    case 'feed_bottle':
      return {
        emoji: '🍼',
        tintClass: 'bg-sky-50 dark:bg-sky-500/15',
      };
    case 'diaper_wet':
      return {
        emoji: '🧷',
        tintClass: 'bg-emerald-50 dark:bg-emerald-500/15',
      };
    case 'diaper_dirty':
      return {
        emoji: '💩',
        tintClass: 'bg-amber-50 dark:bg-amber-500/15',
      };
    case 'vitamin_d':
      return {
        emoji: '💧',
        tintClass: 'bg-teal-50 dark:bg-teal-500/15',
      };
    case 'medicine':
      return {
        emoji: '💊',
        tintClass: 'bg-purple-50 dark:bg-purple-500/15',
      };
    case 'spit_up':
      return {
        emoji: '🤮',
        tintClass: 'bg-orange-50 dark:bg-orange-500/15',
      };
    case 'bath':
      return {
        emoji: '🛁',
        tintClass: 'bg-cyan-50 dark:bg-cyan-500/15',
      };
    case 'temperature':
      return {
        emoji: '🌡️',
        tintClass:
          typeof event.temperatureC === 'number' && event.temperatureC >= 37.5
            ? 'bg-rose-50 dark:bg-rose-500/20'
            : 'bg-amber-50 dark:bg-amber-500/15',
      };
    case 'note':
      return {
        emoji: '📝',
        tintClass: 'bg-slate-100 dark:bg-slate-700/60',
      };
  }
}

export const HistoryFeed: React.FC<HistoryFeedProps> = ({
  events,
  nowMs,
  syncStatus,
  onEdit,
  onDelete,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [visibleLimit, setVisibleLimit] = useState(40);

  const filteredEvents = useMemo(() => {
    if (filter === 'all') return events;
    return events.filter((ev) => getEventCategory(ev.type) === filter);
  }, [events, filter]);

  const displayedEvents = useMemo(
    () => filteredEvents.slice(0, visibleLimit),
    [filteredEvents, visibleLimit]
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
          {filteredEvents.length} {filteredEvents.length === 1 ? 'запис' : filteredEvents.length >= 2 && filteredEvents.length <= 4 ? 'записи' : 'записів'}
        </span>
      </div>

      {/* Interactive segmented filter tabs */}
      <div
        role="tablist"
        aria-label="Фільтр історії"
        className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-200/70 dark:bg-[#162032] mb-4"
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
                setFilter(tab.id);
                setVisibleLimit(40);
              }}
              className={`min-h-[38px] rounded-xl text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-white dark:bg-[#1e293b] text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {syncStatus === 'connecting' && events.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-8 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Завантаження записів...
          </p>
        </div>
      ) : syncStatus === 'error' && events.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1e293b] border border-rose-200 dark:border-rose-500/30 p-6 text-center">
          <p className="text-sm font-semibold text-rose-700 dark:text-rose-300">
            Не вдалося отримати дані з Firebase
          </p>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Перевірте правила доступу Firestore для колекції family_7392_secret або інтернет-з’єднання.
          </p>
        </div>
      ) : groupedByDay.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-8 text-center">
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
              <div className="rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 divide-y divide-slate-200/70 dark:divide-slate-700/50 overflow-hidden">
                {group.items.map((ev) => {
                  const icon = getEventIcon(ev);
                  const isTimed =
                    ev.type === 'sleep' ||
                    ((ev.type === 'feed_left' || ev.type === 'feed_right') &&
                      ev.endTime !== undefined);
                  const isOngoing = isTimed && ev.endTime === null;
                  const durationMs = isTimed
                    ? Math.max(0, (ev.endTime ?? nowMs) - ev.startTime)
                    : null;

                  return (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 pl-3.5 pr-1.5 py-2.5"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${icon.tintClass}`}
                          aria-hidden="true"
                        >
                          {icon.emoji}
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-semibold text-slate-900 dark:text-slate-100 ${
                              ev.type === 'note' ||
                              ev.type === 'medicine' ||
                              ev.type === 'vitamin_d'
                                ? 'line-clamp-2 leading-snug'
                                : 'truncate'
                            }`}
                          >
                            {getEventLabel(ev)}
                          </p>
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {isTimed ? (
                              isOngoing ? (
                                <>
                                  <span className="font-mono">
                                    з {formatClockTime(ev.startTime)}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span
                                    className={`font-medium ${
                                      ev.type === 'sleep'
                                        ? 'text-indigo-600 dark:text-indigo-300'
                                        : 'text-sky-600 dark:text-sky-300'
                                    }`}
                                  >
                                    {formatDurationUk(durationMs ?? 0)}
                                  </span>
                                </>
                              ) : (
                                <>
                                  <span className="font-mono">
                                    {formatClockTime(ev.startTime)}–{formatClockTime(ev.endTime!)}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-slate-700 dark:text-slate-300">
                                    {formatDurationUk(durationMs ?? 0)}
                                  </span>
                                </>
                              )
                            ) : ev.type === 'note' ? (
                              <>
                                <span className="font-mono">{formatClockTime(ev.startTime)}</span>
                                <span aria-hidden="true">·</span>
                                <span>Нотатка</span>
                              </>
                            ) : (
                              <span className="font-mono">{formatClockTime(ev.startTime)}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center shrink-0">
                        <button
                          type="button"
                          onClick={() => onEdit(ev)}
                          aria-label="Редагувати час"
                          title="Редагувати час"
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 active:scale-[0.94] transition cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(ev)}
                          aria-label="Видалити запис"
                          title="Видалити запис"
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 active:scale-[0.94] transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {filteredEvents.length > visibleLimit && (
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 40)}
              className="w-full min-h-[46px] rounded-2xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 active:scale-[0.98] transition cursor-pointer"
            >
              Показати ще ({filteredEvents.length - visibleLimit})
            </button>
          )}
        </div>
      )}
    </section>
  );
};
