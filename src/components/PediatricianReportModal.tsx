import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileText, Loader2, Printer, X } from 'lucide-react';
import type { BabyEvent, GrowthRecord } from '../types';
import { pluralizeUk } from '../utils/analytics';
import { calculateBabyAge, formatBirthDateUk } from '../utils/babyAge';
import {
  buildPediatricianReport,
  formatDateTimeUk,
  formatEventTimeRange,
  formatIsoDateLocal,
  formatReportEventDescription,
  formatShortDateUk,
  type ReportPeriod,
} from '../utils/export';
import { triggerHaptic } from '../utils/haptics';
import {
  exportReportElementToPdf,
  preloadPdfLibraries,
} from '../utils/pdfGenerator';
import { formatDurationUk } from '../utils/time';
import {
  computeGrowthSnapshot,
  formatSignedCm,
  formatSignedGrams,
  formatWeightGrams,
} from './GrowthCard';

interface PediatricianReportModalProps {
  isOpen: boolean;
  events: BabyEvent[];
  growthRecords: GrowthRecord[];
  birthDate?: string | null;
  selectedDayStart?: number;
  onClose: () => void;
}

const PERIOD_OPTIONS: { id: ReportPeriod; shortLabel: string; fullLabel: string }[] = [
  { id: '1d', shortLabel: '1 день', fullLabel: 'За 1 день' },
  { id: '7d', shortLabel: '7 днів', fullLabel: 'За останні 7 днів' },
  { id: '14d', shortLabel: '14 днів', fullLabel: 'За останні 14 днів' },
  { id: '30d', shortLabel: '30 днів', fullLabel: 'За останні 30 днів' },
  { id: 'all', shortLabel: 'Весь період', fullLabel: 'За весь завантажений період' },
];

function getHighlightStyle(type: BabyEvent['type']): {
  rowBg: string;
  badgeClass: string;
  badgeText: string;
} | null {
  switch (type) {
    case 'temperature':
      return {
        rowBg: 'bg-rose-50/90 border-l-[3px] border-l-rose-500',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-200',
        badgeText: 'Температура',
      };
    case 'medicine':
      return {
        rowBg: 'bg-violet-50/90 border-l-[3px] border-l-violet-500',
        badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
        badgeText: 'Ліки',
      };
    case 'vitamin_d':
      return {
        rowBg: 'bg-sky-50/90 border-l-[3px] border-l-sky-500',
        badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
        badgeText: 'Вітаміни',
      };
    case 'note':
      return {
        rowBg: 'bg-amber-50/90 border-l-[3px] border-l-amber-500',
        badgeClass: 'bg-amber-100 text-amber-900 border-amber-200',
        badgeText: 'Нотатка',
      };
    case 'lab_test':
      return {
        rowBg: 'bg-teal-50/90 border-l-[3px] border-l-teal-500',
        badgeClass: 'bg-teal-100 text-teal-900 border-teal-200',
        badgeText: 'Аналіз',
      };
    case 'visit':
      return {
        rowBg: 'bg-indigo-50/90 border-l-[3px] border-l-indigo-500',
        badgeClass: 'bg-indigo-100 text-indigo-900 border-indigo-200',
        badgeText: 'Візит',
      };
    default:
      return null;
  }
}

