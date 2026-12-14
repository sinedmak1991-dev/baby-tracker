import React from 'react';
import {
  Bath,
  CalendarCheck2,
  CircleDot,
  Droplet,
  Droplets,
  FileText,
  Image as ImageIcon,
  Milk,
  Moon,
  Pencil,
  Pill,
  TestTube2,
  Thermometer,
  Trash2,
  Waves,
} from 'lucide-react';
import type { BabyEvent } from '../types';
import { triggerHaptic } from '../utils/haptics';
import {
  formatClockTime,
  formatDurationUk,
  formatFeedingDurationUk,
  getEventLabel,
} from '../utils/time';

export const EventIconBadge: React.FC<{ event: BabyEvent }> = ({ event }) => {
  switch (event.type) {
    case 'sleep':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400"
          aria-hidden="true"
        >
          <Moon className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    case 'feed_left':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-sky-500/15 text-sky-700 dark:text-sky-300 text-sm font-bold"
          aria-hidden="true"
        >
          Л
        </div>
      );
    case 'feed_right':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-sky-500/15 text-sky-700 dark:text-sky-300 text-sm font-bold"
          aria-hidden="true"
        >
          П
        </div>
      );
    case 'feed_bottle':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-sky-500/15 text-sky-600 dark:text-sky-400"
          aria-hidden="true"
        >
          <Milk className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    case 'diaper_wet':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-sky-500/15 text-sky-600 dark:text-sky-400"
          aria-hidden="true"
        >
          <Droplet className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    case 'diaper_dirty':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-amber-500/15 text-amber-600 dark:text-amber-400"
          aria-hidden="true"
        >
          <CircleDot className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    case 'vitamin_d':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          aria-hidden="true"
        >
          <Droplets className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    case 'medicine':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-rose-500/15 text-rose-600 dark:text-rose-400"
          aria-hidden="true"
        >
          <Pill className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    case 'spit_up':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-purple-500/15 text-purple-600 dark:text-purple-400"
          aria-hidden="true"
        >
          <Waves className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    case 'bath':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-cyan-500/15 text-cyan-600 dark:text-cyan-400"
          aria-hidden="true"
        >
          <Bath className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    case 'temperature': {
      const isHigh =
        typeof event.temperatureC === 'number' && event.temperatureC >= 37.5;
      return (
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
            isHigh
              ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
              : 'bg-orange-500/15 text-orange-600 dark:text-orange-400'
          }`}
          aria-hidden="true"
        >
          <Thermometer className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    }
    case 'lab_test': {
      const isAbnormal = event.labStatus === 'abnormal';
      return (
        <div
          className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
            isAbnormal
              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
              : 'bg-teal-500/15 text-teal-600 dark:text-teal-400'
          }`}
          aria-hidden="true"
        >
          <TestTube2 className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    }
    case 'visit':
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400"
          aria-hidden="true"
        >
          <CalendarCheck2 className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
    case 'note':
    default:
      return (
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-slate-500/15 dark:bg-slate-500/20 text-slate-600 dark:text-slate-300"
          aria-hidden="true"
        >
          <FileText className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </div>
      );
  }
};

interface EventRowProps {
  event: BabyEvent;
  nowMs: number;
  onEdit: (event: BabyEvent) => void;
  onDelete: (event: BabyEvent) => void;
  onViewPhoto?: (event: BabyEvent) => void;
}

export const EventRow: React.FC<EventRowProps> = ({
  event,
  nowMs,
  onEdit,
  onDelete,
  onViewPhoto,
}) => {
  const isTimed =
    event.type === 'sleep' ||
    ((event.type === 'feed_left' || event.type === 'feed_right') &&
      event.endTime !== undefined);
  const isOngoing = isTimed && event.endTime === null;
  const durationMs = isTimed
    ? Math.max(0, (event.endTime ?? nowMs) - event.startTime)
    : (event.type === 'feed_left' || event.type === 'feed_right') &&
        typeof event.durationSeconds === 'number' &&
        event.durationSeconds > 0
      ? event.durationSeconds * 1000
      : null;

  return (
    <div className="flex items-start justify-between gap-2 pl-3.5 pr-1.5 py-2.5 animate-fadeIn">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="pt-0.5 shrink-0">
          <EventIconBadge event={event} />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          {event.type === 'lab_test' ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words whitespace-normal leading-snug">
                  {event.labTitle || 'Аналіз'}
                </p>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-lg text-[10px] font-bold leading-none border ${
                    event.labStatus === 'abnormal'
                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35'
                      : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                  }`}
                >
                  {event.labStatus === 'abnormal' ? 'Відхилення' : 'Норма'}
                </span>
              </div>

              {event.noteText && (
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-300 break-words whitespace-normal leading-snug">
                  {event.noteText}
                </p>
              )}

              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                <span className="font-mono">{formatClockTime(event.startTime)}</span>
                {event.labPhotoDataUrl && onViewPhoto && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(12);
                      onViewPhoto(event);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg theme-surface-interactive border text-[11px] font-semibold text-teal-700 dark:text-teal-300 active:scale-95 transition cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                    <span>Фото бланку</span>
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 break-words whitespace-normal leading-snug">
                {getEventLabel(event)}
              </p>
              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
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
                  ) : (
                    <>
                      <span className="font-mono">
                        {formatClockTime(event.startTime)}–{formatClockTime(event.endTime!)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {event.type === 'sleep'
                          ? formatDurationUk(durationMs ?? 0)
                          : formatFeedingDurationUk(durationMs ?? 0)}
                      </span>
                    </>
                  )
                ) : durationMs !== null ? (
                  <>
                    <span className="font-mono">{formatClockTime(event.startTime)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {formatFeedingDurationUk(durationMs)}
                    </span>
                  </>
                ) : event.type === 'note' ? (
                  <>
                    <span className="font-mono">{formatClockTime(event.startTime)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Нотатка</span>
                  </>
                ) : event.type === 'visit' ? (
                  <>
                    <span className="font-mono">{formatClockTime(event.startTime)}</span>
                    <span aria-hidden="true">·</span>
                    <span>Виконаний візит</span>
                  </>
                ) : (
                  <span className="font-mono">{formatClockTime(event.startTime)}</span>
                )}
              </div>
            </>
          )}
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
