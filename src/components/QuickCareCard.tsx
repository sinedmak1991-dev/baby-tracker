import React from 'react';
import type { EventType } from '../types';

export type InstantCareType = Extract<
  EventType,
  'diaper_wet' | 'diaper_dirty' | 'vitamin_d' | 'medicine' | 'spit_up' | 'bath'
>;

interface QuickCareCardProps {
  isSaving: boolean;
  onLogCare: (type: InstantCareType) => void;
  onOpenTemperature: () => void;
  onOpenNote: () => void;
}

interface CareButtonItem {
  key: string;
  emoji: string;
  title: string;
  subtitle?: string;
  onClick: () => void;
}

export const QuickCareCard: React.FC<QuickCareCardProps> = ({
  isSaving,
  onLogCare,
  onOpenTemperature,
  onOpenNote,
}) => {
  const buttons: CareButtonItem[] = [
    {
      key: 'diaper_wet',
      emoji: '🧷',
      title: 'Підгузок',
      subtitle: 'мокрий',
      onClick: () => onLogCare('diaper_wet'),
    },
    {
      key: 'diaper_dirty',
      emoji: '💩',
      title: 'Підгузок',
      subtitle: 'брудний',
      onClick: () => onLogCare('diaper_dirty'),
    },
    {
      key: 'vitamin_d',
      emoji: '💧',
      title: 'Вітамін D',
      onClick: () => onLogCare('vitamin_d'),
    },
    {
      key: 'medicine',
      emoji: '💊',
      title: 'Ліки /',
      subtitle: 'Коліки',
      onClick: () => onLogCare('medicine'),
    },
    {
      key: 'spit_up',
      emoji: '🤮',
      title: 'Зригування',
      onClick: () => onLogCare('spit_up'),
    },
    {
      key: 'bath',
      emoji: '🛁',
      title: 'Купання',
      onClick: () => onLogCare('bath'),
    },
    {
      key: 'temperature',
      emoji: '🌡️',
      title: 'Температура',
      onClick: onOpenTemperature,
    },
    {
      key: 'note',
      emoji: '📝',
      title: 'Нотатка',
      onClick: onOpenNote,
    },
  ];

  return (
    <section
      aria-label="Швидкий догляд"
      className="rounded-3xl bg-white dark:bg-[#1e293b] border border-slate-200/80 dark:border-slate-700/50 p-4 sm:p-5"
    >
      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3.5">
        Швидкий догляд
      </h2>

      <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
        {buttons.map((btn) => (
          <button
            key={btn.key}
            type="button"
            disabled={isSaving}
            onClick={btn.onClick}
            className="min-h-[78px] rounded-2xl px-1 py-2.5 flex flex-col items-center justify-center gap-1 border bg-slate-50 hover:bg-slate-100 dark:bg-[#162032] dark:hover:bg-[#243249] border-slate-200/80 dark:border-slate-700/60 text-slate-900 dark:text-slate-100 active:scale-[0.96] transition disabled:opacity-60 cursor-pointer"
          >
            <span aria-hidden="true" className="text-xl leading-none">
              {btn.emoji}
            </span>
            <span className="text-[11px] sm:text-xs font-semibold leading-tight text-center tracking-[-0.01em] max-w-full px-0.5">
              {btn.title}
            </span>
            {btn.subtitle && (
              <span className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-none text-center">
                {btn.subtitle}
              </span>
            )}
          </button>
        ))}
      </div>
    </section>
  );
};