export const PediatricianReportModal: React.FC<PediatricianReportModalProps> = ({
  isOpen,
  events,
  growthRecords,
  birthDate,
  selectedDayStart,
  onClose,
}) => {
  const [period, setPeriod] = useState<ReportPeriod>('7d');
  const [generatedAt, setGeneratedAt] = useState<number>(() => Date.now());
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const reportSheetRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;
    setGeneratedAt(Date.now());
    setPdfError(null);
    preloadPdfLibraries();
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen]);

  const report = useMemo(() => {
    if (!isOpen) return null;
    return buildPediatricianReport(events, period, generatedAt, selectedDayStart);
  }, [isOpen, events, period, generatedAt, selectedDayStart]);

  const growthSnapshot = useMemo(
    () => computeGrowthSnapshot(growthRecords),
    [growthRecords]
  );

  const babyAgeAtReport = useMemo(
    () => calculateBabyAge(birthDate, generatedAt),
    [birthDate, generatedAt]
  );

  if (!isOpen || !report) return null;

  const handleGeneratePdf = async () => {
    if (isGeneratingPdf || !reportSheetRef.current) return;
    triggerHaptic(15);
    setPdfError(null);
    setIsGeneratingPdf(true);

    try {
      const dateSlug = formatIsoDateLocal(generatedAt);
      const filename = `zvit-pediatru-${dateSlug}.pdf`;
      await exportReportElementToPdf(reportSheetRef.current, filename);
    } catch (err) {
      console.error('PDF export error:', err);
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Не вдалося сформувати PDF-файл. Спробуйте ще раз або скористайтесь кнопкою друку.';
      setPdfError(message);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = () => {
    triggerHaptic(15);
    const prevTitle = document.title;
    const dateSlug = formatIsoDateLocal(generatedAt);
    document.title = `Малятко — Звіт для педіатра (${dateSlug})`;

    const restoreTitle = () => {
      document.title = prevTitle;
      window.removeEventListener('afterprint', restoreTitle);
    };
    window.addEventListener('afterprint', restoreTitle);

    window.print();
    // Fallback restore in browsers where afterprint is delayed or unsupported
    window.setTimeout(restoreTitle, 2000);
  };

  const bottleTotalsText = (() => {
    const parts: string[] = [];
    if (report.totalBottleMl > 0) parts.push(`${report.totalBottleMl} мл`);
    if (report.totalBottleG > 0) parts.push(`${report.totalBottleG} г`);
    return parts.join(' + ');
  })();

  const eventsWord = pluralizeUk(
    report.filteredEvents.length,
    'запис',
    'записи',
    'записів'
  );

  const hasLabTests = report.labTests.length > 0;
  const hasHighlighted = report.highlightedEvents.length > 0;
  const labSectionNumber = 2;
  const highlightedSectionNumber = hasLabTests ? 3 : 2;
  const journalSectionNumber =
    2 + (hasLabTests ? 1 : 0) + (hasHighlighted ? 1 : 0);

  return createPortal(
    <div
      className="print-report-overlay fixed inset-0 z-50 overflow-y-auto bg-black/75 backdrop-blur-sm p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] flex items-start sm:items-center justify-center"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pediatrician-report-modal-title"
    >
      <div
        className="print-report-card w-full max-w-[820px] max-h-[90dvh] flex flex-col overflow-hidden my-auto rounded-3xl theme-modal-card border shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Screen-only sticky header & toolbar (hidden in @media print) */}
        <div className="no-print shrink-0 sticky top-0 z-20 theme-modal-header border-b px-4 sm:px-5 py-3.5 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2
                id="pediatrician-report-modal-title"
                className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white truncate"
              >
                <FileText className="w-4 h-4 text-[var(--theme-accent-text)] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="truncate">Звіт для педіатра (PDF)</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                Попередній перегляд формату A4 · збереження або відправка файлу PDF
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити"
              className="min-h-[40px] min-w-[40px] p-2.5 flex items-center justify-center rounded-xl theme-surface-interactive border text-slate-700 dark:text-slate-200 active:scale-95 transition shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div
              role="group"
              aria-label="Період звіту"
              className="grid grid-cols-5 gap-1 p-1 rounded-2xl theme-track border flex-1"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isGeneratingPdf}
                    onClick={() => {
                      setPeriod(opt.id);
                      setPdfError(null);
                    }}
                    className={`min-h-[40px] px-1 sm:px-2 rounded-xl text-[11px] sm:text-xs font-semibold leading-tight text-center transition-all duration-150 active:scale-95 disabled:opacity-60 cursor-pointer ${
                      active
                        ? 'bg-[var(--theme-card-solid)] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isGeneratingPdf}
                onClick={handleGeneratePdf}
                className="flex-1 sm:flex-none min-h-[44px] px-4 sm:px-5 rounded-2xl theme-btn-primary text-sm font-bold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-70 cursor-pointer"
              >
                {isGeneratingPdf ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" strokeWidth={2} />
                    <span>Формування PDF...</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>Зберегти PDF</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isGeneratingPdf}
                onClick={handlePrint}
                title="Друк на принтері (ПК)"
                aria-label="Друк на принтері"
                className="min-h-[44px] min-w-[44px] px-3 rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition disabled:opacity-60 shrink-0 cursor-pointer"
              >
                <Printer className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span className="hidden sm:inline">Друк</span>
              </button>
            </div>
          </div>

          {pdfError && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {pdfError}
            </p>
          )}
        </div>

        {/* Scrollable report preview area */}
        <div className="print-report-body flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5 bg-[var(--theme-surface-track)]">
        {/* Clean light A4 Printable Report Sheet (always light theme, even in dark mode) */}
        <article
          ref={reportSheetRef}
          className="print-report-sheet rounded-2xl bg-white text-slate-900 border border-slate-200 p-4 sm:p-8 shadow-sm"
        >
          {/* Document Header */}
          <header className="border-b-2 border-slate-900 pb-4 mb-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Медичний щоденник спостереження
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-950 leading-tight mt-0.5">
                  Щоденник сну, годування та догляду — Малятко
                </h1>
              </div>
              <div className="text-xs text-slate-600 sm:text-right tabular-nums shrink-0">
                <div>
                  <span className="font-semibold text-slate-800">Дата формування:</span>{' '}
                  {formatDateTimeUk(generatedAt)}
                </div>
                <div className="mt-0.5">
                  <span className="font-semibold text-slate-800">Період:</span>{' '}
                  {report.period === '1d'
                    ? `${report.periodLabel} (${formatShortDateUk(report.rangeStart)})`
                    : `${report.periodLabel} (${formatShortDateUk(report.rangeStart)} – ${formatShortDateUk(report.rangeEnd)})`}
                </div>
              </div>
            </div>

            {/* Baby Birth Date & Age Line in Report Header */}
            {birthDate && babyAgeAtReport && (
              <div className="mt-3 pt-2.5 border-t border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-800 tabular-nums">
                <span>
                  <span className="font-bold text-slate-900">Дата народження:</span>{' '}
                  {formatBirthDateUk(birthDate)}
                </span>
                <span aria-hidden="true" className="text-slate-400">
                  ·
                </span>
                <span>
                  <span className="font-bold text-slate-900">Вік на момент звіту:</span>{' '}
                  {babyAgeAtReport.shortLabel}
                </span>
              </div>
            )}

            {/* Latest Anthropometry Line in Report Header */}
            {(growthSnapshot.latestWeight ||
              growthSnapshot.latestHeight ||
              growthSnapshot.latestHead) && (
              <div
                className={`${
                  birthDate && babyAgeAtReport ? 'mt-2 pt-2' : 'mt-3 pt-2.5'
                } border-t border-slate-200 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-800 tabular-nums`}
              >
                <span className="font-bold text-slate-900">Антропометрія:</span>
                {growthSnapshot.latestWeight && (
                  <span>
                    Вага:{' '}
                    <strong className="text-slate-950">
                      {formatWeightGrams(growthSnapshot.latestWeight.weightGrams)}
                    </strong>
                    {growthSnapshot.weightDeltaGrams !== null
                      ? ` (${formatSignedGrams(growthSnapshot.weightDeltaGrams)}${
                          growthSnapshot.weightDeltaDays &&
                          growthSnapshot.weightDeltaDays > 0
                            ? ` за ${growthSnapshot.weightDeltaDays} дн.`
                            : ''
                        })`
                      : ''}
                    <span className="text-slate-500">
                      {' '}
                      від {formatShortDateUk(growthSnapshot.latestWeight.startTime)}
                    </span>
                  </span>
                )}
                {growthSnapshot.latestHeight && (
                  <span>
                    Зріст:{' '}
                    <strong className="text-slate-950">
                      {growthSnapshot.latestHeight.heightCm.toFixed(1)} см
                    </strong>
                    {growthSnapshot.heightDeltaCm !== null
                      ? ` (${formatSignedCm(growthSnapshot.heightDeltaCm)})`
                      : ''}
                  </span>
                )}
                {growthSnapshot.latestHead && (
                  <span>
                    Голова:{' '}
                    <strong className="text-slate-950">
                      {growthSnapshot.latestHead.headCm.toFixed(1)} см
                    </strong>
                    {growthSnapshot.headDeltaCm !== null
                      ? ` (${formatSignedCm(growthSnapshot.headDeltaCm)})`
                      : ''}
                  </span>
                )}
              </div>
            )}
          </header>

          {/* Compact Period Overview Strip */}
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-6 print-avoid-break">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                {report.period === '1d' ? 'Сон за добу' : 'Середній сон / добу'}
              </div>
              <div className="mt-1 text-base font-bold text-slate-950 tabular-nums">
                {report.avgSleepMsPerDay > 0
                  ? formatDurationUk(report.avgSleepMsPerDay)
                  : '—'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Годувань за період
              </div>
              <div className="mt-1 text-base font-bold text-slate-950 tabular-nums">
                {report.totalFeeds}
                {bottleTotalsText ? (
                  <span className="text-xs font-semibold text-slate-600">
                    {' '}
                    · {bottleTotalsText}
                  </span>
                ) : null}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                Грудь: {report.totalBreastFeeds} · Пляшечка: {report.totalBottleFeeds}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Підгузки (мокрі / брудні)
              </div>
              <div className="mt-1 text-base font-bold text-slate-950 tabular-nums">
                {report.totalWetDiapers} / {report.totalDirtyDiapers}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                Всього записів: {report.filteredEvents.length} {eventsWord}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Темп. / Ліки / Вітаміни / Нотатки
              </div>
              <div className="mt-1 text-base font-bold text-slate-950 tabular-nums">
                {report.totalTempCount} / {report.totalMedCount} / {report.totalVitaminCount} /{' '}
                {report.totalNoteCount}
              </div>
            </div>
          </section>

          {/* 1. Daily Summary Table */}
          <section className="mb-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900 mb-2.5">
              1. Зведена таблиця по днях
            </h2>

            {report.days.length === 0 ? (
              <p className="text-xs text-slate-500 border border-slate-200 rounded-xl p-4">
                За обраний період записів немає.
              </p>
            ) : (
              <div className="overflow-x-auto print:overflow-visible rounded-xl border border-slate-300">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-300 text-[11px] font-bold text-slate-800">
                      <th className="py-2 px-2.5 whitespace-nowrap">Дата</th>
                      <th className="py-2 px-2.5 whitespace-nowrap">Загальний сон</th>
                      <th className="py-2 px-2.5 whitespace-nowrap">
                        Годування + пляшечка
                      </th>
                      <th className="py-2 px-2.5 whitespace-nowrap">
                        Підгузки (мокр. / бруд.)
                      </th>
                      <th className="py-2 px-2.5">Температура / Ліки / Вітаміни</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {report.days.map((day) => {
                      const bottleParts: string[] = [];
                      if (day.summary.totalBottleMl > 0) {
                        bottleParts.push(`${day.summary.totalBottleMl} мл`);
                      }
                      if (day.summary.totalBottleG > 0) {
                        bottleParts.push(`${day.summary.totalBottleG} г`);
                      }
                      const bottleSuffix =
                        bottleParts.length > 0 ? ` (${bottleParts.join(' + ')})` : '';

                      const medCells: string[] = [];
                      if (day.temperatures.length > 0) {
                        medCells.push(`Темп.: ${day.temperatures.join(', ')}`);
                      }
                      if (day.medicines.length > 0) {
                        medCells.push(`Ліки: ${day.medicines.join(', ')}`);
                      }
                      if (day.vitamins.length > 0) {
                        medCells.push(`Вітаміни: ${day.vitamins.join(', ')}`);
                      }

                      return (
                        <tr key={day.dayStart} className="align-top">
                          <td className="py-2 px-2.5 font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                            {day.dateLabel}{' '}
                            <span className="font-normal text-slate-500">
                              ({day.weekdayLabel})
                            </span>
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap tabular-nums text-slate-900">
                            {day.summary.totalSleepMs > 0 ? (
                              <>
                                <span className="font-semibold">
                                  {formatDurationUk(day.summary.totalSleepMs)}
                                </span>
                                <span className="text-slate-500">
                                  {' '}
                                  ({day.summary.sleepCount})
                                </span>
                              </>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap tabular-nums text-slate-900">
                            {day.summary.feedCount > 0 ? (
                              <>
                                <span className="font-semibold">
                                  {day.summary.feedCount}
                                </span>
                                {bottleSuffix ? (
                                  <span className="text-slate-700">{bottleSuffix}</span>
                                ) : null}
                              </>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-2.5 whitespace-nowrap tabular-nums text-slate-900">
                            {day.summary.wetDiaperCount > 0 ||
                            day.summary.dirtyDiaperCount > 0 ? (
                              <span>
                                {day.summary.wetDiaperCount} /{' '}
                                {day.summary.dirtyDiaperCount}
                              </span>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-2 px-2.5 text-slate-800 leading-snug">
                            {medCells.length > 0 ? (
                              <div className="space-y-0.5">
                                {day.temperatures.length > 0 && (
                                  <div className="font-semibold text-rose-700">
                                    Темп.: {day.temperatures.join(', ')}
                                  </div>
                                )}
                                {day.medicines.length > 0 && (
                                  <div className="font-medium text-violet-800">
                                    Ліки: {day.medicines.join(', ')}
                                  </div>
                                )}
                                {day.vitamins.length > 0 && (
                                  <div className="text-sky-800">
                                    Вітаміни: {day.vitamins.join(', ')}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 2. Lab Tests & Examinations for the Period */}
          {hasLabTests && (
            <section className="mb-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900 mb-2.5">
                {labSectionNumber}. Результати аналізів та обстежень за період
              </h2>
              <div className="rounded-xl border border-slate-300 divide-y divide-slate-200 overflow-hidden">
                {report.labTests.map((ev) => {
                  const isAbnormal = ev.labStatus === 'abnormal';
                  return (
                    <div
                      key={`lab-${ev.id}`}
                      className={`px-3 py-2 flex flex-wrap sm:flex-nowrap items-baseline gap-x-2.5 gap-y-1 text-xs print-avoid-break ${
                        isAbnormal
                          ? 'bg-amber-50/90 border-l-[3px] border-l-amber-500'
                          : 'bg-emerald-50/60 border-l-[3px] border-l-emerald-500'
                      }`}
                    >
                      <span className="font-mono tabular-nums font-semibold text-slate-700 whitespace-nowrap shrink-0">
                        {formatShortDateUk(ev.startTime)}
                      </span>
                      <span className="font-bold text-slate-950 break-words">
                        {ev.labTitle || 'Аналіз'}
                      </span>
                      <span
                        className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap shrink-0 ${
                          isAbnormal
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        }`}
                      >
                        {isAbnormal ? 'Є відхилення' : 'В межах норми'}
                      </span>
                      {ev.noteText && (
                        <span className="text-slate-800 break-words min-w-0 flex-1">
                          — {ev.noteText}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Highlighted Clinical Entries (Temperature, Medicines, Vitamins, Notes) */}
          {hasHighlighted && (
            <section className="mb-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900 mb-2.5">
                {highlightedSectionNumber}. Важливі медичні записи та нотатки
              </h2>
              <div className="rounded-xl border border-slate-300 divide-y divide-slate-200 overflow-hidden">
                {report.highlightedEvents.map((ev) => {
                  const style = getHighlightStyle(ev.type);
                  return (
                    <div
                      key={`hl-${ev.id}`}
                      className={`px-3 py-2 flex items-baseline gap-2.5 text-xs print-avoid-break ${
                        style ? style.rowBg : ''
                      }`}
                    >
                      <span className="font-mono tabular-nums font-semibold text-slate-700 whitespace-nowrap shrink-0">
                        {formatDateTimeUk(ev.startTime)}
                      </span>
                      {style && (
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap shrink-0 ${style.badgeClass}`}
                        >
                          {style.badgeText}
                        </span>
                      )}
                      <span className="font-medium text-slate-950 break-words">
                        {formatReportEventDescription(ev)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Full Chronological Event & Notes Journal */}
          <section>
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-900 mb-2.5">
              {journalSectionNumber}. Детальний журнал подій та нотаток
            </h2>

            {report.days.every((d) => d.events.length === 0) ? (
              <p className="text-xs text-slate-500 border border-slate-200 rounded-xl p-4">
                За обраний період детальних подій не зафіксовано.
              </p>
            ) : (
              <div className="space-y-4">
                {report.days
                  .filter((day) => day.events.length > 0)
                  .map((day) => (
                    <div
                      key={`journal-${day.dayStart}`}
                      className="rounded-xl border border-slate-300 overflow-hidden"
                    >
                      <div className="bg-slate-100 border-b border-slate-300 px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-900">
                        <span>
                          {day.dateLabel} ({day.weekdayLabel})
                        </span>
                        <span className="font-medium text-slate-600 tabular-nums">
                          {day.events.length}{' '}
                          {pluralizeUk(day.events.length, 'подія', 'події', 'подій')}
                        </span>
                      </div>
                      <div className="divide-y divide-slate-200">
                        {day.events.map((ev) => {
                          const style = getHighlightStyle(ev.type);
                          return (
                            <div
                              key={ev.id}
                              className={`px-3 py-1.5 flex items-baseline gap-3 text-xs print-avoid-break ${
                                style ? style.rowBg : 'bg-white'
                              }`}
                            >
                              <span className="font-mono tabular-nums text-[11px] font-semibold text-slate-600 whitespace-nowrap shrink-0 min-w-[116px]">
                                {formatEventTimeRange(ev, generatedAt)}
                              </span>
                              <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-1.5">
                                {style && (
                                  <span
                                    className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold leading-none whitespace-nowrap ${style.badgeClass}`}
                                  >
                                    {style.badgeText}
                                  </span>
                                )}
                                <span
                                  className={`break-words ${
                                    style
                                      ? 'font-semibold text-slate-950'
                                      : 'text-slate-800'
                                  }`}
                                >
                                  {formatReportEventDescription(ev)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </section>

          <footer className="mt-6 pt-3 border-t border-slate-200 text-[10px] text-slate-500 flex items-center justify-between gap-2">
            <span>Сформовано у додатку «Малятко»</span>
            <span className="tabular-nums">{formatDateTimeUk(generatedAt)}</span>
          </footer>
        </article>
        </div>
      </div>
    </div>,
    document.body
  );
};
