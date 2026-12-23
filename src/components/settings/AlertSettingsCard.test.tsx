import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_SPEND_THRESHOLD, readSpendThreshold } from '../../lib/alerts'
import { renderWithProviders } from '../../test/renderWithProviders'
import { AlertSettingsCard } from './AlertSettingsCard'

/** A storage whose every call fails, as in locked-down private mode or blocked third-party storage. */
function throwingStorage(): Storage {
  return {
    getItem: () => {
      throw new Error('SecurityError')
    },
    setItem: () => {
      throw new Error('SecurityError')
    },
    removeItem: () => {
      throw new Error('SecurityError')
    },
    clear: () => {},
  } as unknown as Storage
}

describe('AlertSettingsCard', () => {
  it('defaults to 80% and saves a new threshold or turns the alert off', async () => {
    renderWithProviders(<AlertSettingsCard />)
    const select = screen.getByRole('combobox', { name: "Warn me when today's spend reaches" })
    expect(select).toHaveValue('80')

    await userEvent.selectOptions(select, '90')
    expect(readSpendThreshold()).toBe(90)
    expect(select).toHaveValue('90')

    await userEvent.selectOptions(select, 'off')
    expect(readSpendThreshold()).toBeNull()
  })

  describe('with a throwing storage', () => {
    it('renders with the default threshold, and changing it neither throws nor breaks the control', async () => {
      // Restored by vi.unstubAllGlobals() in src/test/setup.ts.
      vi.stubGlobal('localStorage', throwingStorage())
      renderWithProviders(<AlertSettingsCard />)

      const select = screen.getByRole('combobox', { name: "Warn me when today's spend reaches" })
      // Nothing was readable, so the default is shown rather than a crash or a guess of "off".
      expect(select).toHaveValue('80')

      await userEvent.selectOptions(select, '90')
      // The save failed silently, so the persisted setting is still the default.
      expect(readSpendThreshold()).toBe(DEFAULT_SPEND_THRESHOLD)

      await userEvent.selectOptions(select, 'off')
      expect(select).toBeInTheDocument()
      expect(readSpendThreshold()).toBe(DEFAULT_SPEND_THRESHOLD)
    })
  })
})
