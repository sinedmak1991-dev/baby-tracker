/**
 * Triggers subtle tactile haptic feedback on supported mobile devices.
 * Safely no-ops on desktop browsers or iOS Safari where navigator.vibrate is unavailable.
 */
export function triggerHaptic(durationMs = 15): void {
  try {
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Ignore vibration permission or unsupported runtime errors
  }
}
