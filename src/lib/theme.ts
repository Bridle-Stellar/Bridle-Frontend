export type ThemePreference = 'system' | 'light' | 'dark'

export const THEME_STORAGE_KEY = 'bridle.theme'

const THEME_ORDER: readonly ThemePreference[] = ['system', 'light', 'dark']

export function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') {
      return stored
    }
  } catch {
    // Storage may be unavailable (private mode, restricted iframe, quota).
  }
  return 'system'
}

export function writeThemePreference(preference: ThemePreference): void {
  try {
    if (preference === 'system') {
      window.localStorage.removeItem(THEME_STORAGE_KEY)
    } else {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference)
    }
  } catch {
    // Ignore storage write failures; the in-memory preference still applies.
  }
}

export function applyTheme(preference: ThemePreference): void {
  if (preference === 'light' || preference === 'dark') {
    document.documentElement.dataset.theme = preference
  } else {
    delete document.documentElement.dataset.theme
  }
}

export function getNextTheme(current: ThemePreference): ThemePreference {
  const index = THEME_ORDER.indexOf(current)
  return THEME_ORDER[(index + 1) % THEME_ORDER.length]
}
