import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addBabyEvent,
  deleteBabyEvent,
  saveWakeWindowMinutes,
  subscribeToEvents,
  updateBabyEvent,
} from './firebase';
import type { BabyEvent, BottleUnit, SyncStatus } from './types';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { calculateTodaySleepMs, formatBottleUnit, getStartOfDay } from './utils/time';
import { Header } from './components/Header';
import { StatsStrip } from './components/StatsStrip';
import { SleepCard } from './components/SleepCard';
import { FeedingCard } from './components/FeedingCard';
import { QuickCareCard, type InstantCareType } from './components/QuickCareCard';
import { HistoryFeed } from './components/HistoryFeed';
import { StatsView } from './components/StatsView';
import { BottomNav, type AppTab } from './components/BottomNav';
import { BottleModal } from './components/BottleModal';
import { SettingsModal } from './components/SettingsModal';
import { EditEventModal } from './components/EditEventModal';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';

const WAKE_WINDOW_STORAGE_KEY = 'baby-tracker-wake-window';
const DEFAULT_WAKE_WINDOW_MINUTES = 60;

export default function App() {
  const [events, setEvents] = useState<BabyEvent[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('connecting');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeTab, setActiveTab] = useState<AppTab>('tracker');

  // Always opens in dark night theme by default; user can toggle light mode per session
  const [isDark, setIsDark] = useState<boolean>(true);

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

  const [isSaving, setIsSaving] = useState(false);
  const [isBottleOpen, setIsBottleOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<BabyEvent | null>(null);
  const [deletingEvent, setDeletingEvent] = useState<BabyEvent | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const isOnline = useOnlineStatus();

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

  // Sync HTML dark class & theme-color meta tag
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0b1120' : '#f4f6fa');
    }
  }, [isDark]);

  // 1-second live clock for sleep timer, feeding timer, and elapsed feeding card
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Real-time Firestore subscription on "family_7392_secret"
  useEffect(() => {
    const unsubscribe = subscribeToEvents(
      (nextEvents, remoteWakeWindow) => {
        setEvents(nextEvents);
        if (typeof remoteWakeWindow === 'number') {
          setWakeWindowMinutes(remoteWakeWindow);
          try {
            localStorage.setItem(WAKE_WINDOW_STORAGE_KEY, String(remoteWakeWindow));
          } catch {
            // Ignore storage errors
          }
        }
        setSyncStatus('synced');
      },
      (err) => {
        console.error('Firestore sync error:', err);
        setSyncStatus('error');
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

  // Handlers
  const handleToggleSleep = async () => {
    if (isSaving) return;
    setIsSaving(true);
    const now = Date.now();
    try {
      if (activeSleeps.length > 0) {
        await Promise.all(
          activeSleeps.map((s) =>
            updateBabyEvent(s.id, { endTime: Math.max(now, s.startTime + 1000) })
          )
        );
        showToast('Пробудження зафіксовано');
      } else {
        await addBabyEvent({
          type: 'sleep',
          startTime: now,
          endTime: null,
        });
        showToast('Сон розпочато');
      }
      setNowMs(Date.now());
    } catch (err) {
      console.error('Sleep write error:', err);
      setSyncStatus('error');
      showToast('Помилка збереження');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartBreastTimer = async (side: 'feed_left' | 'feed_right') => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await addBabyEvent({
        type: side,
        startTime: Date.now(),
        endTime: null,
      });
      setNowMs(Date.now());
      showToast(
        side === 'feed_left'
          ? 'Таймер: Ліва грудь'
          : 'Таймер: Права грудь'
      );
    } catch (err) {
      console.error('Feeding timer start error:', err);
      setSyncStatus('error');
      showToast('Помилка збереження');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogBreastInstant = async (side: 'feed_left' | 'feed_right') => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await addBabyEvent({
        type: side,
        startTime: Date.now(),
      });
      setNowMs(Date.now());
      showToast(
        side === 'feed_left'
          ? 'Записано: Ліва грудь'
          : 'Записано: Права грудь'
      );
    } catch (err) {
      console.error('Feeding write error:', err);
      setSyncStatus('error');
      showToast('Помилка збереження');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFinishFeeding = async () => {
    if (isSaving || activeFeeds.length === 0) return;
    setIsSaving(true);
    const now = Date.now();
    try {
      await Promise.all(
        activeFeeds.map((f) =>
          updateBabyEvent(f.id, { endTime: Math.max(now, f.startTime + 1000) })
        )
      );
      setNowMs(Date.now());
      showToast('Годування завершено');
    } catch (err) {
      console.error('Finish feeding error:', err);
      setSyncStatus('error');
      showToast('Помилка збереження');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveBottle = async (amountMl: number, unit: BottleUnit) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await addBabyEvent({
        type: 'feed_bottle',
        startTime: Date.now(),
        amountMl,
        unit,
      });
      setIsBottleOpen(false);
      setNowMs(Date.now());
      showToast(`Пляшечка: ${amountMl} ${formatBottleUnit(unit)}`);
    } catch (err) {
      console.error('Bottle write error:', err);
      setSyncStatus('error');
      showToast('Помилка збереження');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogCare = async (type: InstantCareType) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await addBabyEvent({
        type,
        startTime: Date.now(),
      });
      setNowMs(Date.now());
      const toastMap: Record<InstantCareType, string> = {
        diaper_wet: 'Записано: Мокрий підгузок',
        diaper_dirty: 'Записано: Брудний підгузок',
        spit_up: 'Записано: Зригування',
        bath: 'Записано: Купання',
      };
      showToast(toastMap[type]);
    } catch (err) {
      console.error('Care write error:', err);
      setSyncStatus('error');
      showToast('Помилка збереження');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveVitamins = async (details?: string): Promise<boolean> => {
    if (isSaving) return false;
    setIsSaving(true);
    try {
      const trimmed = details?.trim();
      await addBabyEvent({
        type: 'vitamin_d',
        startTime: Date.now(),
        ...(trimmed ? { noteText: trimmed } : {}),
      });
      setNowMs(Date.now());
      showToast(trimmed ? `Вітаміни: ${trimmed}` : 'Записано: Вітаміни');
      return true;
    } catch (err) {
      console.error('Vitamins write error:', err);
      setSyncStatus('error');
      showToast('Помилка збереження');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveMedicine = async (details?: string): Promise<boolean> => {
    if (isSaving) return false;
    setIsSaving(true);
    try {
      const trimmed = details?.trim();
      await addBabyEvent({
        type: 'medicine',
        startTime: Date.now(),
        ...(trimmed ? { noteText: trimmed } : {}),
      });
      setNowMs(Date.now());
      showToast(trimmed ? `Ліки: ${trimmed}` : 'Записано: Ліки');
      return true;
    } catch (err) {
      console.error('Medicine write error:', err);
      setSyncStatus('error');
      showToast('Помилка збереження');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveTemperature = async (temperatureC?: number): Promise<boolean> => {
    if (isSaving) return false;
    setIsSaving(true);
    try {
      await addBabyEvent({
        type: 'temperature',
        startTime: Date.now(),
        ...(typeof temperatureC === 'number' ? { temperatureC } : {}),
      });
      setNowMs(Date.now());
      showToast(
        typeof temperatureC === 'number'
          ? `Записано: Температура ${temperatureC.toFixed(1)} °C`
          : 'Записано: Температура'
      );
      return true;
    } catch (err) {
      console.error('Temperature write error:', err);
      setSyncStatus('error');
      showToast('Помилка збереження');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveNote = async (noteText: string): Promise<boolean> => {
    if (isSaving) return false;
    setIsSaving(true);
    try {
      await addBabyEvent({
        type: 'note',
        startTime: Date.now(),
        noteText,
      });
      setNowMs(Date.now());
      showToast('Нотатку збережено');
      return true;
    } catch (err) {
      console.error('Note write error:', err);
      setSyncStatus('error');
      showToast('Помилка збереження');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveWakeWindow = async (minutes: number) => {
    setWakeWindowMinutes(minutes);
    try {
      localStorage.setItem(WAKE_WINDOW_STORAGE_KEY, String(minutes));
    } catch {
      // Ignore storage errors
    }
    setIsSettingsOpen(false);
    showToast(`Норма вікна неспання: ${minutes} хв`);

    try {
      await saveWakeWindowMinutes(minutes);
    } catch (err) {
      console.error('Settings sync error:', err);
    }
  };

  const handleSaveEdit = async (
    id: string,
    updates: Partial<
      Pick<
        BabyEvent,
        'startTime' | 'endTime' | 'amountMl' | 'unit' | 'temperatureC' | 'noteText'
      >
    >
  ) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await updateBabyEvent(id, updates);
      setEditingEvent(null);
      showToast('Запис оновлено');
    } catch (err) {
      console.error('Update error:', err);
      setSyncStatus('error');
      showToast('Помилка оновлення');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await deleteBabyEvent(id);
      setDeletingEvent(null);
      showToast('Запис видалено');
    } catch (err) {
      console.error('Delete error:', err);
      setSyncStatus('error');
      showToast('Помилка видалення');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCloseSettings = useCallback(() => setIsSettingsOpen(false), []);
  const handleCloseBottle = useCallback(() => setIsBottleOpen(false), []);
  const handleCloseEdit = useCallback(() => setEditingEvent(null), []);
  const handleCloseDelete = useCallback(() => setDeletingEvent(null), []);

  return (
    <div className="min-h-dvh bg-[#f4f6fa] dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Header
        syncStatus={syncStatus}
        isOnline={isOnline}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <main className="mx-auto max-w-[480px] px-4 pt-4 pb-28 space-y-4">
        {activeTab === 'tracker' ? (
          <>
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
              onEdit={(ev) => setEditingEvent(ev)}
              onDelete={(ev) => setDeletingEvent(ev)}
            />
          </>
        ) : (
          <StatsView events={events} nowMs={nowMs} />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onChangeTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Modals */}
      <SettingsModal
        isOpen={isSettingsOpen}
        wakeWindowMinutes={wakeWindowMinutes}
        isSaving={isSaving}
        onClose={handleCloseSettings}
        onSave={handleSaveWakeWindow}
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

      {/* Quiet bottom confirmation toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900/95 dark:bg-slate-100/95 text-white dark:text-slate-950 text-xs font-semibold shadow-lg whitespace-nowrap pointer-events-none"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
