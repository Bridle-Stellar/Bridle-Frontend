import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  THEME_STORAGE_KEY,
  applyTheme,
  getNextTheme,
  readThemePreference,
  writeThemePreference,
} from './theme'

describe('theme utilities', () => {
  afterEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
    vi.restoreAllMocks()
  })

  it('defaults to system when nothing is stored or value is invalid', () => {
    expect(readThemePreference()).toBe('system')
    window.localStorage.setItem(THEME_STORAGE_KEY, 'sepia')
    expect(readThemePreference()).toBe('system')
  })

  it('reads stored light and dark preferences', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    expect(readThemePreference()).toBe('dark')
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light')
    expect(readThemePreference()).toBe('light')
  })

  it('falls back to system when localStorage.getItem throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage blocked')
    })
    expect(readThemePreference()).toBe('system')
  })

  it('persists light/dark and removes key for system', () => {
    writeThemePreference('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    writeThemePreference('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')

    writeThemePreference('system')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
  })

  it('ignores storage errors when writing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('storage blocked')
    })
    expect(() => writeThemePreference('dark')).not.toThrow()
    expect(() => writeThemePreference('system')).not.toThrow()
  })

  it('applies and clears data-theme on documentElement', () => {
    applyTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')

    applyTheme('light')
    expect(document.documentElement.dataset.theme).toBe('light')

    applyTheme('system')
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('cycles system -> light -> dark -> system', () => {
    expect(getNextTheme('system')).toBe('light')
    expect(getNextTheme('light')).toBe('dark')
    expect(getNextTheme('dark')).toBe('system')
  })
})
