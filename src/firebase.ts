import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  persistentSingleTabManager,
  enableNetwork,
  disableNetwork,
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  setDoc,
  doc,
  setLogLevel,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';
import type {
  BabyEvent,
  EventType,
  GrowthRecord,
  LabTestStatus,
  PlannedVisit,
  PlannedVisitCategory,
} from './types';

const firebaseConfig = {
  apiKey: 'AIzaSyATNHzsOBnkY4FCx-3uwpiM8IoLWgLm4Js',
  authDomain: 'baby-tracker-eabf4.firebaseapp.com',
  projectId: 'baby-tracker-eabf4',
  storageBucket: 'baby-tracker-eabf4.firebasestorage.app',
  messagingSenderId: '184883878055',
  appId: '1:184883878055:web:f7d9910ab8deea788ee382',
};

export const COLLECTION_NAME = 'family_7392_secret';
const SETTINGS_DOC_ID = '_app_settings';
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

// Silence noisy SDK-level transient reconnect console.error logs;
// app-level sync status and real errors are surfaced via onSnapshot error callbacks & Header status.
setLogLevel('silent');

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function createFirestore(): Firestore {
  try {
    return initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    try {
      return initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentSingleTabManager({ forceOwnership: true }),
        }),
        experimentalAutoDetectLongPolling: true,
      });
    } catch {
      return getFirestore(app);
    }
  }
}

const db: Firestore = createFirestore();

// Keep Firestore network transport aligned with browser online/offline state
// so offline sessions immediately use local IndexedDB cache without 10s backend timeouts.
if (typeof window !== 'undefined' && typeof navigator !== 'undefined') {
  if (!navigator.onLine) {
    void disableNetwork(db).catch(() => {});
  }
  window.addEventListener('offline', () => {
    void disableNetwork(db).catch(() => {});
  });
  window.addEventListener('online', () => {
    void enableNetwork(db).catch(() => {});
  });
}

const VALID_TYPES = new Set<EventType>([
  'sleep',
  'feed_left',
  'feed_right',
  'feed_bottle',
  'diaper_wet',
  'diaper_dirty',
  'vitamin_d',
  'medicine',
  'spit_up',
  'bath',
  'temperature',
  'note',
  'lab_test',
  'visit',
]);

const VALID_VISIT_CATEGORIES = new Set<PlannedVisitCategory>([
  'pediatrician',
  'vaccine',
  'specialist',
  'labs',
  'other',
]);

function toMillis(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val;
  }
  if (
    val &&
    typeof val === 'object' &&
    'toMillis' in val &&
    typeof (val as Timestamp).toMillis === 'function'
  ) {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return null;
}

export interface SubscriptionMeta {
  hasPendingWrites: boolean;
  fromCache: boolean;
}

export interface RemoteAppSettings {
  wakeWindowMinutes?: number;
  birthDate?: string | null;
  completedMozIds?: string[];
}

