import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { json, mockBackend, mockBackendDown } from '../test/mockFetch'
import { policy } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { PolicyPage } from './PolicyPage'

describe('PolicyPage', () => {
  it('renders current limits, allowlist and emergency stop from GET /policy', async () => {
    mockBackend({ '/policy': () => json(policy()) })
    renderWithProviders(<PolicyPage />)
    expect(screen.getByText('Loading policy…')).toBeInTheDocument()
    expect(await screen.findByRole('textbox', { name: 'Daily cap' })).toHaveValue('100')
    expect(screen.getByRole('textbox', { name: 'Per-call max' })).toHaveValue('25')
    expect(screen.getByText('api')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Stop all spending' })).toBeInTheDocument()
  })

  it('shows the "can’t confirm" notice instead of editable defaults when GET /policy is missing', async () => {
    mockBackend({})
    renderWithProviders(<PolicyPage />)
    expect(await screen.findByText("Can't confirm current policy details")).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('shows the unreachable state when the backend is down', async () => {
    mockBackendDown()
    renderWithProviders(<PolicyPage />)
    expect(await screen.findByText("Can't reach Bridle right now")).toBeInTheDocument()
  })
})
