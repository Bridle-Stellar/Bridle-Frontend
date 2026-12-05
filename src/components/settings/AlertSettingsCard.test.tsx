import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { readSpendThreshold } from '../../lib/alerts'
import { renderWithProviders } from '../../test/renderWithProviders'
import { AlertSettingsCard } from './AlertSettingsCard'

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
})
