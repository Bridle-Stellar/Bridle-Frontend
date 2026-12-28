import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { writeLastKillSwitch, writeSpendThreshold } from '../../lib/alerts'
import { json, mockBackend } from '../../test/mockFetch'
import { policy, summary } from '../../test/fixtures'
import { renderWithProviders } from '../../test/renderWithProviders'
import { AlertBanners } from './AlertBanners'

const OWNER = policy().owner

function backend({ spent = 550_000_000, killSwitch = false } = {}) {
  mockBackend({
    '/transactions/summary': () => json(summary({ total_spent: spent, remaining: 1_000_000_000 - spent })),
    '/policy': () => json(policy({ kill_switch_active: killSwitch })),
  })
}

describe('AlertBanners: spend threshold', () => {
  it('warns at 80% of the daily cap by default', async () => {
    backend({ spent: 850_000_000 })
    renderWithProviders(<AlertBanners />)
    const alert = await screen.findByRole('status')
    expect(alert).toHaveTextContent("85% of today's daily cap is used")
    expect(alert).toHaveTextContent('85 XLM of 100 XLM spent')
    expect(alert).toHaveTextContent('This alert is set at 80%')
  })

  it('stays quiet below the threshold, and when the alert is off', async () => {
    backend({ spent: 799_999_999 })
    const { unmount } = renderWithProviders(<AlertBanners />)
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    unmount()

    writeSpendThreshold(null)
    backend({ spent: 1_000_000_000 })
    renderWithProviders(<AlertBanners />)
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('says the cap is used up at 100%, and stays dismissed for the rest of the day', async () => {
    backend({ spent: 1_000_000_000 })
    const { unmount } = renderWithProviders(<AlertBanners />)
    expect(await screen.findByText("Today's daily cap is used up")).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss spend alert' }))
    expect(screen.queryByText("Today's daily cap is used up")).not.toBeInTheDocument()
    unmount()

    renderWithProviders(<AlertBanners />)
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(screen.queryByText("Today's daily cap is used up")).not.toBeInTheDocument()
  })

  it('follows a threshold change made in Settings', async () => {
    backend({ spent: 600_000_000 })
    renderWithProviders(<AlertBanners />)
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    act(() => writeSpendThreshold(50))
    expect(await screen.findByRole('status')).toHaveTextContent("60% of today's daily cap is used")
  })
})

describe('AlertBanners: emergency stop changes', () => {
  it('reports a kill switch turned on since this browser last looked', async () => {
    writeLastKillSwitch(OWNER, false)
    backend({ killSwitch: true })
    renderWithProviders(<AlertBanners />)
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The emergency stop was turned on')
    expect(alert).toHaveTextContent('All agent spending is halted')
  })

  it('reports it turned off, and can be dismissed', async () => {
    writeLastKillSwitch(OWNER, true)
    backend({ killSwitch: false })
    renderWithProviders(<AlertBanners />)
    expect(await screen.findByRole('alert')).toHaveTextContent('The emergency stop was turned off')
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss emergency stop alert' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('says nothing the first time, or when nothing changed, and remembers what it saw', async () => {
    backend({ killSwitch: true })
    renderWithProviders(<AlertBanners />)
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(localStorage.getItem(`bridle.alerts.lastKillSwitch.${OWNER}`)).toBe('on')
  })

  it('says nothing when the policy cannot be read', async () => {
    writeLastKillSwitch(OWNER, false)
    mockBackend({ '/transactions/summary': () => json(summary()) })
    renderWithProviders(<AlertBanners />)
    await act(() => new Promise((r) => setTimeout(r, 50)))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})

describe('AlertBanners: storage failures', () => {
  /** Installs a storage whose every call fails, recording the save attempts. Restored by vi.unstubAllGlobals(). */
  function stubThrowingLocalStorage(): { setItem: ReturnType<typeof vi.fn> } {
    const failing = () => {
      throw new Error('SecurityError')
    }
    const getItem = vi.fn(failing)
    const setItem = vi.fn(failing)
    const storage = {
      getItem,
      setItem,
      removeItem: vi.fn(failing),
      clear: vi.fn(),
    } as unknown as Storage
    vi.stubGlobal('localStorage', storage)
    return { setItem }
  }

  it('renders quietly, and the swallowed kill-switch memory write is attempted, not propagated', async () => {
    const { setItem } = stubThrowingLocalStorage()
    backend({ killSwitch: true })
    renderWithProviders(<AlertBanners />)
    await act(() => new Promise((r) => setTimeout(r, 50)))

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    // Nothing was readable, so this is a first sighting: no change alert.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(setItem).toHaveBeenCalled()
  })

  it('still dismisses a spend alert for this page when the save fails', async () => {
    stubThrowingLocalStorage()
    backend({ spent: 1_000_000_000 })
    renderWithProviders(<AlertBanners />)
    expect(await screen.findByRole('status')).toHaveTextContent("Today's daily cap is used up")

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss spend alert' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
