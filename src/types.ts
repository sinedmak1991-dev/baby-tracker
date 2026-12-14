export type EventType =
  | 'sleep'
  | 'feed_left'
  | 'feed_right'
  | 'feed_bottle'
  | 'diaper_wet'
  | 'diaper_dirty'
  | 'vitamin_d'
  | 'medicine'
  | 'spit_up'
  | 'bath'
  | 'temperature'
  | 'note'
  | 'lab_test'
  | 'visit';

export type BottleUnit = 'ml' | 'g';

export type LabTestStatus = 'normal' | 'abnormal';

export type PlannedVisitCategory =
  | 'pediatrician'
  | 'vaccine'
  | 'specialist'
  | 'labs'
  | 'other';

export interface PlannedVisit {
  id: string;
  type: 'planned_visit';
  category: PlannedVisitCategory;
  title: string;
  scheduledAt: number; // Unix timestamp in ms
  completed: boolean;
  completedAt?: number | null;
  createdAt: number;
}

export interface BabyEvent {
  id: string;
  type: EventType;
  startTime: number; // Unix timestamp in ms
  endTime?: number | null; // For sleep & timed breast feeds; null means active timer, undefined means instant log
  durationSeconds?: number; // Optional stored duration in seconds for timed feeds
  amountMl?: number; // For bottle feeding (amount value)
  unit?: BottleUnit; // Optional unit ('ml' default or 'g')
  temperatureC?: number; // Optional temperature in °C
  noteText?: string; // For free-text notes, medicine/vitamins details, lab test conclusion, or completed visit summary
  labTitle?: string; // Lab test / examination type name
  labStatus?: LabTestStatus; // Result assessment ('normal' | 'abnormal')
  labPhotoDataUrl?: string; // Compressed JPEG data URL of lab report photo
}

export interface GrowthRecord {
  id: string;
  type: 'growth';
  startTime: number; // Unix timestamp in ms
  weightGrams?: number; // Weight in grams (e.g. 4350)
  heightCm?: number; // Height in cm (e.g. 55.5)
  headCm?: number; // Head circumference in cm (e.g. 37.0)
}

export type SyncStatus = 'connecting' | 'synced' | 'pending' | 'offline' | 'error';

export type HistoryFilter = 'all' | 'sleep' | 'feeding' | 'care' | 'labs';
