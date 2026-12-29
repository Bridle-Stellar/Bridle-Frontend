import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderWithProviders } from '../../test/renderWithProviders'
import { OnboardingWizard } from './OnboardingWizard'

const signAndSubmit = vi.hoisted(() => vi.fn())
vi.mock('../../lib/policyTx', () => ({ signAndSubmitPolicyTx: signAndSubmit }))

const api = vi.hoisted(() => ({
  buildSetDailyCapTx: vi.fn(),
  buildSetPerCallMaxTx: vi.fn(),
  buildAddAllowlistEntryTx: vi.fn(),
  buildKillSwitchTx: vi.fn(),
}))
vi.mock('../../api/policy', () => api)

const DEST = 'GA3TOQO3RYBVTUAV2HRPSSMAZTCDUUWPNDTPSLI5N3BPE5PTNXKS4WSO'

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Daily cap in XLM'), '50')
  await user.type(screen.getByLabelText('Per-call max in XLM'), '5')
  await user.type(screen.getByLabelText('Destination label'), 'OpenAI API')
  await user.type(screen.getByLabelText('Destination Stellar address'), DEST)
}

describe('OnboardingWizard', () => {
  beforeEach(() => {
    // Each step's build() is called by signAndSubmit, so run it to record which builder was used.
    signAndSubmit.mockImplementation(async (build: () => Promise<unknown>) => {
      await build()
      return { hash: 'h' }
    })
  })

  it('keeps the submit button disabled until every field is valid', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OnboardingWizard />)
    const submit = screen.getByRole('button', { name: 'Sign & set up policy' })
    expect(submit).toBeDisabled()
    await fillValidForm(user)
    expect(submit).toBeEnabled()
  })

  it('refuses a per-call max above the daily cap (compared exactly, not as floats)', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OnboardingWizard />)
    await fillValidForm(user)
    const perCall = screen.getByLabelText('Per-call max in XLM')
    await user.clear(perCall)
    await user.type(perCall, '50.0000001')
    expect(screen.getByText("Per-call max can't be more than the daily cap.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign & set up policy' })).toBeDisabled()
  })

  it('flags an invalid destination address', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OnboardingWizard />)
    await user.type(screen.getByLabelText('Destination Stellar address'), 'GNOTREAL')
    expect(screen.getByText("That doesn't look like a valid Stellar address.")).toBeInTheDocument()
  })

  it('signs cap, per-call max and allowlist in order with smallest-unit amounts, then shows success', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OnboardingWizard />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Sign & set up policy' }))

    expect(await screen.findByText('Policy is set up')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to Overview' })).toHaveFocus()
    expect(signAndSubmit).toHaveBeenCalledTimes(3)
    expect(api.buildSetDailyCapTx).toHaveBeenCalledWith(expect.objectContaining({ daily_cap: '500000000' }))
    expect(api.buildSetPerCallMaxTx).toHaveBeenCalledWith(expect.objectContaining({ per_call_max: '50000000' }))
    expect(api.buildAddAllowlistEntryTx).toHaveBeenCalledWith(expect.objectContaining({ destination: DEST, category: 'OpenAI API' }))
    // A fresh contract starts with the kill switch off, so no extra signature is asked for.
    expect(api.buildKillSwitchTx).not.toHaveBeenCalled()
  })

  it('adds a fourth signed step only when "start with spending halted" is ticked', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OnboardingWizard />)
    await fillValidForm(user)
    await user.click(screen.getByRole('checkbox', { name: 'Start with spending halted' }))
    await user.click(screen.getByRole('button', { name: 'Sign & set up policy' }))

    await screen.findByText('Policy is set up')
    expect(signAndSubmit).toHaveBeenCalledTimes(4)
    expect(api.buildKillSwitchTx).toHaveBeenCalledWith(expect.objectContaining({ active: true }))
  })

  it('stops at a failed step, marks it, and does not claim success', async () => {
    const user = userEvent.setup()
    signAndSubmit
      .mockImplementationOnce(async () => ({ hash: 'h1' }))
      .mockImplementationOnce(async () => {
        const { WalletDeclinedError } = await import('../../lib/freighter')
        throw new WalletDeclinedError()
      })
    renderWithProviders(<OnboardingWizard />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Sign & set up policy' }))

    // The failed step and the summary both explain it in plain language.
    await waitFor(() => expect(screen.getByText('You declined the request in Freighter. Nothing was changed.')).toBeInTheDocument())
    expect(screen.getByText(/^Setup stopped at a failed step: You declined the request in Freighter./)).toBeInTheDocument()
    expect(screen.getByText('Done')).toBeInTheDocument()
    expect(screen.getByText('Waiting')).toBeInTheDocument()
    expect(signAndSubmit).toHaveBeenCalledTimes(2)
    expect(screen.queryByText('Policy is set up')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign & set up policy' })).toBeEnabled()
  })
})

describe('OnboardingWizard on the wrong network', () => {
  it('names the network and refuses to sign while Freighter is elsewhere', async () => {
    const user = userEvent.setup()
    const { connectedWallet } = await import('../../test/renderWithProviders')
    renderWithProviders(<OnboardingWizard />, { wallet: connectedWallet({ networkPassphrase: 'Public Global Stellar Network ; September 2015' }) })
    await fillValidForm(user)
    expect(screen.getByText('Signs on network')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Freighter is set to MAINNET')
    expect(screen.getByRole('button', { name: 'Sign & set up policy' })).toBeDisabled()
  })
})
