import { useEffect, useState } from 'react'
import {
  applyTheme,
  getNextTheme,
  readThemePreference,
  writeThemePreference,
  type ThemePreference,
} from '../../lib/theme'

const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemePreference>(() => readThemePreference())

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  const nextTheme = getNextTheme(theme)

  function handleClick() {
    writeThemePreference(nextTheme)
    setTheme(nextTheme)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`Theme: ${THEME_LABELS[theme]}. Switch to ${THEME_LABELS[nextTheme]}`}
      className="rounded-md border border-border bg-paper-muted px-2.5 py-1 text-xs font-medium text-ink-muted hover:text-ink"
    >
      Theme: {THEME_LABELS[theme]}
    </button>
  )
}
