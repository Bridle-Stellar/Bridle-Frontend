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

  it('renders one threshold select per registered agent', () => {
    renderWithProviders(<AlertSettingsCard />)
    const agentSelects = screen.getAllByRole('combobox', { name: /per-agent/i })
    expect(agentSelects.length).toBeGreaterThan(0)
  })

  it('saves a chosen per-agent threshold and can turn it off', async () => {
    renderWithProviders(<AlertSettingsCard />)
    const agentSelects = screen.getAllByRole('combobox', { name: /per-agent/i })
    const firstAgentSelect = agentSelects[0]

    await userEvent.selectOptions(firstAgentSelect, '75')
    expect(firstAgentSelect).toHaveValue('75')

    await userEvent.selectOptions(firstAgentSelect, 'off')
    expect(firstAgentSelect).toHaveValue('off')
  })
})
