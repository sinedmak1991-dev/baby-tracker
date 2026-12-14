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
  | 'note';

export type BottleUnit = 'ml' | 'g';

export interface BabyEvent {
  id: string;
  type: EventType;
  startTime: number; // Unix timestamp in ms
  endTime?: number | null; // For sleep & timed breast feeds; null means active timer, undefined means instant log
  amountMl?: number; // For bottle feeding (amount value)
  unit?: BottleUnit; // Optional unit ('ml' default or 'g')
  temperatureC?: number; // Optional temperature in °C
  noteText?: string; // For free-text notes
}

export type SyncStatus = 'connecting' | 'synced' | 'error';

export type HistoryFilter = 'all' | 'sleep' | 'feeding' | 'care';
