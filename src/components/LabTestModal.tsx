import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Expand,
  Loader2,
  TestTube2,
  Trash2,
  X,
} from 'lucide-react';
import type { BabyEvent, LabTestStatus, PlannedVisit } from '../types';
import { parseBirthDateIso } from '../utils/babyAge';
import { formatIsoDateLocal } from '../utils/export';
import { triggerHaptic } from '../utils/haptics';
import { compressLabPhotoToDataUrl } from '../utils/imageCompress';
import type { PhotoLightboxData } from './PhotoLightboxModal';

export interface LabTestPayload {
  startTime: number;
  labTitle: string;
  labStatus: LabTestStatus;
  noteText?: string;
  labPhotoDataUrl?: string | null;
}

interface LabTestModalProps {
  isOpen: boolean;
  editingEvent?: BabyEvent | null;
  completingVisit?: PlannedVisit | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: LabTestPayload, editingId?: string) => void;
  onCompleteWithoutResult?: (visit: PlannedVisit) => void;
  onPreviewPhoto: (data: PhotoLightboxData) => void;
}

const LAB_TYPE_PRESETS = [
  'ЗАК (кров)',
  'ЗАС (сеча)',
  'Білірубін',
  'Копрограма',
  'УЗД',
  'Інше',
] as const;