export function subscribeToEvents(
  onData: (
    events: BabyEvent[],
    meta: SubscriptionMeta,
    remoteSettings?: RemoteAppSettings,
    growthRecords?: GrowthRecord[],
    plannedVisits?: PlannedVisit[]
  ) => void,
  onError: (err: Error) => void
): () => void {
  const colRef = collection(db, COLLECTION_NAME);
  const thirtyDaysAgoTimestamp = Date.now() - THIRTY_DAYS_MS;

  const eventsQuery = query(
    colRef,
    where('startTime', '>=', thirtyDaysAgoTimestamp),
    orderBy('startTime', 'desc')
  );

  // Separate real-time listener for all anthropometry/growth records (not limited to 30 days)
  const growthQuery = query(colRef, where('type', '==', 'growth'));

  // Separate real-time listener for all lab test records (not limited to 30 days so older tests stay accessible)
  const labTestsQuery = query(colRef, where('type', '==', 'lab_test'));

  // Separate real-time listener for all planned visits & reminders
  const plannedVisitsQuery = query(colRef, where('type', '==', 'planned_visit'));

  let latestRecentEvents: BabyEvent[] = [];
  let latestLabTests: BabyEvent[] = [];
  let latestGrowth: GrowthRecord[] = [];
  let latestPlannedVisits: PlannedVisit[] = [];
  let latestSettings: RemoteAppSettings | undefined;
  let hasEventsSnapshot = false;
  let eventsPendingWrites = false;
  let labTestsPendingWrites = false;
  let settingsPendingWrites = false;
  let growthPendingWrites = false;
  let plannedVisitsPendingWrites = false;
  let eventsFromCache = false;

  const parseLabTestDoc = (docId: string, data: Record<string, unknown>): BabyEvent | null => {
    const startTime =
      toMillis(data.startTime) ??
      toMillis(data.timestamp) ??
      toMillis(data.createdAt);
    if (startTime === null) return null;

    const labStatus: LabTestStatus =
      data.labStatus === 'abnormal' ? 'abnormal' : 'normal';
    const rawTitle = typeof data.labTitle === 'string' ? data.labTitle.trim() : '';
    const rawNote = typeof data.noteText === 'string' ? data.noteText.trim() : '';
    const rawPhoto =
      typeof data.labPhotoDataUrl === 'string' &&
      data.labPhotoDataUrl.startsWith('data:image/')
        ? data.labPhotoDataUrl
        : undefined;

    const event: BabyEvent = {
      id: docId,
      type: 'lab_test',
      startTime,
      labTitle: rawTitle || 'Аналіз',
      labStatus,
    };
    if (rawNote) {
      event.noteText = rawNote;
    }
    if (rawPhoto) {
      event.labPhotoDataUrl = rawPhoto;
    }
    return event;
  };

  const emitLatest = () => {
    const mergedMap = new Map<string, BabyEvent>();
    for (const ev of latestRecentEvents) {
      mergedMap.set(ev.id, ev);
    }
    for (const lab of latestLabTests) {
      mergedMap.set(lab.id, lab);
    }
    const mergedEvents = Array.from(mergedMap.values()).sort(
      (a, b) => b.startTime - a.startTime
    );

    onData(
      mergedEvents,
      {
        hasPendingWrites:
          eventsPendingWrites ||
          labTestsPendingWrites ||
          settingsPendingWrites ||
          growthPendingWrites ||
          plannedVisitsPendingWrites,
        fromCache: eventsFromCache,
      },
      latestSettings,
      latestGrowth,
      latestPlannedVisits
    );
  };

  const unsubEvents = onSnapshot(
    eventsQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      const parsed: BabyEvent[] = [];

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (
          docSnap.id === SETTINGS_DOC_ID ||
          data.type === 'settings' ||
          data.type === 'growth' ||
          data.type === 'planned_visit'
        ) {
          return;
        }

        const rawType = data.type as EventType;
        if (!VALID_TYPES.has(rawType)) return;

        if (rawType === 'lab_test') {
          const parsedLab = parseLabTestDoc(docSnap.id, data);
          if (parsedLab) {
            parsed.push(parsedLab);
          }
          return;
        }

        const startTime =
          toMillis(data.startTime) ??
          toMillis(data.timestamp) ??
          toMillis(data.createdAt);

        if (startTime === null) return;

        const event: BabyEvent = {
          id: docSnap.id,
          type: rawType,
          startTime,
        };

        if (rawType === 'sleep') {
          event.endTime =
            data.endTime === null || data.endTime === undefined
              ? null
              : toMillis(data.endTime);
        }

        if (rawType === 'feed_left' || rawType === 'feed_right') {
          if (data.endTime === null) {
            event.endTime = null;
          } else if (data.endTime !== undefined) {
            const endMs = toMillis(data.endTime);
            if (endMs !== null) {
              event.endTime = endMs;
            }
          }
          const rawDur = Number(data.durationSeconds);
          if (Number.isFinite(rawDur) && rawDur > 0) {
            event.durationSeconds = Math.round(rawDur);
          }
        }

        if (rawType === 'feed_bottle') {
          const ml = Number(data.amountMl ?? data.amount ?? data.ml);
          if (Number.isFinite(ml) && ml > 0) {
            event.amountMl = Math.round(ml);
          }
          if (data.unit === 'g' || data.unit === 'ml') {
            event.unit = data.unit;
          }
        }

        if (rawType === 'temperature') {
          const rawTemp = data.temperatureC ?? data.temperature ?? data.temp;
          if (rawTemp !== null && rawTemp !== undefined && rawTemp !== '') {
            const temp = Number(rawTemp);
            if (Number.isFinite(temp) && temp >= 30 && temp <= 45) {
              event.temperatureC = Math.round(temp * 10) / 10;
            }
          }
        }

        if (
          rawType === 'note' ||
          rawType === 'medicine' ||
          rawType === 'vitamin_d' ||
          rawType === 'visit'
        ) {
          const text =
            typeof data.noteText === 'string'
              ? data.noteText
              : typeof data.medicineName === 'string'
                ? data.medicineName
                : typeof data.text === 'string'
                  ? data.text
                  : '';
          const trimmed = text.trim();
          if (trimmed || rawType === 'note' || rawType === 'visit') {
            event.noteText = trimmed;
          }
        }

        parsed.push(event);
      });

      parsed.sort((a, b) => b.startTime - a.startTime);
      latestRecentEvents = parsed;
      hasEventsSnapshot = true;
      eventsPendingWrites = snapshot.metadata.hasPendingWrites;
      eventsFromCache = snapshot.metadata.fromCache;
      emitLatest();
    },
    (error) => {
      onError(error);
    }
  );

  // Real-time subscription for all lab test records (including older than 30 days)
  const unsubLabTests = onSnapshot(
    labTestsQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      const parsed: BabyEvent[] = [];
      snapshot.forEach((docSnap) => {
        const parsedLab = parseLabTestDoc(docSnap.id, docSnap.data());
        if (parsedLab) {
          parsed.push(parsedLab);
        }
      });
      latestLabTests = parsed;
      labTestsPendingWrites = snapshot.metadata.hasPendingWrites;
      if (hasEventsSnapshot) {
        emitLatest();
      }
    },
    () => {
      // Ignore secondary query errors; main events listener handles connection state
    }
  );

  // Real-time subscription for all growth measurements in the same collection
  const unsubGrowth = onSnapshot(
    growthQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      const parsed: GrowthRecord[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const startTime =
          toMillis(data.startTime) ??
          toMillis(data.timestamp) ??
          toMillis(data.createdAt);
        if (startTime === null) return;

        const record: GrowthRecord = {
          id: docSnap.id,
          type: 'growth',
          startTime,
        };

        const rawWeight = data.weightGrams;
        if (rawWeight !== null && rawWeight !== undefined && rawWeight !== '') {
          const w = Number(rawWeight);
          if (Number.isFinite(w) && w > 0) {
            record.weightGrams = Math.round(w);
          }
        }

        const rawHeight = data.heightCm;
        if (rawHeight !== null && rawHeight !== undefined && rawHeight !== '') {
          const h = Number(rawHeight);
          if (Number.isFinite(h) && h > 0) {
            record.heightCm = Math.round(h * 10) / 10;
          }
        }

        const rawHead = data.headCm;
        if (rawHead !== null && rawHead !== undefined && rawHead !== '') {
          const hd = Number(rawHead);
          if (Number.isFinite(hd) && hd > 0) {
            record.headCm = Math.round(hd * 10) / 10;
          }
        }

        if (
          record.weightGrams !== undefined ||
          record.heightCm !== undefined ||
          record.headCm !== undefined
        ) {
          parsed.push(record);
        }
      });

      parsed.sort((a, b) => b.startTime - a.startTime);
      latestGrowth = parsed;
      growthPendingWrites = snapshot.metadata.hasPendingWrites;
      if (hasEventsSnapshot) {
        emitLatest();
      }
    },
    () => {
      // Ignore growth query error if events listener handles connection state
    }
  );

  // Keep synced app settings (wake window & baby birth date) updated in real time
  const settingsRef = doc(db, COLLECTION_NAME, SETTINGS_DOC_ID);
  const unsubSettings = onSnapshot(
    settingsRef,
    { includeMetadataChanges: true },
    (docSnap) => {
      settingsPendingWrites = docSnap.metadata.hasPendingWrites;
      if (docSnap.exists()) {
        const data = docSnap.data();
        const next: RemoteAppSettings = {};
        const mins = Number(data.wakeWindowMinutes);
        if (Number.isFinite(mins) && mins >= 15 && mins <= 360) {
          next.wakeWindowMinutes = Math.round(mins);
        }
        if (typeof data.birthDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.birthDate.trim())) {
          next.birthDate = data.birthDate.trim();
        } else if (data.birthDate === null) {
          next.birthDate = null;
        }
        if (Array.isArray(data.completedMozIds)) {
          next.completedMozIds = data.completedMozIds.filter(
            (item): item is string => typeof item === 'string'
          );
        }
        latestSettings = next;
      }
      if (hasEventsSnapshot) {
        emitLatest();
      }
    },
    () => {
      // Ignore settings read errors; events subscription handles sync error UI
    }
  );

  // Real-time subscription for all planned visits & reminders
  const unsubPlannedVisits = onSnapshot(
    plannedVisitsQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      const parsed: PlannedVisit[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const scheduledAt =
          toMillis(data.scheduledAt) ??
          toMillis(data.startTime) ??
          toMillis(data.timestamp);
        if (scheduledAt === null) return;

        const rawCategory = data.category as PlannedVisitCategory;
        const category: PlannedVisitCategory = VALID_VISIT_CATEGORIES.has(rawCategory)
          ? rawCategory
          : 'other';

        const title = typeof data.title === 'string' ? data.title.trim() : '';
        const completed = data.completed === true;
        const completedAt =
          data.completedAt === null || data.completedAt === undefined
            ? null
            : toMillis(data.completedAt);
        const createdAt = toMillis(data.createdAt) ?? scheduledAt;

        parsed.push({
          id: docSnap.id,
          type: 'planned_visit',
          category,
          title,
          scheduledAt,
          completed,
          completedAt,
          createdAt,
        });
      });

      parsed.sort((a, b) => a.scheduledAt - b.scheduledAt);
      latestPlannedVisits = parsed;
      plannedVisitsPendingWrites = snapshot.metadata.hasPendingWrites;
      if (hasEventsSnapshot) {
        emitLatest();
      }
    },
    () => {
      // Ignore secondary query errors; main events listener handles connection state
    }
  );

  return () => {
    unsubEvents();
    unsubLabTests();
    unsubGrowth();
    unsubSettings();
    unsubPlannedVisits();
  };
}

