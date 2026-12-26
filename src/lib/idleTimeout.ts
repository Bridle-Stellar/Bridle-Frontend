export const IDLE_TIMEOUT_STORAGE_KEY = 'bridle.idleTimeoutMinutes'
export const DEFAULT_IDLE_TIMEOUT_MINUTES = 15
export const IDLE_TIMEOUT_OPTIONS = [5, 15, 30, 60] as const
export const IDLE_WARNING_MS = 60_000

/** Read the saved idle timeout in minutes (`null` = off). Falls back to default if unset or invalid. */
export function readIdleTimeoutMinutes(): number | null {
  try {
    const raw = window.localStorage.getItem(IDLE_TIMEOUT_STORAGE_KEY)
    if (raw === null) return DEFAULT_IDLE_TIMEOUT_MINUTES
    if (raw === 'off') return null
    const parsed = Number(raw)
    if (Number.isFinite(parsed) && parsed > 0) return parsed
    return DEFAULT_IDLE_TIMEOUT_MINUTES
  } catch {
    return DEFAULT_IDLE_TIMEOUT_MINUTES
  }
}

/** Save the idle timeout in minutes (`null` = off) in browser localStorage. */
export function writeIdleTimeoutMinutes(minutes: number | null): void {
  try {
    window.localStorage.setItem(IDLE_TIMEOUT_STORAGE_KEY, minutes === null ? 'off' : String(minutes))
  } catch {
    // Ignore storage errors (e.g. private browsing / quota).
  }
}
