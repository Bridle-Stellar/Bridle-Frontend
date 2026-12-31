import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { AGENT, policy } from '../test/fixtures'
import { json, mockBackend } from '../test/mockFetch'
import { renderWithProviders } from '../test/renderWithProviders'
import { SettingsPage } from './SettingsPage'

function alertThreshold() {
  return screen.getByRole('combobox', { name: "Warn me when today's spend reaches" })
}

describe('SettingsPage', () => {
  it('shows alerts while agents load, then offers registration for an empty policy', async () => {
    mockBackend({ '/policy': () => json(policy({ agents: [] })) })
    renderWithProviders(<SettingsPage />)

    expect(screen.getByText('Loading agents…')).toBeInTheDocument()
    expect(alertThreshold()).toHaveValue('80')

    expect(await screen.findByRole('textbox', { name: 'Agent Stellar address' })).toBeInTheDocument()
    expect(screen.queryByText('Loading agents…')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
  })

  it('shows the registered agent and prevents removing the last one', async () => {
    mockBackend({ '/policy': () => json(policy()) })
    renderWithProviders(<SettingsPage />)

    expect(await screen.findByRole('button', { name: 'Remove' })).toBeDisabled()
    expect(screen.getByTitle(AGENT)).toBeInTheDocument()
  })

  it.each(['90', 'off'])('restores the saved alert setting (%s) when Settings reopens', async (value) => {
    const user = userEvent.setup()
    mockBackend({ '/policy': () => json(policy()) })
    const { unmount } = renderWithProviders(<SettingsPage />)

    await user.selectOptions(alertThreshold(), value)
    unmount()

    renderWithProviders(<SettingsPage />)
    await screen.findByRole('heading', { name: 'Registered agents' })
    expect(alertThreshold()).toHaveValue(value)
  })

  it('keeps local alerts available without treating a missing policy as an empty list', async () => {
    mockBackend({})
    renderWithProviders(<SettingsPage />)

    expect(await screen.findByText("Can't confirm current policy details")).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Register agent' })).not.toBeInTheDocument()
    expect(alertThreshold()).toBeEnabled()
  })
})