export async function saveAppSettings(updates: {
  wakeWindowMinutes?: number;
  birthDate?: string | null;
  completedMozIds?: string[];
}): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, SETTINGS_DOC_ID);
  const payload: Record<string, unknown> = {
    type: 'settings',
    updatedAt: Date.now(),
  };
  if (typeof updates.wakeWindowMinutes === 'number' && Number.isFinite(updates.wakeWindowMinutes)) {
    payload.wakeWindowMinutes = Math.round(updates.wakeWindowMinutes);
  }
  if (updates.birthDate !== undefined) {
    payload.birthDate = updates.birthDate ? updates.birthDate.trim() : null;
  }
  if (Array.isArray(updates.completedMozIds)) {
    payload.completedMozIds = updates.completedMozIds;
  }
  await setDoc(docRef, payload, { merge: true });
}

export async function saveWakeWindowMinutes(minutes: number): Promise<void> {
  await saveAppSettings({ wakeWindowMinutes: minutes });
}

export async function addBabyEvent(
  event: Omit<BabyEvent, 'id'>
): Promise<string> {
  const colRef = collection(db, COLLECTION_NAME);
  const payload: Record<string, unknown> = {
    type: event.type,
    startTime: event.startTime,
  };
  if (event.type === 'sleep') {
    payload.endTime = event.endTime ?? null;
  }
  if ((event.type === 'feed_left' || event.type === 'feed_right') && event.endTime !== undefined) {
    payload.endTime = event.endTime;
  }
  if (event.type === 'feed_bottle' && typeof event.amountMl === 'number') {
    payload.amountMl = event.amountMl;
    if (event.unit === 'g' || event.unit === 'ml') {
      payload.unit = event.unit;
    }
  }
  if (event.type === 'temperature' && typeof event.temperatureC === 'number') {
    payload.temperatureC = Math.round(event.temperatureC * 10) / 10;
  }
  if (
    (event.type === 'note' ||
      event.type === 'medicine' ||
      event.type === 'vitamin_d' ||
      event.type === 'lab_test' ||
      event.type === 'visit') &&
    typeof event.noteText === 'string' &&
    event.noteText.trim() !== ''
  ) {
    payload.noteText = event.noteText.trim();
  }
  if (event.type === 'lab_test') {
    payload.labTitle = (event.labTitle ?? '').trim() || 'Аналіз';
    payload.labStatus = event.labStatus === 'abnormal' ? 'abnormal' : 'normal';
    if (
      typeof event.labPhotoDataUrl === 'string' &&
      event.labPhotoDataUrl.startsWith('data:image/')
    ) {
      payload.labPhotoDataUrl = event.labPhotoDataUrl;
    }
  }
  const docRef = await addDoc(colRef, payload);
  return docRef.id;
}

