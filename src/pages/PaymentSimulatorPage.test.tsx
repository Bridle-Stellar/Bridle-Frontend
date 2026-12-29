import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { json, mockBackend } from '../test/mockFetch'
import { AGENT, DEST_A, policy } from '../test/fixtures'
import { renderWithProviders } from '../test/renderWithProviders'
import { PaymentSimulatorPage } from './PaymentSimulatorPage'

describe('PaymentSimulatorPage', () => {
  it('sends an exact smallest-unit amount and shows an allowed result', async () => {
    const spy = mockBackend({
      '/policy': () => json(policy()),
      'POST /policy/preview': () => json({ outcome: 'allowed', reason: null, message: null }),
    })
    const user = userEvent.setup()
    renderWithProviders(<PaymentSimulatorPage />)

    await screen.findByRole('heading', { name: 'Payment simulator' })
    await user.type(screen.getByRole('combobox', { name: 'Destination' }), DEST_A)
    await user.type(screen.getByRole('textbox', { name: 'Amount in XLM' }), '1.2345678')
    await user.click(screen.getByRole('button', { name: 'Check payment' }))

    expect(await screen.findByText('This payment would be allowed')).toBeInTheDocument()
    expect(screen.getByText('1.2345678 XLM')).toBeInTheDocument()
    const previewCall = spy.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(JSON.parse(previewCall?.[1]?.body as string)).toEqual({ agent: AGENT, destination: DEST_A, amount: '12345678' })
  })

  it('shows a human-readable reason for a blocked preview', async () => {
    mockBackend({
      '/policy': () => json(policy()),
      'POST /policy/preview': () => json({
        outcome: 'blocked',
        reason: 'destination_not_allowlisted',
        message: 'Destination is not on the allowlist.',
      }),
    })
    const user = userEvent.setup()
    renderWithProviders(<PaymentSimulatorPage />)

    await screen.findByRole('heading', { name: 'Payment simulator' })
    await user.type(screen.getByRole('combobox', { name: 'Destination' }), DEST_A)
    await user.type(screen.getByRole('textbox', { name: 'Amount in XLM' }), '1')
    await user.click(screen.getByRole('button', { name: 'Check payment' }))

    expect(await screen.findByText('This payment would be blocked')).toBeInTheDocument()
    expect(screen.getByText("This destination hasn't been approved yet, so the payment was blocked.")).toBeInTheDocument()
    expect(screen.getByText('Destination is not on the allowlist.')).toBeInTheDocument()
  })

  it('reports accessible field errors and does not request a preview for invalid input', async () => {
    const spy = mockBackend({ '/policy': () => json(policy()) })
    const user = userEvent.setup()
    renderWithProviders(<PaymentSimulatorPage />)

    await screen.findByRole('heading', { name: 'Payment simulator' })
    await user.click(screen.getByRole('button', { name: 'Check payment' }))

    expect(screen.getByText('Enter a valid Stellar public address.')).toBeInTheDocument()
    expect(screen.getByText('Enter a positive amount in XLM with supported decimal precision.')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Destination' })).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('textbox', { name: 'Amount in XLM' })).toHaveAttribute('aria-invalid', 'true')
    expect(spy).toHaveBeenCalledTimes(1)
  })
})