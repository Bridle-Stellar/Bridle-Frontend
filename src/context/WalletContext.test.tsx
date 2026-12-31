import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WalletChange } from '../lib/freighter'
import { IDLE_TIMEOUT_STORAGE_KEY } from '../lib/idleTimeout'
import { WalletProvider } from './WalletContext'
import { useWallet } from './walletState'

const OWNER = 'GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ'
const OTHER = 'GBIKNGCKV37DYFTXGEPCNWEKBYH5ZWYA5K2WB62BJGR4M5YKSENNPUIX'
const TESTNET = { network: 'TESTNET', networkPassphrase: 'Test SDF Network ; September 2015' }

const mocks = vi.hoisted(() => ({ getConnectedWallet: vi.fn(), connectWallet: vi.fn(), watchWallet: vi.fn(), stopWatching: vi.fn() }))
vi.mock('../lib/freighter', async (importOriginal) => ({ ...(await importOriginal<typeof import('../lib/freighter')>()), ...mocks }))

function Probe() {
  const w = useWallet()
  return (
    <div>
      <p data-testid="status">{w.status}</p>
      <p data-testid="address">{w.address}</p>
      <p data-testid="network">{w.network}</p>
      <p data-testid="locked">{String(w.locked)}</p>
      <p data-testid="notice">{w.notice}</p>
      <p data-testid="error">{w.error}</p>
      <p data-testid="idle-timeout">{String(w.idleTimeoutMinutes)}</p>
      <p data-testid="idle-warning">{String(w.idleWarningSeconds)}</p>
      <button type="button" onClick={() => void w.connect()}>
        connect
      </button>
      <button type="button" onClick={w.disconnect}>
        disconnect
      </button>
    </div>
  )
}

let emit: (change: WalletChange) => void = () => {}

