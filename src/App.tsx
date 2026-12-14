import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addBabyEvent,
  addGrowthRecord,
  addPlannedVisit,
  deleteBabyEvent,
  deletePlannedVisit,
  saveAppSettings,
  subscribeToEvents,
  updateBabyEvent,
  updatePlannedVisit,
} from './firebase';
import type {
  BabyEvent,
  BottleUnit,
  GrowthRecord,
  PlannedVisit,
  SyncStatus,
} from './types';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { calculateTodaySleepMs, formatBottleUnit, getStartOfDay } from './utils/time';
import { pluralizeUk } from './utils/analytics';
import {
  calculateBabyAge,
  getSavedBirthDate,
  isValidBirthDateIso,
  saveBirthDateLocal,
} from './utils/babyAge';
import { downloadVisitIcs, formatVisitHistorySummary } from './utils/calendar';
import { downloadJsonBackup, getLastBackupTimestamp } from './utils/export';
import {
  getSavedCompletedMozIds,
  sanitizeCompletedMozIds,
  saveCompletedMozIdsLocal,
} from './utils/mozSchedule';
import {
  applyThemeToDocument,
  getSavedTheme,
  type AppThemeId,
} from './utils/theme';
import { Header } from './components/Header';
import { StatsStrip } from './components/StatsStrip';
import { SleepCard } from './components/SleepCard';
import { FeedingCard } from './components/FeedingCard';
import { QuickCareCard, type InstantCareType } from './components/QuickCareCard';
import { UpcomingVisitsCard } from './components/UpcomingVisitsCard';
import { HistoryFeed } from './components/HistoryFeed';
import { StatsView } from './components/StatsView';
import { MedicalCardView } from './components/MedicalCardView';
import { BottomNav, type AppTab } from './components/BottomNav';
import { BottleModal } from './components/BottleModal';
import { SettingsModal } from './components/SettingsModal';
import { EditEventModal } from './components/EditEventModal';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { PediatricianReportModal } from './components/PediatricianReportModal';
import { LabTestModal, type LabTestPayload } from './components/LabTestModal';
import {
  PlannedVisitModal,
  type PlannedVisitPayload,
} from './components/PlannedVisitModal';
import {
  PhotoLightboxModal,
  type PhotoLightboxData,
} from './components/PhotoLightboxModal';

const WAKE_WINDOW_STORAGE_KEY = 'baby-tracker-wake-window';
const DEFAULT_WAKE_WINDOW_MINUTES = 60;

