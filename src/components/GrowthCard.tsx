import React, { useMemo, useRef, useState } from 'react';
import { Plus, Ruler, Trash2 } from 'lucide-react';
import type { GrowthRecord } from '../types';
import { formatIsoDateLocal, formatShortDateUk } from '../utils/export';
import { triggerHaptic } from '../utils/haptics';
import { getStartOfDay, pad2 } from '../utils/time';

interface GrowthCardProps {
  records: GrowthRecord[];
  nowMs: number;
  onAddRecord: (record: {
    startTime: number;
    weightGrams?: number;
    heightCm?: number;
    headCm?: number;
  }) => void;
  onDeleteRecord: (id: string) => void;
}

export function formatWeightGrams(grams: number): string {
  const rounded = Math.round(grams);
  const str = String(Math.abs(rounded));
  const formatted = str.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${rounded < 0 ? '-' : ''}${formatted} г`;
}

export function formatSignedGrams(delta: number): string {
  const rounded = Math.round(delta);
  const absFormatted = String(Math.abs(rounded)).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ' '
  );
  if (rounded > 0) return `+${absFormatted} г`;
  if (rounded < 0) return `-${absFormatted} г`;
  return '0 г';
}

export function formatSignedCm(delta: number): string {
  const rounded = Math.round(delta * 10) / 10;
  const absStr = Math.abs(rounded).toFixed(1);
  if (rounded > 0) return `+${absStr} см`;
  if (rounded < 0) return `-${absStr} см`;
  return '0.0 см';
}

export function computeGrowthSnapshot(records: GrowthRecord[]) {
  const sortedDesc = [...records].sort((a, b) => b.startTime - a.startTime);

  const weightEntries = sortedDesc.filter(
    (r): r is GrowthRecord & { weightGrams: number } =>
      typeof r.weightGrams === 'number'
  );
  const heightEntries = sortedDesc.filter(
    (r): r is GrowthRecord & { heightCm: number } =>
      typeof r.heightCm === 'number'
  );
  const headEntries = sortedDesc.filter(
    (r): r is GrowthRecord & { headCm: number } => typeof r.headCm === 'number'
  );

  const latestWeight = weightEntries[0] ?? null;
  const prevWeight = weightEntries[1] ?? null;
  const weightDeltaGrams =
    latestWeight && prevWeight
      ? latestWeight.weightGrams - prevWeight.weightGrams
      : null;
  const weightDeltaDays =
    latestWeight && prevWeight
      ? Math.max(
          0,
          Math.round(
            (getStartOfDay(latestWeight.startTime) -
              getStartOfDay(prevWeight.startTime)) /
              86_400_000
          )
        )
      : null;

  const latestHeight = heightEntries[0] ?? null;
  const prevHeight = heightEntries[1] ?? null;
  const heightDeltaCm =
    latestHeight && prevHeight
      ? Math.round((latestHeight.heightCm - prevHeight.heightCm) * 10) / 10
      : null;

  const latestHead = headEntries[0] ?? null;
  const prevHead = headEntries[1] ?? null;
  const headDeltaCm =
    latestHead && prevHead
      ? Math.round((latestHead.headCm - prevHead.headCm) * 10) / 10
      : null;

  return {
    sortedDesc,
    weightChronological: [...weightEntries].reverse(),
    latestWeight,
    weightDeltaGrams,
    weightDeltaDays,
    latestHeight,
    heightDeltaCm,
    latestHead,
    headDeltaCm,
  };
}

export const GrowthCard: React.FC<GrowthCardProps> = ({
  records,
  nowMs,
  onAddRecord,
  onDeleteRecord,
}) => {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [weightInput, setWeightInput] = useState('');
  const [heightInput, setHeightInput] = useState('');
  const [headInput, setHeadInput] = useState('');
  const [dateInput, setDateInput] = useState(() => formatIsoDateLocal(nowMs));
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const formRef = useRef<HTMLDivElement | null>(null);
  const weightInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => computeGrowthSnapshot(records), [records]);

  const openForm = () => {
    setDateInput(formatIsoDateLocal(Date.now()));
    setError(null);
    setIsFormOpen(true);
    window.setTimeout(() => {
      weightInputRef.current?.focus();
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setWeightInput('');
    setHeightInput('');
    setHeadInput('');
    setError(null);
  };

  const handleSave = () => {
    const rawW = weightInput.trim().replace(',', '.');
    const rawH = heightInput.trim().replace(',', '.');
    const rawHd = headInput.trim().replace(',', '.');

    if (rawW === '' && rawH === '' && rawHd === '') {
      setError('Заповніть хоча б одне поле: вагу, зріст або окружність голови');
      return;
    }

    let weightGrams: number | undefined;
    if (rawW !== '') {
      const parsedW = Number(rawW);
      if (!Number.isFinite(parsedW) || parsedW < 300 || parsedW > 30000) {
        setError('Вага має бути від 300 до 30 000 г');
        return;
      }
      weightGrams = Math.round(parsedW);
    }

    let heightCm: number | undefined;
    if (rawH !== '') {
      const parsedH = Number(rawH);
      if (!Number.isFinite(parsedH) || parsedH < 25 || parsedH > 150) {
        setError('Зріст має бути від 25 до 150 см');
        return;
      }
      heightCm = Math.round(parsedH * 10) / 10;
    }

    let headCm: number | undefined;
    if (rawHd !== '') {
      const parsedHd = Number(rawHd);
      if (!Number.isFinite(parsedHd) || parsedHd < 20 || parsedHd > 70) {
        setError('Окружність голови має бути від 20 до 70 см');
        return;
      }
      headCm = Math.round(parsedHd * 10) / 10;
    }

    // Build local timestamp from chosen YYYY-MM-DD date
    const todayIso = formatIsoDateLocal(Date.now());
    let startTime = Date.now();
    if (dateInput && dateInput !== todayIso) {
      const parts = dateInput.split('-').map(Number);
      if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
        const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0, 0);
        if (!Number.isNaN(d.getTime())) {
          startTime = d.getTime();
        }
      }
    }

    onAddRecord({
      startTime,
      ...(weightGrams !== undefined ? { weightGrams } : {}),
      ...(heightCm !== undefined ? { heightCm } : {}),
      ...(headCm !== undefined ? { headCm } : {}),
    });

    closeForm();
  };

  // Weight line chart geometry (last 10 weight measurements chronologically)
  const chartPoints = useMemo(() => {
    const items = stats.weightChronological.slice(-10);
    if (items.length < 2) return null;

    const width = 320;
    const height = 112;
    const padLeft = 24;
    const padRight = 24;
    const padTop = 22;
    const padBottom = 26;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const weights = items.map((i) => i.weightGrams);
    const minW = Math.min(...weights);
    const maxW = Math.max(...weights);
    const span = Math.max(100, maxW - minW);
    const yMin = minW - span * 0.15;
    const yMax = maxW + span * 0.15;

    const coords = items.map((item, idx) => {
      const x =
        items.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (items.length - 1)) * plotW;
      const ratio = (item.weightGrams - yMin) / (yMax - yMin);
      const y = padTop + plotH - ratio * plotH;
      const d = new Date(item.startTime);
      const shortDate = `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}`;
      return {
        id: item.id,
        x,
        y,
        weightGrams: item.weightGrams,
        shortDate,
      };
    });

    const linePath = coords
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
      padTop + plotH
    ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

    return { width, height, padTop, plotH, coords, linePath, areaPath };
  }, [stats.weightChronological]);

  const maxDateIso = formatIsoDateLocal(nowMs);

  return (
    <section
      aria-label="Антропометрія та ріст"
      className="rounded-3xl bg-gradient-to-b from-white to-slate-50/90 dark:from-slate-800/95 dark:to-[#131d2f] border border-slate-200/80 dark:border-slate-700/50 dark:border-t-white/10 shadow-sm dark:shadow-[0_10px_28px_-14px_rgba(2,6,23,0.75)] p-4 sm:p-5 space-y-4"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Ruler className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>Ріст та вага</span>
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Антропометрія
        </span>
      </div>

      {/* Latest Measurements Grid */}
      {stats.sortedDesc.length === 0 ? (
        <div className="rounded-2xl bg-slate-50 dark:bg-[#162032] border border-slate-200/70 dark:border-slate-700/50 p-4 text-center">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Замірів росту та ваги ще немає
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Додайте перший замір, щоб відстежувати динаміку набору ваги та росту.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-2.5">
            {/* Weight */}
            <div className="rounded-2xl bg-slate-50 dark:bg-[#162032] border border-slate-200/70 dark:border-slate-700/50 p-3.5">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Вага
              </p>
              <p className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums leading-snug">
                {stats.latestWeight
                  ? formatWeightGrams(stats.latestWeight.weightGrams)
                  : '—'}
              </p>
              {stats.weightDeltaGrams !== null ? (
                <p
                  className={`mt-1 text-[11px] font-semibold tabular-nums leading-tight ${
                    stats.weightDeltaGrams >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {formatSignedGrams(stats.weightDeltaGrams)}
                  {stats.weightDeltaDays !== null && stats.weightDeltaDays > 0
                    ? ` за ${stats.weightDeltaDays} дн.`
                    : ''}
                </p>
              ) : stats.latestWeight ? (
                <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                  {formatShortDateUk(stats.latestWeight.startTime)}
                </p>
              ) : null}
            </div>

            {/* Height */}
            <div className="rounded-2xl bg-slate-50 dark:bg-[#162032] border border-slate-200/70 dark:border-slate-700/50 p-3.5">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Зріст
              </p>
              <p className="mt-1 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums leading-snug">
                {stats.latestHeight
                  ? `${stats.latestHeight.heightCm.toFixed(1)} см`
                  : '—'}
              </p>
              {stats.heightDeltaCm !== null ? (
                <p
                  className={`mt-1 text-[11px] font-semibold tabular-nums leading-tight ${
                    stats.heightDeltaCm >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {formatSignedCm(stats.heightDeltaCm)}
                </p>
              ) : stats.latestHeight ? (
                <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                  {formatShortDateUk(stats.latestHeight.startTime)}
                </p>
              ) : null}
            </div>
          </div>

          {/* Head circumference (shown cleanly when recorded) */}
          {stats.latestHead && (
            <div className="rounded-2xl bg-slate-50 dark:bg-[#162032] border border-slate-200/70 dark:border-slate-700/50 px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Окружність голови
                </p>
                <p className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums leading-snug">
                  {stats.latestHead.headCm.toFixed(1)} см
                </p>
              </div>
              <div className="text-right tabular-nums">
                {stats.headDeltaCm !== null ? (
                  <span
                    className={`text-xs font-semibold ${
                      stats.headDeltaCm >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {formatSignedCm(stats.headDeltaCm)}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    {formatShortDateUk(stats.latestHead.startTime)}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add Measurement Toggle Button */}
      {!isFormOpen && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(15);
            openForm();
          }}
          className="w-full min-h-[50px] rounded-2xl px-4 bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 dark:from-emerald-400 dark:to-emerald-500 dark:hover:from-emerald-300 dark:hover:to-emerald-400 text-white dark:text-slate-950 text-sm font-bold flex items-center justify-center gap-2 transition-all duration-150 active:scale-95 shadow-sm shadow-emerald-500/20 cursor-pointer"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Додати замір</span>
        </button>
      )}

      {/* Inline Mobile-Friendly Form */}
      {isFormOpen && (
        <div
          ref={formRef}
          className="pt-3.5 border-t border-slate-200/80 dark:border-slate-700/60 space-y-3 animate-fadeIn"
        >
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="growth-weight-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Вага (г)
              </label>
              <input
                ref={weightInputRef}
                id="growth-weight-input"
                type="number"
                inputMode="numeric"
                min={300}
                max={30000}
                step={10}
                placeholder="Напр. 4350"
                value={weightInput}
                onChange={(e) => {
                  setWeightInput(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[48px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-300 dark:border-slate-600 px-3.5 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="growth-height-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Зріст (см)
              </label>
              <input
                id="growth-height-input"
                type="number"
                inputMode="decimal"
                min={25}
                max={150}
                step={0.1}
                placeholder="Напр. 55.5"
                value={heightInput}
                onChange={(e) => {
                  setHeightInput(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[48px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-300 dark:border-slate-600 px-3.5 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label
                htmlFor="growth-head-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Голова (см)
              </label>
              <input
                id="growth-head-input"
                type="number"
                inputMode="decimal"
                min={20}
                max={70}
                step={0.1}
                placeholder="Напр. 37.0"
                value={headInput}
                onChange={(e) => {
                  setHeadInput(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[48px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-300 dark:border-slate-600 px-3.5 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="growth-date-input"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1"
              >
                Дата заміру
              </label>
              <input
                id="growth-date-input"
                type="date"
                max={maxDateIso}
                value={dateInput}
                onChange={(e) => {
                  setDateInput(e.target.value);
                  setError(null);
                }}
                className="w-full min-h-[48px] rounded-2xl bg-slate-50 dark:bg-[#0f172a] border border-slate-300 dark:border-slate-600 px-3 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 tabular-nums"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(15);
                handleSave();
              }}
              className="min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 text-sm font-bold transition-all duration-150 active:scale-95 cursor-pointer"
            >
              Зберегти
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(10);
                closeForm();
              }}
              className="min-h-[48px] rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-all duration-150 active:scale-95 cursor-pointer"
            >
              Скасувати
            </button>
          </div>
        </div>
      )}

      {/* Weight Gain Line Mini-Chart */}
      {chartPoints && (
        <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/50">
          <div className="flex items-baseline justify-between gap-2 mb-2">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Динаміка ваги
            </p>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
              {stats.weightChronological.length} зам.
            </span>
          </div>

          <div className="rounded-2xl bg-slate-50/90 dark:bg-[#131d2e] border border-slate-200/70 dark:border-slate-700/40 px-2 py-2">
            <svg
              viewBox={`0 0 ${chartPoints.width} ${chartPoints.height}`}
              className="w-full h-28 overflow-visible"
              role="img"
              aria-label="Графік динаміки набору ваги"
            >
              <defs>
                <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
                </linearGradient>
              </defs>

              <path d={chartPoints.areaPath} fill="url(#weightAreaGrad)" />
              <path
                d={chartPoints.linePath}
                fill="none"
                stroke="#10b981"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {chartPoints.coords.map((pt, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === chartPoints.coords.length - 1;
                const showValueLabel =
                  chartPoints.coords.length <= 5 || isFirst || isLast;
                const showDateLabel =
                  chartPoints.coords.length <= 6 ||
                  isFirst ||
                  isLast ||
                  idx === Math.floor(chartPoints.coords.length / 2);

                return (
                  <g key={pt.id}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isLast ? 4 : 3}
                      className="fill-emerald-500 dark:fill-emerald-400 stroke-white dark:stroke-[#131d2e]"
                      strokeWidth="1.8"
                    />
                    {showValueLabel && (
                      <text
                        x={pt.x}
                        y={pt.y - 8}
                        textAnchor="middle"
                        className="fill-slate-700 dark:fill-slate-200 text-[9px] font-mono font-semibold"
                      >
                        {(pt.weightGrams / 1000).toFixed(2)}
                      </text>
                    )}
                    {showDateLabel && (
                      <text
                        x={pt.x}
                        y={chartPoints.height - 6}
                        textAnchor="middle"
                        className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono"
                      >
                        {pt.shortDate}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      )}

      {/* Measurements History List */}
      {stats.sortedDesc.length > 0 && (
        <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/50 space-y-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Історія замірів ({stats.sortedDesc.length})
          </p>

          <div className="rounded-2xl bg-slate-50/80 dark:bg-[#162032] border border-slate-200/70 dark:border-slate-700/50 divide-y divide-slate-200/70 dark:divide-slate-700/50 overflow-hidden">
            {stats.sortedDesc.map((item) => {
              const parts: string[] = [];
              if (typeof item.weightGrams === 'number') {
                parts.push(formatWeightGrams(item.weightGrams));
              }
              if (typeof item.heightCm === 'number') {
                parts.push(`${item.heightCm.toFixed(1)} см`);
              }
              if (typeof item.headCm === 'number') {
                parts.push(`голова ${item.headCm.toFixed(1)} см`);
              }

              const isConfirming = confirmDeleteId === item.id;

              return (
                <div
                  key={item.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatShortDateUk(item.startTime)}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5 break-words">
                      {parts.join(' · ')}
                    </p>
                  </div>

                  {isConfirming ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(15);
                          setConfirmDeleteId(null);
                          onDeleteRecord(item.id);
                        }}
                        className="min-h-[36px] px-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all duration-150 active:scale-95 cursor-pointer"
                      >
                        Видалити
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic(10);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[36px] px-2.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all duration-150 active:scale-95 cursor-pointer"
                      >
                        Ні
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(12);
                        setConfirmDeleteId(item.id);
                      }}
                      aria-label="Видалити замір"
                      title="Видалити замір"
                      className="min-h-[44px] min-w-[44px] -mr-1.5 flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition-all duration-150 active:scale-95 shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
