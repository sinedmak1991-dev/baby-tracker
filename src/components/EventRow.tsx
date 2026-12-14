import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import type { BabyEvent } from '../types';
import { triggerHaptic } from '../utils/haptics';
import {
  formatClockTime,
  formatDurationUk,
  formatFeedingDurationUk,
  getEventLabel,
} from '../utils/time';

export function getEventIcon(event: BabyEvent): { emoji: string; tintClass: string } {
  switch (event.type) {
    case 'sleep':
      return {
        emoji: event.endTime === null ? '💤' : '🌙',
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

interface EventRowProps {
  event: BabyEvent;
  nowMs: number;
  onEdit: (event: BabyEvent) => void;
  onDelete: (event: BabyEvent) => void;
}

export const EventRow: React.FC<EventRowProps> = ({
  event,
  nowMs,
  onEdit,
  onDelete,
}) => {
  const icon = getEventIcon(event);
  const isTimed =
    event.type === 'sleep' ||
    ((event.type === 'feed_left' || event.type === 'feed_right') &&
      event.endTime !== undefined);
  const isOngoing = isTimed && event.endTime === null;
  const durationMs = isTimed
    ? Math.max(0, (event.endTime ?? nowMs) - event.startTime)
    : null;

  return (
    <div className="flex items-center justify-between gap-2 pl-3.5 pr-1.5 py-2.5 animate-fadeIn">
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
              event.type === 'note' ||
              event.type === 'medicine' ||
              event.type === 'vitamin_d'
                ? 'line-clamp-2 leading-snug'
                : 'truncate'
            }`}
          >
            {getEventLabel(event)}
          </p>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {isTimed ? (
              isOngoing ? (
                <>
                  <span className="font-mono">з {formatClockTime(event.startTime)}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-medium ${
                      event.type === 'sleep'
                        ? 'text-indigo-600 dark:text-indigo-300'
                        : 'text-sky-600 dark:text-sky-300'
                    }`}
                  >
                    {event.type === 'sleep'
                      ? formatDurationUk(durationMs ?? 0)
                      : formatFeedingDurationUk(durationMs ?? 0)}
                  </span>
                </>
              ) : event.type === 'sleep' ? (
                <>
                  <span className="font-mono">
                    {formatClockTime(event.startTime)}–{formatClockTime(event.endTime!)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {formatDurationUk(durationMs ?? 0)}
                  </span>
                </>
              ) : (
                <span className="font-mono">
                  {formatClockTime(event.startTime)}–{formatClockTime(event.endTime!)}
                </span>
              )
            ) : event.type === 'note' ? (
              <>
                <span className="font-mono">{formatClockTime(event.startTime)}</span>
                <span aria-hidden="true">·</span>
                <span>Нотатка</span>
              </>
            ) : (
              <span className="font-mono">{formatClockTime(event.startTime)}</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={() => {
            triggerHaptic(12);
            onEdit(event);
          }}
          aria-label="Редагувати час"
          title="Редагувати час"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-white/10 transition-all duration-150 active:scale-95 cursor-pointer"
        >
          <Pencil className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            triggerHaptic(15);
            onDelete(event);
          }}
          aria-label="Видалити запис"
          title="Видалити запис"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition-all duration-150 active:scale-95 cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