export default function App() {
  const [events, setEvents] = useState<BabyEvent[]>([]);
  const [growthRecords, setGrowthRecords] = useState<GrowthRecord[]>([]);
  const [plannedVisits, setPlannedVisits] = useState<PlannedVisit[]>([]);
  const [hasInitialSnapshot, setHasInitialSnapshot] = useState(false);
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const [inFlightWrites, setInFlightWrites] = useState(0);
  const [hasSyncError, setHasSyncError] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeTab, setActiveTab] = useState<AppTab>('tracker');
  const [statsSelectedDayStart, setStatsSelectedDayStart] = useState<number>(() =>
    getStartOfDay(Date.now())
  );

  // Persisted 5-theme preference (defaults to Night)
  const [theme, setTheme] = useState<AppThemeId>(() => getSavedTheme());

  const [wakeWindowMinutes, setWakeWindowMinutes] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(WAKE_WINDOW_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= 15 && saved <= 360) {
        return Math.round(saved);
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_WAKE_WINDOW_MINUTES;
  });

  const [birthDate, setBirthDate] = useState<string | null>(() =>
    getSavedBirthDate()
  );
  const [completedMozIds, setCompletedMozIds] = useState<string[]>(() =>
    getSavedCompletedMozIds()
  );

  const [isBottleOpen, setIsBottleOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isLabModalOpen, setIsLabModalOpen] = useState(false);
  const [editingLabEvent, setEditingLabEvent] = useState<BabyEvent | null>(null);
  const [completingLabVisit, setCompletingLabVisit] = useState<PlannedVisit | null>(null);
  const [isPlannedVisitModalOpen, setIsPlannedVisitModalOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState<PlannedVisit | null>(null);
  const [plannedVisitPrefill, setPlannedVisitPrefill] =
    useState<Partial<PlannedVisitPayload> | null>(null);
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoLightboxData | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() =>
    getLastBackupTimestamp()
  );
  const [editingEvent, setEditingEvent] = useState<BabyEvent | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<BabyEvent | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastToggleAtRef = useRef<number>(0);

  const isOnline = useOnlineStatus();

  const syncStatus: SyncStatus = useMemo(() => {
    if (!isOnline) return 'offline';
    if (hasSyncError) return 'error';
    if (hasPendingWrites || inFlightWrites > 0) return 'pending';
    if (!hasInitialSnapshot) return 'connecting';
    return 'synced';
  }, [isOnline, hasSyncError, hasPendingWrites, inFlightWrites, hasInitialSnapshot]);

  // Clear transient error indicator once browser reconnects
  useEffect(() => {
    if (isOnline) {
      setHasSyncError(false);
    }
  }, [isOnline]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  // Queue Firestore mutation without blocking UI on server ACK (instant offline/flaky UX)
  const enqueueWrite = useCallback(
    (writePromise: Promise<unknown>, context: string, errorToast?: string) => {
      setInFlightWrites((prev) => prev + 1);
      writePromise
        .then(() => {
          setHasSyncError(false);
        })
        .catch((err) => {
          console.error(`${context}:`, err);
          if (typeof navigator === 'undefined' || navigator.onLine) {
            setHasSyncError(true);
            if (errorToast) {
              showToast(errorToast);
            }
          }
        })
        .finally(() => {
          setInFlightWrites((prev) => Math.max(0, prev - 1));
        });
    },
    [showToast]
  );

  // Sync HTML theme attributes, dark class, localStorage & theme-color meta tag
  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  // 1-second live clock for sleep timer, feeding timer, and elapsed feeding card
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Real-time Firestore subscription on "family_7392_secret" with local persistent cache
  useEffect(() => {
    const unsubscribe = subscribeToEvents(
      (nextEvents, meta, remoteSettings, nextGrowth, nextPlannedVisits) => {
        setEvents(nextEvents);
        if (nextGrowth) {
          setGrowthRecords(nextGrowth);
        }
        if (nextPlannedVisits) {
          setPlannedVisits(nextPlannedVisits);
        }
        setHasPendingWrites(meta.hasPendingWrites);
        setHasInitialSnapshot(true);
        setHasSyncError(false);
        if (typeof remoteSettings?.wakeWindowMinutes === 'number') {
          setWakeWindowMinutes(remoteSettings.wakeWindowMinutes);
          try {
            localStorage.setItem(
              WAKE_WINDOW_STORAGE_KEY,
              String(remoteSettings.wakeWindowMinutes)
            );
          } catch {
            // Ignore storage errors
          }
        }
        if (remoteSettings?.birthDate !== undefined) {
          if (remoteSettings.birthDate === null) {
            setBirthDate(null);
            saveBirthDateLocal(null);
          } else if (isValidBirthDateIso(remoteSettings.birthDate)) {
            setBirthDate(remoteSettings.birthDate);
            saveBirthDateLocal(remoteSettings.birthDate);
          }
        }
        if (remoteSettings?.completedMozIds !== undefined) {
          const sanitized = sanitizeCompletedMozIds(remoteSettings.completedMozIds);
          setCompletedMozIds(sanitized);
          saveCompletedMozIdsLocal(sanitized);
        }
      },
      (err) => {
        console.error('Firestore sync error:', err);
        setHasSyncError(true);
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Derived real-time metrics
  const todayDayStart = getStartOfDay(nowMs);
  const babyAgeLabel = useMemo(
    () => calculateBabyAge(birthDate, todayDayStart)?.shortLabel ?? null,
    [birthDate, todayDayStart]
  );

  const hasUrgentVisit = useMemo(() => {
    const tomorrowEnd = todayDayStart + 2 * 86_400_000 - 1;
    return plannedVisits.some(
      (v) => !v.completed && v.scheduledAt <= tomorrowEnd
    );
  }, [plannedVisits, todayDayStart]);

  const activeSleeps = useMemo(
    () => events.filter((ev) => ev.type === 'sleep' && ev.endTime === null),
    [events]
  );

  const activeSleep = activeSleeps[0] ?? null;

  const activeFeeds = useMemo(
    () =>
      events.filter(
        (ev) =>
          (ev.type === 'feed_left' || ev.type === 'feed_right') &&
          ev.endTime === null
      ),
    [events]
  );

  const activeFeed = activeFeeds[0] ?? null;

  const lastCompletedSleep = useMemo(() => {
    const completed = events.filter(
      (ev) => ev.type === 'sleep' && typeof ev.endTime === 'number'
    );
    if (completed.length === 0) return null;
    return completed.reduce((latest, cur) =>
      (cur.endTime ?? 0) > (latest.endTime ?? 0) ? cur : latest
    );
  }, [events]);

  const todaySleepMs = useMemo(
    () => calculateTodaySleepMs(events, nowMs),
    [events, nowMs]
  );

  const todaySleepCount = useMemo(() => {
    const todayStart = getStartOfDay(nowMs);
    return events.filter((ev) => {
      if (ev.type !== 'sleep') return false;
      const end = ev.endTime ?? nowMs;
      return end > todayStart && ev.startTime <= nowMs;
    }).length;
  }, [events, nowMs]);

  const lastFeed = useMemo(
    () =>
      events.find(
        (ev) =>
          ev.type === 'feed_left' ||
          ev.type === 'feed_right' ||
          ev.type === 'feed_bottle'
      ) ?? null,
    [events]
  );

  const lastBreastFeed = useMemo(
    () =>
      events.find(
        (ev) => ev.type === 'feed_left' || ev.type === 'feed_right'
      ) ?? null,
    [events]
  );

  // Brief anti-double-tap guard (never blocks on network)
  const canAcceptQuickTap = () => {
    const now = Date.now();
    if (now - lastToggleAtRef.current < 320) {
      return false;
    }
    lastToggleAtRef.current = now;
    return true;
  };

  // Non-blocking handlers: local Firestore cache updates onSnapshot immediately
  const handleToggleSleep = () => {
    if (!canAcceptQuickTap()) return;
    const now = Date.now();
    if (activeSleeps.length > 0) {
      enqueueWrite(
        Promise.all(
          activeSleeps.map((s) =>
            updateBabyEvent(s.id, { endTime: Math.max(now, s.startTime + 1000) })
          )
        ),
        'Sleep stop write error',
        'Помилка збереження'
      );
      showToast('Пробудження зафіксовано');
    } else {
      enqueueWrite(
        addBabyEvent({
          type: 'sleep',
          startTime: now,
          endTime: null,
        }),
        'Sleep start write error',
        'Помилка збереження'
      );
      showToast('Сон розпочато');
    }
    setNowMs(now);
  };

  const handleStartBreastTimer = (side: 'feed_left' | 'feed_right') => {
    if (!canAcceptQuickTap()) return;
    const now = Date.now();
    enqueueWrite(
      addBabyEvent({
        type: side,
        startTime: now,
        endTime: null,
      }),
      'Feeding timer start error',
      'Помилка збереження'
    );
    setNowMs(now);
    showToast(
      side === 'feed_left' ? 'Таймер: Ліва грудь' : 'Таймер: Права грудь'
    );
  };

  const handleLogBreastInstant = (side: 'feed_left' | 'feed_right') => {
    if (!canAcceptQuickTap()) return;
    const now = Date.now();
    enqueueWrite(
      addBabyEvent({
        type: side,
        startTime: now,
      }),
      'Feeding write error',
      'Помилка збереження'
    );
    setNowMs(now);
    showToast(
      side === 'feed_left' ? 'Записано: Ліва грудь' : 'Записано: Права грудь'
    );
  };

  const handleFinishFeeding = () => {
    if (!canAcceptQuickTap() || activeFeeds.length === 0) return;
    const now = Date.now();
    enqueueWrite(
      Promise.all(
        activeFeeds.map((f) => {
          const endTime = Math.max(now, f.startTime + 1000);
          const durationSeconds = Math.max(1, Math.round((endTime - f.startTime) / 1000));
          return updateBabyEvent(f.id, { endTime, durationSeconds });
        })
      ),
      'Finish feeding error',
      'Помилка збереження'
    );
    setNowMs(now);
    showToast('Годування завершено');
  };

  const handleSwitchBreastSide = (nextSide: 'feed_left' | 'feed_right') => {
    if (!canAcceptQuickTap()) return;
    const now = Date.now();
    const finishPromises = activeFeeds.map((f) => {
      const endTime = Math.max(now, f.startTime + 1000);
      const durationSeconds = Math.max(1, Math.round((endTime - f.startTime) / 1000));
      return updateBabyEvent(f.id, { endTime, durationSeconds });
    });
    const startNextPromise = addBabyEvent({
      type: nextSide,
      startTime: now,
      endTime: null,
    });
    enqueueWrite(
      Promise.all([...finishPromises, startNextPromise]),
      'Switch breast side error',
      'Помилка збереження'
    );
    setNowMs(now);
    showToast(
      nextSide === 'feed_left'
        ? 'Перекладено: Ліва грудь'
        : 'Перекладено: Права грудь'
    );
  };

  const handleSaveBottle = (amountMl: number, unit: BottleUnit) => {
    const now = Date.now();
    setIsBottleOpen(false);
    enqueueWrite(
      addBabyEvent({
        type: 'feed_bottle',
        startTime: now,
        amountMl,
        unit,
      }),
      'Bottle write error',
      'Помилка збереження'
    );
    setNowMs(now);
    showToast(`Пляшечка: ${amountMl} ${formatBottleUnit(unit)}`);
  };

  const handleLogCare = (type: InstantCareType) => {
    if (!canAcceptQuickTap()) return;
    const now = Date.now();
    enqueueWrite(
      addBabyEvent({
        type,
        startTime: now,
      }),
      'Care write error',
      'Помилка збереження'
    );
    setNowMs(now);
    const toastMap: Record<InstantCareType, string> = {
      diaper_wet: 'Записано: Мокрий підгузок',
      diaper_dirty: 'Записано: Брудний підгузок',
      spit_up: 'Записано: Зригування',
      bath: 'Записано: Купання',
    };
    showToast(toastMap[type]);
  };

  const handleSaveVitamins = async (details?: string): Promise<boolean> => {
    const now = Date.now();
    const trimmed = details?.trim();
    enqueueWrite(
      addBabyEvent({
        type: 'vitamin_d',
        startTime: now,
        ...(trimmed ? { noteText: trimmed } : {}),
      }),
      'Vitamins write error',
      'Помилка збереження'
    );
    setNowMs(now);
    showToast(trimmed ? `Вітаміни: ${trimmed}` : 'Записано: Вітаміни');
    return true;
  };

  const handleSaveMedicine = async (details?: string): Promise<boolean> => {
    const now = Date.now();
    const trimmed = details?.trim();
    enqueueWrite(
      addBabyEvent({
        type: 'medicine',
        startTime: now,
        ...(trimmed ? { noteText: trimmed } : {}),
      }),
      'Medicine write error',
      'Помилка збереження'
    );
    setNowMs(now);
    showToast(trimmed ? `Ліки: ${trimmed}` : 'Записано: Ліки');
    return true;
  };

  const handleSaveTemperature = async (temperatureC?: number): Promise<boolean> => {
    const now = Date.now();
    enqueueWrite(
      addBabyEvent({
        type: 'temperature',
        startTime: now,
        ...(typeof temperatureC === 'number' ? { temperatureC } : {}),
      }),
      'Temperature write error',
      'Помилка збереження'
    );
    setNowMs(now);
    showToast(
      typeof temperatureC === 'number'
        ? `Записано: Температура ${temperatureC.toFixed(1)} °C`
        : 'Записано: Температура'
    );
    return true;
  };

  const handleSaveNote = async (noteText: string): Promise<boolean> => {
    const now = Date.now();
    enqueueWrite(
      addBabyEvent({
        type: 'note',
        startTime: now,
        noteText,
      }),
      'Note write error',
      'Помилка збереження'
    );
    setNowMs(now);
    showToast('Нотатку збережено');
    return true;
  };

  const handleSaveSettings = (minutes: number, nextBirthDate: string | null) => {
    const normalizedBirthDate =
      nextBirthDate && isValidBirthDateIso(nextBirthDate) ? nextBirthDate : null;
    setWakeWindowMinutes(minutes);
    setBirthDate(normalizedBirthDate);
    try {
      localStorage.setItem(WAKE_WINDOW_STORAGE_KEY, String(minutes));
    } catch {
      // Ignore storage errors
    }
    saveBirthDateLocal(normalizedBirthDate);
    setIsSettingsOpen(false);
    showToast('Налаштування збережено');
    enqueueWrite(
      saveAppSettings({
        wakeWindowMinutes: minutes,
        birthDate: normalizedBirthDate,
      }),
      'Settings sync error'
    );
  };

  const handleSaveEdit = (
    id: string,
    updates: Partial<
      Pick<
        BabyEvent,
        'startTime' | 'endTime' | 'amountMl' | 'unit' | 'temperatureC' | 'noteText'
      >
    >
  ) => {
    const target = editingEvent;
    setEditingEvent(null);
    const enrichedUpdates: Partial<
      Pick<
        BabyEvent,
        | 'startTime'
        | 'endTime'
        | 'durationSeconds'
        | 'amountMl'
        | 'unit'
        | 'temperatureC'
        | 'noteText'
      >
    > = { ...updates };

    if (
      target &&
      (target.type === 'feed_left' || target.type === 'feed_right') &&
      typeof updates.startTime === 'number' &&
      typeof updates.endTime === 'number'
    ) {
      enrichedUpdates.durationSeconds = Math.max(
        1,
        Math.round((updates.endTime - updates.startTime) / 1000)
      );
    }

    enqueueWrite(
      updateBabyEvent(id, enrichedUpdates),
      'Update error',
      'Помилка оновлення'
    );
    showToast('Запис оновлено');
  };

  const handleConfirmDelete = (id: string) => {
    setDeletingEvent(null);
    enqueueWrite(deleteBabyEvent(id), 'Delete error', 'Помилка видалення');
    showToast('Запис видалено');
  };

  const handleAddGrowth = useCallback(
    (record: {
      startTime: number;
      weightGrams?: number;
      heightCm?: number;
      headCm?: number;
    }) => {
      enqueueWrite(
        addGrowthRecord(record),
        'Growth write error',
        'Помилка збереження заміру'
      );
      showToast('Замір збережено');
    },
    [enqueueWrite, showToast]
  );

  const handleDeleteGrowth = useCallback(
    (id: string) => {
      enqueueWrite(
        deleteBabyEvent(id),
        'Growth delete error',
        'Помилка видалення заміру'
      );
      showToast('Замір видалено');
    },
    [enqueueWrite, showToast]
  );

  const handleCloseSettings = useCallback(() => setIsSettingsOpen(false), []);
  const handleCloseBottle = useCallback(() => setIsBottleOpen(false), []);
  const handleCloseEdit = useCallback(() => setEditingEvent(null), []);
  const handleCloseDelete = useCallback(() => setDeletingEvent(null), []);
  const handleCloseReport = useCallback(() => setIsReportOpen(false), []);
  const handleCloseLabModal = useCallback(() => {
    setIsLabModalOpen(false);
    setEditingLabEvent(null);
    setCompletingLabVisit(null);
  }, []);
  const handleClosePlannedVisitModal = useCallback(() => {
    setIsPlannedVisitModalOpen(false);
    setEditingVisit(null);
    setPlannedVisitPrefill(null);
  }, []);
  const handleCloseLightbox = useCallback(() => setLightboxPhoto(null), []);

  const handleOpenNewLabTest = useCallback(() => {
    setEditingLabEvent(null);
    setCompletingLabVisit(null);
    setIsLabModalOpen(true);
  }, []);

  const handleOpenNewPlannedVisit = useCallback(
    (prefill?: Partial<PlannedVisitPayload>) => {
      setEditingVisit(null);
      setPlannedVisitPrefill(prefill ?? null);
      setIsPlannedVisitModalOpen(true);
    },
    []
  );

  const handleEditPlannedVisit = useCallback((visit: PlannedVisit) => {
    setPlannedVisitPrefill(null);
    setEditingVisit(visit);
    setIsPlannedVisitModalOpen(true);
  }, []);

  const handleToggleMozItem = useCallback(
    (milestoneId: string) => {
      setCompletedMozIds((prev) => {
        const exists = prev.includes(milestoneId);
        const next = exists
          ? prev.filter((id) => id !== milestoneId)
          : [...prev, milestoneId];
        saveCompletedMozIdsLocal(next);
        enqueueWrite(
          saveAppSettings({ completedMozIds: next }),
          'МОЗ schedule sync error'
        );
        return next;
      });
    },
    [enqueueWrite]
  );

  const handleSavePlannedVisit = useCallback(
    (payload: PlannedVisitPayload, editingId?: string) => {
      setIsPlannedVisitModalOpen(false);
      setEditingVisit(null);
      setPlannedVisitPrefill(null);

      if (editingId) {
        enqueueWrite(
          updatePlannedVisit(editingId, {
            category: payload.category,
            title: payload.title,
            scheduledAt: payload.scheduledAt,
          }),
          'Planned visit update error',
          'Помилка оновлення плану'
        );
        showToast('План візиту оновлено');
      } else {
        enqueueWrite(
          addPlannedVisit(payload),
          'Planned visit write error',
          'Помилка збереження плану'
        );
        showToast('Візит заплановано');
      }
      setNowMs(Date.now());
    },
    [enqueueWrite, showToast]
  );

  const handleDeletePlannedVisit = useCallback(
    (visit: PlannedVisit) => {
      enqueueWrite(
        deletePlannedVisit(visit.id),
        'Planned visit delete error',
        'Помилка видалення плану'
      );
      showToast('Запланований візит видалено');
    },
    [enqueueWrite, showToast]
  );

  const handleExportVisitIcs = useCallback(
    (visit: PlannedVisit) => {
      downloadVisitIcs(visit);
      showToast('Додано у файл календаря (.ics)');
    },
    [showToast]
  );

  const completeVisitDirectlyToHistory = useCallback(
    (visit: PlannedVisit) => {
      const now = Date.now();
      const summary = formatVisitHistorySummary(visit);
      enqueueWrite(
        Promise.all([
          updatePlannedVisit(visit.id, {
            completed: true,
            completedAt: now,
          }),
          addBabyEvent({
            type: 'visit',
            startTime: now,
            noteText: summary,
          }),
        ]),
        'Complete planned visit error',
        'Помилка завершення візиту'
      );
      setNowMs(now);
      showToast('Візит виконано та додано в історію');
    },
    [enqueueWrite, showToast]
  );

  const handleCompletePlannedVisit = useCallback(
    (visit: PlannedVisit) => {
      if (visit.category === 'labs') {
        setEditingLabEvent(null);
        setCompletingLabVisit(visit);
        setIsLabModalOpen(true);
        return;
      }
      completeVisitDirectlyToHistory(visit);
    },
    [completeVisitDirectlyToHistory]
  );

  const handleCompleteLabVisitWithoutResult = useCallback(
    (visit: PlannedVisit) => {
      setIsLabModalOpen(false);
      setCompletingLabVisit(null);
      completeVisitDirectlyToHistory(visit);
    },
    [completeVisitDirectlyToHistory]
  );

  const handleEditEvent = useCallback((ev: BabyEvent) => {
    if (ev.type === 'lab_test') {
      setCompletingLabVisit(null);
      setEditingLabEvent(ev);
      setIsLabModalOpen(true);
    } else {
      setEditingEvent(ev);
    }
  }, []);

  const handleViewLabPhoto = useCallback((ev: BabyEvent) => {
    if (!ev.labPhotoDataUrl) return;
    setLightboxPhoto({
      photoDataUrl: ev.labPhotoDataUrl,
      title: ev.labTitle || 'Аналіз',
      dateMs: ev.startTime,
      status: ev.labStatus,
      summary: ev.noteText,
    });
  }, []);

  const handleSaveLabTest = useCallback(
    (payload: LabTestPayload, editingId?: string) => {
      const visitToComplete = !editingId ? completingLabVisit : null;
      setIsLabModalOpen(false);
      setEditingLabEvent(null);
      setCompletingLabVisit(null);

      if (editingId) {
        enqueueWrite(
          updateBabyEvent(editingId, {
            startTime: payload.startTime,
            labTitle: payload.labTitle,
            labStatus: payload.labStatus,
            noteText: payload.noteText ?? '',
            labPhotoDataUrl: payload.labPhotoDataUrl ?? null,
          }),
          'Lab test update error',
          'Помилка оновлення аналізу'
        );
        showToast('Аналіз оновлено');
      } else {
        const writeTask = visitToComplete
          ? Promise.all([
              addBabyEvent({
                type: 'lab_test',
                startTime: payload.startTime,
                labTitle: payload.labTitle,
                labStatus: payload.labStatus,
                ...(payload.noteText ? { noteText: payload.noteText } : {}),
                ...(payload.labPhotoDataUrl
                  ? { labPhotoDataUrl: payload.labPhotoDataUrl }
                  : {}),
              }),
              updatePlannedVisit(visitToComplete.id, {
                completed: true,
                completedAt: Date.now(),
              }),
            ])
          : addBabyEvent({
              type: 'lab_test',
              startTime: payload.startTime,
              labTitle: payload.labTitle,
              labStatus: payload.labStatus,
              ...(payload.noteText ? { noteText: payload.noteText } : {}),
              ...(payload.labPhotoDataUrl
                ? { labPhotoDataUrl: payload.labPhotoDataUrl }
                : {}),
            });

        enqueueWrite(
          writeTask,
          'Lab test write error',
          'Помилка збереження аналізу'
        );
        showToast(
          visitToComplete
            ? 'Візит виконано, результат збережено'
            : `Збережено: ${payload.labTitle}`
        );
      }
      setNowMs(Date.now());
    },
    [completingLabVisit, enqueueWrite, showToast]
  );

  const handleOpenPediatricianReport = useCallback(() => {
    setIsSettingsOpen(false);
    setIsReportOpen(true);
  }, []);

  const handleDownloadJsonBackup = useCallback(() => {
    const { exportedAt } = downloadJsonBackup(
      events,
      wakeWindowMinutes,
      growthRecords,
      birthDate,
      plannedVisits
    );
    setLastBackupAt(exportedAt);
    const totalCount =
      events.length + growthRecords.length + plannedVisits.length;
    const word = pluralizeUk(totalCount, 'запис', 'записи', 'записів');
    showToast(`Бекап збережено (${totalCount} ${word})`);
  }, [events, wakeWindowMinutes, growthRecords, birthDate, plannedVisits, showToast]);

  // Offline-first writes never block UI controls waiting for network ACK
  const isSaving = false;

  return (
    <>
      <div className="no-print min-h-screen theme-page pb-28 transition-colors duration-200">
      <Header
        syncStatus={syncStatus}
        babyAgeLabel={babyAgeLabel}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main className="mx-auto max-w-[480px] px-4 pt-4 pb-4 space-y-4">
        {activeTab === 'tracker' ? (
          <>
            <UpcomingVisitsCard
              visits={plannedVisits}
              nowMs={nowMs}
              onOpenMedicalTab={() => {
                setActiveTab('medical');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />

            <StatsStrip
              todaySleepMs={todaySleepMs}
              todaySleepCount={todaySleepCount}
              isSleeping={activeSleep !== null}
              lastFeed={lastFeed}
              nowMs={nowMs}
            />

            <SleepCard
              activeSleep={activeSleep}
              lastCompletedSleep={lastCompletedSleep}
              wakeWindowMinutes={wakeWindowMinutes}
              nowMs={nowMs}
              isSaving={isSaving}
              onToggleSleep={handleToggleSleep}
            />

            <FeedingCard
              activeFeed={activeFeed}
              lastBreastFeed={lastBreastFeed}
              nowMs={nowMs}
              isSaving={isSaving}
              onStartBreastTimer={handleStartBreastTimer}
              onSwitchBreastSide={handleSwitchBreastSide}
              onLogBreastInstant={handleLogBreastInstant}
              onFinishFeeding={handleFinishFeeding}
              onOpenBottle={() => setIsBottleOpen(true)}
            />

            <QuickCareCard
              isSaving={isSaving}
              onLogCare={handleLogCare}
              onSaveVitamins={handleSaveVitamins}
              onSaveMedicine={handleSaveMedicine}
              onSaveTemperature={handleSaveTemperature}
              onSaveNote={handleSaveNote}
            />

            <HistoryFeed
              events={events}
              nowMs={nowMs}
              syncStatus={syncStatus}
              onEdit={handleEditEvent}
              onDelete={(ev) => setDeletingEvent(ev)}
              onViewPhoto={handleViewLabPhoto}
            />
          </>
        ) : activeTab === 'stats' ? (
          <StatsView
            events={events}
            growthRecords={growthRecords}
            nowMs={nowMs}
            selectedDayStart={statsSelectedDayStart}
            onSelectDayStart={setStatsSelectedDayStart}
            onEdit={handleEditEvent}
            onDelete={(ev) => setDeletingEvent(ev)}
            onViewPhoto={handleViewLabPhoto}
            onAddGrowth={handleAddGrowth}
            onDeleteGrowth={handleDeleteGrowth}
            onNotify={showToast}
          />
        ) : (
          <MedicalCardView
            events={events}
            plannedVisits={plannedVisits}
            birthDate={birthDate}
            completedMozIds={completedMozIds}
            nowMs={nowMs}
            onAddLabTest={handleOpenNewLabTest}
            onAddPlannedVisit={handleOpenNewPlannedVisit}
            onEditPlannedVisit={handleEditPlannedVisit}
            onDeletePlannedVisit={handleDeletePlannedVisit}
            onExportVisitIcs={handleExportVisitIcs}
            onCompletePlannedVisit={handleCompletePlannedVisit}
            onToggleMozItem={handleToggleMozItem}
            onEditLabEvent={handleEditEvent}
            onDeleteLabEvent={(ev) => setDeletingEvent(ev)}
            onViewLabPhoto={handleViewLabPhoto}
            onOpenSettings={() => setIsSettingsOpen(true)}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        hasUrgentVisit={hasUrgentVisit}
        onChangeTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Modals */}
      <SettingsModal
        isOpen={isSettingsOpen}
        theme={theme}
        onSelectTheme={setTheme}
        wakeWindowMinutes={wakeWindowMinutes}
        birthDate={birthDate}
        totalEventsCount={events.length + growthRecords.length}
        lastBackupAt={lastBackupAt}
        isSaving={isSaving}
        onClose={handleCloseSettings}
        onSave={handleSaveSettings}
        onOpenPediatricianReport={handleOpenPediatricianReport}
        onDownloadJsonBackup={handleDownloadJsonBackup}
      />

      <BottleModal
        isOpen={isBottleOpen}
        isSaving={isSaving}
        onClose={handleCloseBottle}
        onSave={handleSaveBottle}
      />

      <EditEventModal
        event={editingEvent}
        isSaving={isSaving}
        onClose={handleCloseEdit}
        onSave={handleSaveEdit}
      />

      <DeleteConfirmModal
        event={deletingEvent}
        isDeleting={isSaving}
        onClose={handleCloseDelete}
        onConfirm={handleConfirmDelete}
      />

      <LabTestModal
        isOpen={isLabModalOpen}
        editingEvent={editingLabEvent}
        completingVisit={completingLabVisit}
        isSaving={isSaving}
        onClose={handleCloseLabModal}
        onSave={handleSaveLabTest}
        onCompleteWithoutResult={handleCompleteLabVisitWithoutResult}
        onPreviewPhoto={setLightboxPhoto}
      />

      <PlannedVisitModal
        isOpen={isPlannedVisitModalOpen}
        editingVisit={editingVisit}
        prefill={plannedVisitPrefill}
        isSaving={isSaving}
        onClose={handleClosePlannedVisitModal}
        onSave={handleSavePlannedVisit}
      />

      <PhotoLightboxModal
        data={lightboxPhoto}
        onClose={handleCloseLightbox}
      />

      {/* Quiet bottom confirmation toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-slate-900/95 dark:bg-slate-100/95 text-white dark:text-slate-950 text-xs font-semibold shadow-xl whitespace-nowrap pointer-events-none animate-fadeIn"
        >
          {toastMessage}
        </div>
      )}
    </div>

    <PediatricianReportModal
      isOpen={isReportOpen}
      events={events}
      growthRecords={growthRecords}
      birthDate={birthDate}
      selectedDayStart={statsSelectedDayStart}
      onClose={handleCloseReport}
    />
    </>
  );
}
