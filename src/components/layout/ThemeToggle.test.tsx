import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { THEME_STORAGE_KEY } from '../../lib/theme'
import { ThemeToggle } from './ThemeToggle'

describe('ThemeToggle', () => {
  afterEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.theme
  })

  it('defaults to system and cycles through light, dark, and back to system', async () => {
    const user = userEvent.setup()
    render(<ThemeToggle />)

    const button = screen.getByRole('button', { name: /Theme: System/i })
    expect(document.documentElement.dataset.theme).toBeUndefined()

    await user.click(button)
    expect(screen.getByRole('button', { name: /Theme: Light/i })).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')

    await user.click(button)
    expect(screen.getByRole('button', { name: /Theme: Dark/i })).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    await user.click(button)
    expect(screen.getByRole('button', { name: /Theme: System/i })).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBeUndefined()
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull()
  })

  it('initializes from persisted preference', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    render(<ThemeToggle />)

    expect(screen.getByRole('button', { name: /Theme: Dark/i })).toBeInTheDocument()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