export async function addPlannedVisit(visit: {
  category: PlannedVisitCategory;
  title: string;
  scheduledAt: number;
}): Promise<string> {
  const colRef = collection(db, COLLECTION_NAME);
  const payload = {
    type: 'planned_visit' as const,
    category: visit.category,
    title: visit.title.trim().slice(0, 200),
    scheduledAt: visit.scheduledAt,
    completed: false,
    completedAt: null,
    createdAt: Date.now(),
  };
  const docRef = await addDoc(colRef, payload);
  return docRef.id;
}

export async function updatePlannedVisit(
  id: string,
  updates: Partial<Pick<PlannedVisit, 'category' | 'title' | 'scheduledAt' | 'completed' | 'completedAt'>>
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  const payload: Record<string, unknown> = {};
  if (updates.category !== undefined) {
    payload.category = updates.category;
  }
  if (typeof updates.title === 'string') {
    payload.title = updates.title.trim().slice(0, 200);
  }
  if (typeof updates.scheduledAt === 'number' && Number.isFinite(updates.scheduledAt)) {
    payload.scheduledAt = updates.scheduledAt;
  }
  if (typeof updates.completed === 'boolean') {
    payload.completed = updates.completed;
  }
  if (updates.completedAt !== undefined) {
    payload.completedAt = updates.completedAt;
  }
  await updateDoc(docRef, payload);
}