describe('WalletProvider', () => {
  beforeEach(() => {
    window.localStorage.removeItem(IDLE_TIMEOUT_STORAGE_KEY)
    mocks.watchWallet.mockReset()
    mocks.stopWatching.mockReset()
    mocks.connectWallet.mockReset()
    mocks.getConnectedWallet.mockResolvedValue({ address: OWNER, ...TESTNET })
    mocks.watchWallet.mockImplementation((cb: (c: WalletChange) => void) => {
      emit = cb
      return mocks.stopWatching
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('restores an existing session and starts watching Freighter', async () => {
    render(<WalletProvider><Probe /></WalletProvider>)
    expect(await screen.findByText('connected')).toBeInTheDocument()
    await waitFor(() => expect(mocks.watchWallet).toHaveBeenCalledTimes(1))
  })

  it('marks the wallet locked when Freighter stops returning an account, and clears it on unlock', async () => {
    render(<WalletProvider><Probe /></WalletProvider>)
    await screen.findByText('connected')
    await waitFor(() => expect(mocks.watchWallet).toHaveBeenCalledTimes(1))
    act(() => emit({ address: '', network: '', networkPassphrase: '', unavailable: true }))
    expect(screen.getByTestId('locked')).toHaveTextContent('true')
    expect(screen.getByTestId('address')).toHaveTextContent(OWNER)
    act(() => emit({ address: OWNER, ...TESTNET, unavailable: false }))
    expect(screen.getByTestId('locked')).toHaveTextContent('false')
  })

  it('follows an account switch and tells the owner in plain language', async () => {
    render(<WalletProvider><Probe /></WalletProvider>)
    await screen.findByText('connected')
    await waitFor(() => expect(mocks.watchWallet).toHaveBeenCalledTimes(1))
    act(() => emit({ address: OTHER, ...TESTNET, unavailable: false }))
    expect(screen.getByTestId('address')).toHaveTextContent(OTHER)
    expect(screen.getByTestId('notice')).toHaveTextContent('Freighter switched to a different account (GBIKN…NPUIX).')
  })

  it('clears wallet state on disconnect and ignores callbacks from the stopped listener', async () => {
    const user = userEvent.setup()
    render(<WalletProvider><Probe /></WalletProvider>)
    await screen.findByText('connected')
    await waitFor(() => expect(mocks.watchWallet).toHaveBeenCalledTimes(1))

    await user.click(screen.getByRole('button', { name: 'disconnect' }))

    expect(screen.getByTestId('status')).toHaveTextContent('disconnected')
    expect(screen.getByTestId('address')).toBeEmptyDOMElement()
    expect(screen.getByTestId('network')).toBeEmptyDOMElement()
    await waitFor(() => expect(mocks.stopWatching).toHaveBeenCalledTimes(1))

    act(() => emit({ address: OTHER, ...TESTNET, unavailable: false }))
    expect(screen.getByTestId('address')).toBeEmptyDOMElement()
    expect(screen.getByTestId('status')).toHaveTextContent('disconnected')
  })

  it('stops the wallet listener when the provider unmounts', async () => {
    const { unmount } = render(<WalletProvider><Probe /></WalletProvider>)
    await screen.findByText('connected')
    await waitFor(() => expect(mocks.watchWallet).toHaveBeenCalledTimes(1))

    unmount()

    expect(mocks.stopWatching).toHaveBeenCalledTimes(1)
  })

  it('follows a network switch so the chip updates immediately', async () => {
    render(<WalletProvider><Probe /></WalletProvider>)
    await screen.findByText('connected')
    await waitFor(() => expect(mocks.watchWallet).toHaveBeenCalledTimes(1))
    act(() => emit({ address: OWNER, network: 'PUBLIC', networkPassphrase: 'Public Global Stellar Network ; September 2015', unavailable: false }))
    expect(screen.getByTestId('network')).toHaveTextContent('PUBLIC')
  })

  it('does not restore a pending connection after disconnect', async () => {
    let resolveConnect!: (wallet: { address: string; network: string; networkPassphrase: string }) => void
    mocks.getConnectedWallet.mockResolvedValue(null)
    mocks.connectWallet.mockReturnValue(new Promise((resolve) => { resolveConnect = resolve }))
    const user = userEvent.setup()
    render(<WalletProvider><Probe /></WalletProvider>)
    await screen.findByText('disconnected')

    await user.click(screen.getByRole('button', { name: 'connect' }))
    await user.click(screen.getByRole('button', { name: 'disconnect' }))
    await act(async () => resolveConnect({ address: OTHER, ...TESTNET }))

    expect(screen.getByTestId('status')).toHaveTextContent('disconnected')
    expect(screen.getByTestId('address')).toBeEmptyDOMElement()
  })

  it('shows "not installed" as its own state, and a declined connect in plain language', async () => {
    const { FreighterNotInstalledError, WalletDeclinedError } = await vi.importActual<typeof import('../lib/freighter')>('../lib/freighter')
    const user = userEvent.setup()
    mocks.getConnectedWallet.mockResolvedValue(null)
    mocks.connectWallet.mockRejectedValueOnce(new WalletDeclinedError()).mockRejectedValueOnce(new FreighterNotInstalledError())
    render(<WalletProvider><Probe /></WalletProvider>)
    await screen.findByText('disconnected')

    await user.click(screen.getByRole('button', { name: 'connect' }))
    expect(screen.getByTestId('error')).toHaveTextContent('You declined the request in Freighter. Nothing was changed.')

    await user.click(screen.getByRole('button', { name: 'connect' }))
    expect(screen.getByTestId('status')).toHaveTextContent('not-installed')
  })

  it('warns before idle timeout and disconnects UI wallet state without affecting Freighter', async () => {
    vi.useFakeTimers()
    window.localStorage.setItem(IDLE_TIMEOUT_STORAGE_KEY, '5')

    render(<WalletProvider><Probe /></WalletProvider>)
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByTestId('status')).toHaveTextContent('connected')
    expect(screen.getByTestId('idle-warning')).toHaveTextContent('null')

    // Advance to 4 minutes (1 minute before 5-minute timeout) -> warning starts at 60s
    await act(async () => {
      vi.advanceTimersByTime(4 * 60_000)
    })
    expect(screen.getByTestId('status')).toHaveTextContent('connected')
    expect(screen.getByTestId('idle-warning')).toHaveTextContent('60')

    // Advance 10 seconds -> countdown updates to 50s
    await act(async () => {
      vi.advanceTimersByTime(10_000)
    })
    expect(screen.getByTestId('idle-warning')).toHaveTextContent('50')

    // Advance remaining 50 seconds -> UI disconnects and clears wallet state
    await act(async () => {
      vi.advanceTimersByTime(50_000)
    })
    expect(screen.getByTestId('status')).toHaveTextContent('disconnected')
    expect(screen.getByTestId('address')).toHaveTextContent('')
    expect(screen.getByTestId('idle-warning')).toHaveTextContent('null')
    // Freighter itself is never called to disconnect/revoke
    expect(mocks.connectWallet).not.toHaveBeenCalled()
  })

  it('resets the idle timer on user activity and stayConnected', async () => {
    vi.useFakeTimers()
    window.localStorage.setItem(IDLE_TIMEOUT_STORAGE_KEY, '5')

    render(<WalletProvider><Probe /></WalletProvider>)
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByTestId('status')).toHaveTextContent('connected')

    // Activity at 3 minutes resets the 5-minute timer
    await act(async () => {
      vi.advanceTimersByTime(3 * 60_000)
      fireEvent.keyDown(window, { key: 'a' })
    })
    // Advancing another 3 minutes (6 total, 3 since activity) should NOT warn yet
    await act(async () => {
      vi.advanceTimersByTime(3 * 60_000)
    })
    expect(screen.getByTestId('idle-warning')).toHaveTextContent('null')

    // Advance 1 more minute -> warning appears
    await act(async () => {
      vi.advanceTimersByTime(60_000)
    })
    expect(screen.getByTestId('idle-warning')).toHaveTextContent('60')

    // Clicking stayConnected clears the warning and resets the timer
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'stay' }))
    })
    expect(screen.getByTestId('idle-warning')).toHaveTextContent('null')
    await act(async () => {
      vi.advanceTimersByTime(3 * 60_000)
    })
    expect(screen.getByTestId('status')).toHaveTextContent('connected')
    expect(screen.getByTestId('idle-warning')).toHaveTextContent('null')
  })

  it('disables idle timeout when set to off', async () => {
    vi.useFakeTimers()
    render(<WalletProvider><Probe /></WalletProvider>)
    await act(async () => {
      await Promise.resolve()
    })
    expect(screen.getByTestId('status')).toHaveTextContent('connected')

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'set-off' }))
    })
    expect(screen.getByTestId('idle-timeout')).toHaveTextContent('null')

    await act(async () => {
      vi.advanceTimersByTime(60 * 60_000)
    })
    expect(screen.getByTestId('status')).toHaveTextContent('connected')
    expect(screen.getByTestId('idle-warning')).toHaveTextContent('null')
  })
})