export const LabTestModal: React.FC<LabTestModalProps> = ({
  isOpen,
  editingEvent,
  completingVisit,
  isSaving,
  onClose,
  onSave,
  onCompleteWithoutResult,
  onPreviewPhoto,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<string>('ЗАК (кров)');
  const [titleInput, setTitleInput] = useState<string>('ЗАК (кров)');
  const [dateInput, setDateInput] = useState<string>(() => formatIsoDateLocal(Date.now()));
  const [status, setStatus] = useState<LabTestStatus>('normal');
  const [summary, setSummary] = useState<string>('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [isCompressing, setIsCompressing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) return;

    if (editingEvent && editingEvent.type === 'lab_test') {
      const existingTitle = (editingEvent.labTitle ?? '').trim();
      const matchedPreset = LAB_TYPE_PRESETS.find(
        (preset) => preset !== 'Інше' && preset === existingTitle
      );
      setSelectedPreset(matchedPreset ?? 'Інше');
      setTitleInput(existingTitle || '');
      setDateInput(formatIsoDateLocal(editingEvent.startTime));
      setStatus(editingEvent.labStatus === 'abnormal' ? 'abnormal' : 'normal');
      setSummary(editingEvent.noteText ?? '');
      setPhotoDataUrl(editingEvent.labPhotoDataUrl ?? null);
    } else if (completingVisit) {
      const visitTitle = completingVisit.title.trim();
      const matchedPreset = LAB_TYPE_PRESETS.find(
        (preset) =>
          preset !== 'Інше' &&
          visitTitle.toLowerCase() === preset.toLowerCase()
      );
      setSelectedPreset(matchedPreset ?? (visitTitle ? 'Інше' : 'ЗАК (кров)'));
      setTitleInput(visitTitle || 'ЗАК (кров)');
      setDateInput(formatIsoDateLocal(Date.now()));
      setStatus('normal');
      setSummary('');
      setPhotoDataUrl(null);
    } else {
      setSelectedPreset('ЗАК (кров)');
      setTitleInput('ЗАК (кров)');
      setDateInput(formatIsoDateLocal(Date.now()));
      setStatus('normal');
      setSummary('');
      setPhotoDataUrl(null);
    }

    setIsCompressing(false);
    setError(null);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, editingEvent, completingVisit]);

  if (!isOpen) return null;

  const todayIso = formatIsoDateLocal(Date.now());
  const isEditing = Boolean(editingEvent && editingEvent.type === 'lab_test');

  const handleSelectPreset = (preset: string) => {
    triggerHaptic(10);
    setSelectedPreset(preset);
    setError(null);
    if (preset === 'Інше') {
      setTitleInput('');
      window.setTimeout(() => titleInputRef.current?.focus(), 40);
    } else {
      setTitleInput(preset);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setIsCompressing(true);
    try {
      const compressed = await compressLabPhotoToDataUrl(file);
      setPhotoDataUrl(compressed);
      triggerHaptic(12);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Не вдалося обробити фото бланку'
      );
    } finally {
      setIsCompressing(false);
    }
  };

  const resolveStartTimeMs = (isoDate: string): number | null => {
    const parsed = parseBirthDateIso(isoDate);
    if (!parsed) return null;

    if (isEditing && editingEvent) {
      const originalIso = formatIsoDateLocal(editingEvent.startTime);
      if (originalIso === isoDate) {
        return editingEvent.startTime;
      }
      const origDate = new Date(editingEvent.startTime);
      return new Date(
        parsed.getFullYear(),
        parsed.getMonth(),
        parsed.getDate(),
        origDate.getHours(),
        origDate.getMinutes(),
        0,
        0
      ).getTime();
    }

    if (isoDate === todayIso) {
      return Date.now();
    }

    return new Date(
      parsed.getFullYear(),
      parsed.getMonth(),
      parsed.getDate(),
      12,
      0,
      0,
      0
    ).getTime();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving || isCompressing) return;

    const cleanTitle = titleInput.trim();
    if (!cleanTitle) {
      setError('Вкажіть назву аналізу або обстеження');
      titleInputRef.current?.focus();
      return;
    }

    const startTime = resolveStartTimeMs(dateInput);
    if (startTime === null) {
      setError('Вкажіть коректну дату здачі');
      return;
    }

    setError(null);
    triggerHaptic(15);
    onSave(
      {
        startTime,
        labTitle: cleanTitle,
        labStatus: status,
        noteText: summary.trim(),
        labPhotoDataUrl: photoDataUrl,
      },
      isEditing && editingEvent ? editingEvent.id : undefined
    );
  };

  return createPortal(
    <div
      className="no-print fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-overlay-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lab-test-modal-title"
    >
      <div
        className="w-full max-w-[460px] max-h-[90dvh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl theme-modal-card border-t border-x sm:border shadow-2xl animate-slide-up pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 sticky top-0 z-20 theme-modal-header border-b">
          <div className="pt-2.5 pb-0.5 flex justify-center" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-slate-400/40 dark:bg-white/20" />
          </div>
          <div className="px-4 sm:px-5 pt-1.5 pb-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <TestTube2
                className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <h3
                id="lab-test-modal-title"
                className="text-lg font-semibold text-slate-900 dark:text-white truncate"
              >
                {isEditing ? 'Редагувати аналіз' : 'Додати аналіз / обстеження'}
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрити"
              className="min-h-[40px] min-w-[40px] p-2.5 flex items-center justify-center rounded-xl theme-surface-interactive border text-slate-700 dark:text-slate-200 active:scale-[0.96] transition-all duration-150 shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4"
        >
          {completingVisit && !isEditing && (
            <div className="rounded-2xl theme-surface border p-3 flex flex-col gap-2">
              <p className="text-xs font-medium text-slate-700 dark:text-slate-200 leading-snug">
                Завершення запланованого візиту — збережіть результат нижче або просто переведіть у історію.
              </p>
              {onCompleteWithoutResult && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(12);
                    onCompleteWithoutResult(completingVisit);
                  }}
                  className="self-start min-h-[34px] px-3 rounded-xl theme-surface-interactive border text-xs font-semibold text-emerald-700 dark:text-emerald-300 active:scale-95 transition cursor-pointer"
                >
                  Просто позначити виконаним
                </button>
              )}
            </div>
          )}

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Тип дослідження
            </p>
            <div className="grid grid-cols-3 gap-1.5 mb-2.5">
              {LAB_TYPE_PRESETS.map((preset) => {
                const isSelected = selectedPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`min-h-[40px] px-2 rounded-xl text-xs font-semibold border transition-all duration-150 active:scale-95 cursor-pointer text-center leading-tight ${
                      isSelected
                        ? 'theme-nav-active shadow-xs'
                        : 'theme-surface-interactive text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>

            <label
              htmlFor="lab-test-title"
              className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1"
            >
              Назва дослідження
            </label>
            <input
              ref={titleInputRef}
              id="lab-test-title"
              type="text"
              maxLength={120}
              placeholder="Наприклад: Нейросонографія або ЗАК (кров)"
              value={titleInput}
              onChange={(e) => {
                const val = e.target.value;
                setTitleInput(val);
                const matched = LAB_TYPE_PRESETS.find(
                  (p) => p !== 'Інше' && p === val.trim()
                );
                setSelectedPreset(matched ?? 'Інше');
                setError(null);
              }}
              className="w-full min-h-[48px] rounded-2xl theme-input border px-4 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
            />
          </div>

          <div>
            <label
              htmlFor="lab-test-date"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Дата здачі
            </label>
            <input
              id="lab-test-date"
              type="date"
              max={todayIso}
              value={dateInput}
              onChange={(e) => {
                setDateInput(e.target.value);
                setError(null);
              }}
              className="w-full min-h-[48px] rounded-2xl theme-input border px-3.5 text-base font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] tabular-nums"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Оцінка результату
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={status === 'normal'}
                onClick={() => {
                  triggerHaptic(10);
                  setStatus('normal');
                }}
                className={`min-h-[48px] px-3 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                  status === 'normal'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : 'theme-surface-interactive text-slate-700 dark:text-slate-200'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span>В межах норми</span>
              </button>

              <button
                type="button"
                aria-pressed={status === 'abnormal'}
                onClick={() => {
                  triggerHaptic(10);
                  setStatus('abnormal');
                }}
                className={`min-h-[48px] px-3 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all duration-150 active:scale-[0.97] cursor-pointer ${
                  status === 'abnormal'
                    ? 'bg-amber-400 border-amber-400 text-[#09090b] shadow-xs'
                    : 'theme-surface-interactive text-slate-700 dark:text-slate-200'
                }`}
              >
                <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={2} />
                <span>Є відхилення</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="lab-test-summary"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Ключові показники / Висновок
            </label>
            <textarea
              id="lab-test-summary"
              rows={3}
              maxLength={500}
              placeholder="Наприклад: «Білірубін заг. 142 мкмоль/л» або «Нейросонографія без патологій»"
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                setError(null);
              }}
              className="w-full rounded-2xl theme-input border px-4 py-3 text-base font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)] resize-none leading-snug"
            />
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Фото бланку (необов’язково)
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            {photoDataUrl ? (
              <div className="rounded-2xl theme-surface border p-2.5 space-y-2.5">
                <button
                  type="button"
                  onClick={() =>
                    onPreviewPhoto({
                      photoDataUrl,
                      title: titleInput.trim() || 'Бланк аналізу',
                      status,
                      summary: summary.trim() || undefined,
                    })
                  }
                  className="relative w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-black/5 dark:bg-black/30 group cursor-pointer block"
                >
                  <img
                    src={photoDataUrl}
                    alt="Прев’ю фото бланку"
                    className="w-full max-h-44 object-cover"
                  />
                  <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/70 text-white text-[11px] font-semibold">
                    <Expand className="w-3.5 h-3.5" />
                    <span>Відкрити</span>
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isCompressing}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[42px] px-3 rounded-xl theme-surface-interactive border text-xs font-semibold text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
                  >
                    <Camera className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>Замінити фото</span>
                  </button>
                  <button
                    type="button"
                    disabled={isCompressing}
                    onClick={() => {
                      triggerHaptic(10);
                      setPhotoDataUrl(null);
                    }}
                    className="min-h-[42px] px-3 rounded-xl theme-surface-interactive border text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center justify-center gap-1.5 active:scale-95 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                    <span>Видалити</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={isCompressing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[52px] px-4 rounded-2xl theme-surface-interactive border border-dashed text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60 cursor-pointer"
              >
                {isCompressing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Стиснення фото...</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" strokeWidth={1.75} />
                    <span>Додати фото бланку (камера / галерея)</span>
                  </>
                )}
              </button>
            )}
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}

          <div className="pt-1 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[50px] rounded-2xl theme-surface-interactive border text-slate-700 dark:text-slate-200 text-sm font-semibold active:scale-[0.96] transition-all duration-150 cursor-pointer"
            >
              Скасувати
            </button>
            <button
              type="submit"
              disabled={isSaving || isCompressing}
              className="min-h-[50px] rounded-2xl theme-btn-primary text-sm font-bold active:scale-[0.96] transition-all duration-150 disabled:opacity-60 cursor-pointer"
            >
              {isEditing ? 'Зберегти зміни' : 'Зберегти'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