export async function deletePlannedVisit(id: string): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(docRef);
}

export async function updateBabyEvent(
  id: string,
  updates: Partial<
    Pick<
      BabyEvent,
      | 'startTime'
      | 'endTime'
      | 'durationSeconds'
      | 'amountMl'
      | 'unit'
      | 'temperatureC'
      | 'noteText'
      | 'labTitle'
      | 'labStatus'
    >
  > & {
    labPhotoDataUrl?: string | null;
  }
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  const payload: Record<string, unknown> = {};
  if (typeof updates.startTime === 'number') {
    payload.startTime = updates.startTime;
  }
  if (updates.endTime !== undefined) {
    payload.endTime = updates.endTime;
  }
  if (typeof updates.durationSeconds === 'number' && Number.isFinite(updates.durationSeconds)) {
    payload.durationSeconds = Math.max(0, Math.round(updates.durationSeconds));
  }
  if (typeof updates.amountMl === 'number') {
    payload.amountMl = updates.amountMl;
  }
  if (updates.unit === 'g' || updates.unit === 'ml') {
    payload.unit = updates.unit;
  }
  if (updates.temperatureC !== undefined) {
    payload.temperatureC =
      typeof updates.temperatureC === 'number'
        ? Math.round(updates.temperatureC * 10) / 10
        : null;
  }
  if (typeof updates.noteText === 'string') {
    payload.noteText = updates.noteText.trim();
  }
  if (typeof updates.labTitle === 'string') {
    payload.labTitle = updates.labTitle.trim() || 'Аналіз';
  }
  if (updates.labStatus === 'normal' || updates.labStatus === 'abnormal') {
    payload.labStatus = updates.labStatus;
  }
  if (updates.labPhotoDataUrl !== undefined) {
    payload.labPhotoDataUrl =
      typeof updates.labPhotoDataUrl === 'string' &&
      updates.labPhotoDataUrl.startsWith('data:image/')
        ? updates.labPhotoDataUrl
        : null;
  }
  await updateDoc(docRef, payload);
}

export async function deleteBabyEvent(id: string): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(docRef);
}

export async function addGrowthRecord(
  record: Omit<GrowthRecord, 'id' | 'type'>
): Promise<string> {
  const colRef = collection(db, COLLECTION_NAME);
  const payload: Record<string, unknown> = {
    type: 'growth',
    startTime: record.startTime,
  };
  if (typeof record.weightGrams === 'number' && Number.isFinite(record.weightGrams)) {
    payload.weightGrams = Math.round(record.weightGrams);
  }
  if (typeof record.heightCm === 'number' && Number.isFinite(record.heightCm)) {
    payload.heightCm = Math.round(record.heightCm * 10) / 10;
  }
  if (typeof record.headCm === 'number' && Number.isFinite(record.headCm)) {
    payload.headCm = Math.round(record.headCm * 10) / 10;
  }
  const docRef = await addDoc(colRef, payload);
  return docRef.id;
}
