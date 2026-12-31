import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEST_A } from '../test/fixtures'
import { connectedWallet, renderWithProviders } from '../test/renderWithProviders'
import { OnboardingPage } from './OnboardingPage'

const signAndSubmit = vi.hoisted(() => vi.fn())
vi.mock('../lib/policyTx', () => ({ signAndSubmitPolicyTx: signAndSubmit }))

const api = vi.hoisted(() => ({
  buildSetDailyCapTx: vi.fn(),
  buildSetPerCallMaxTx: vi.fn(),
  buildAddAllowlistEntryTx: vi.fn(),
  buildKillSwitchTx: vi.fn(),
}))
vi.mock('../api/policy', () => api)

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Daily cap in XLM'), '50')
  await user.type(screen.getByLabelText('Per-call max in XLM'), '5')
  await user.type(screen.getByLabelText('Destination label'), 'OpenAI API')
  await user.type(screen.getByLabelText('Destination Stellar address'), DEST_A)
}

describe('OnboardingPage', () => {
  beforeEach(() => {
    signAndSubmit.mockReset()
    signAndSubmit.mockImplementation(async (build: () => Promise<unknown>) => {
      await build()
      return { hash: 'h' }
    })
  })

  it('starts empty: shows the setup steps and keeps signing disabled until the form is valid', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OnboardingPage />)

    expect(screen.getByRole('heading', { name: "Set up your agent's spending policy" })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Daily cap in XLM' })).toHaveValue('')
    const submit = screen.getByRole('button', { name: 'Sign & set up policy' })
    expect(submit).toBeDisabled()

    await fillValidForm(user)
    expect(submit).toBeEnabled()
  })

  it('progresses through each signing step to the success state', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OnboardingPage />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Sign & set up policy' }))

    expect(await screen.findByText('Policy is set up')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to Overview' })).toBeInTheDocument()
    expect(signAndSubmit).toHaveBeenCalledTimes(3)
  })

  it('shows the signing state while a step is waiting on the wallet', async () => {
    const user = userEvent.setup()
    let release: (value: { hash: string }) => void = () => {}
    signAndSubmit.mockImplementationOnce(
      () =>
        new Promise<{ hash: string }>((resolve) => {
          release = resolve
        }),
    )
    renderWithProviders(<OnboardingPage />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: 'Sign & set up policy' }))

    expect(await screen.findByRole('button', { name: 'Setting up…' })).toBeDisabled()
    expect(screen.getByText('Signing…')).toBeInTheDocument()
    expect(screen.getAllByText('Waiting')).toHaveLength(2)

    release({ hash: 'h1' })
    expect(await screen.findByText('Policy is set up')).toBeInTheDocument()
  })

  it('requires the wallet to be on the expected network before signing', async () => {
    const user = userEvent.setup()
    renderWithProviders(<OnboardingPage />, {
      wallet: connectedWallet({ networkPassphrase: 'Public Global Stellar Network ; September 2015' }),
    })
    await fillValidForm(user)

    expect(screen.getByRole('alert')).toHaveTextContent('Freighter is set to MAINNET')
    expect(screen.getByRole('button', { name: 'Sign & set up policy' })).toBeDisabled()
    expect(signAndSubmit).not.toHaveBeenCalled()
  })
})
