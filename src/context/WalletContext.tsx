import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { connectWallet, FreighterNotInstalledError, getConnectedWallet, watchWallet } from '../lib/freighter'
import { shortenAddress } from '../lib/format'
import { IDLE_WARNING_MS, readIdleTimeoutMinutes, writeIdleTimeoutMinutes } from '../lib/idleTimeout'
import { describeError } from '../lib/userMessage'
import { WalletContext, type WalletContextValue, type WalletStatus } from './walletState'

function isViewerUrl(): boolean {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  return params.get('view') === 'readonly' || params.get('mode') === 'viewer'
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<WalletStatus>(() => (isViewerUrl() ? 'viewer' : 'checking'))
  const [address, setAddress] = useState<string | null>(null)
  const [network, setNetwork] = useState<string | null>(null)
  const [networkPassphrase, setNetworkPassphrase] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [idleTimeoutMinutes, setIdleTimeoutMinutesState] = useState<number | null>(() => readIdleTimeoutMinutes())
  const [idleWarningSeconds, setIdleWarningSeconds] = useState<number | null>(null)
  const resetIdleTimerRef = useRef<() => void>(() => {})
  // Latest address, readable from the watcher callback without re-subscribing.
  const addressRef = useRef<string | null>(null)
  useEffect(() => {
    addressRef.current = address
  }, [address])

  useEffect(() => {
    // In read-only viewer mode, never probe or request access to Freighter.
    if (isViewerUrl()) return
    let cancelled = false
    getConnectedWallet()
      .then((wallet) => {
        if (cancelled) return
        if (wallet) {
          setAddress(wallet.address)
          setNetwork(wallet.network)
          setNetworkPassphrase(wallet.networkPassphrase)
          setStatus('connected')
        } else {
          setStatus('disconnected')
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('disconnected')
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Follow changes made in the Freighter extension while connected, so the
  // network chip and lock state are live rather than whatever was true at
  // connect time. Signing re-checks all of this anyway (src/lib/policyTx.ts).
  const connected = status === 'connected'
  useEffect(() => {
    if (!connected) return
    return watchWallet((change) => {
      if (change.unavailable) {
        setLocked(true)
        return
      }
      setLocked(false)
      setNetwork(change.network)
      setNetworkPassphrase(change.networkPassphrase)
      const previous = addressRef.current
      if (previous && previous !== change.address) {
        setNotice(
          `Freighter switched to a different account (${shortenAddress(change.address)}). This dashboard now uses that account. Policy changes still need the policy owner's signature.`,
        )
      }
      addressRef.current = change.address
      setAddress(change.address)
    })
  }, [connected])

  const connect = useCallback(async () => {
    setStatus('connecting')
    setError(null)
    try {
      const wallet = await connectWallet()
      setAddress(wallet.address)
      setNetwork(wallet.network)
      setNetworkPassphrase(wallet.networkPassphrase)
      setLocked(false)
      setStatus('connected')
    } catch (err) {
      if (err instanceof FreighterNotInstalledError) {
        setStatus('not-installed')
      } else {
        setStatus('disconnected')
        setError(describeError(err))
      }
    }
  }, [])

  const enterViewerMode = useCallback(() => {
    setAddress(null)
    setNetwork(null)
    setNetworkPassphrase(null)
    setError(null)
    setLocked(false)
    setNotice(null)
    setStatus('viewer')
  }, [])

  const disconnect = useCallback(() => {
    // Freighter has no programmatic "revoke" call in freighter-api 6.0.1 —
    // this only clears this app's own session. Fully cutting access requires
    // revoking the site in the Freighter extension itself (surfaced in Settings).
    setAddress(null)
    setNetwork(null)
    setNetworkPassphrase(null)
    setLocked(false)
    setNotice(null)
    setIdleWarningSeconds(null)
    setStatus('disconnected')
  }, [])

  const setIdleTimeoutMinutes = useCallback((minutes: number | null) => {
    writeIdleTimeoutMinutes(minutes)
    setIdleTimeoutMinutesState(minutes)
    setIdleWarningSeconds(null)
  }, [])

  const stayConnected = useCallback(() => {
    resetIdleTimerRef.current()
  }, [])

  // Automatically clear the UI wallet state after a period of inactivity,
  // showing a countdown warning beforehand. Does not affect Freighter itself.
  useEffect(() => {
    if (!connected || idleTimeoutMinutes === null || idleTimeoutMinutes <= 0) {
      resetIdleTimerRef.current = () => {}
      return
    }

    const timeoutMs = idleTimeoutMinutes * 60_000
    const warningMs = Math.min(IDLE_WARNING_MS, Math.floor(timeoutMs / 2))
    const warningDelayMs = Math.max(0, timeoutMs - warningMs)

    let warningTimer: ReturnType<typeof setTimeout> | undefined
    let disconnectTimer: ReturnType<typeof setTimeout> | undefined
    let countdownInterval: ReturnType<typeof setInterval> | undefined
    let inWarning = false

    const clearTimers = () => {
      if (warningTimer !== undefined) clearTimeout(warningTimer)
      if (disconnectTimer !== undefined) clearTimeout(disconnectTimer)
      if (countdownInterval !== undefined) clearInterval(countdownInterval)
      warningTimer = undefined
      disconnectTimer = undefined
      countdownInterval = undefined
    }

    const scheduleTimers = () => {
      clearTimers()
      inWarning = false
      setIdleWarningSeconds(null)

      warningTimer = setTimeout(() => {
        inWarning = true
        let remaining = Math.ceil(warningMs / 1000)
        setIdleWarningSeconds(remaining)
        countdownInterval = setInterval(() => {
          remaining = Math.max(0, remaining - 1)
          setIdleWarningSeconds(remaining)
        }, 1000)
      }, warningDelayMs)

      disconnectTimer = setTimeout(() => {
        clearTimers()
        disconnect()
      }, timeoutMs)
    }

    const handleActivity = () => {
      if (!inWarning) scheduleTimers()
    }

    resetIdleTimerRef.current = scheduleTimers
    scheduleTimers()

    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, handleActivity, { passive: true })
    }

    return () => {
      clearTimers()
      resetIdleTimerRef.current = () => {}
      setIdleWarningSeconds(null)
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, handleActivity)
      }
    }
  }, [connected, idleTimeoutMinutes, disconnect])

  const dismissNotice = useCallback(() => setNotice(null), [])

  const isViewer = status === 'viewer'

  const value = useMemo<WalletContextValue>(
    () => ({
      status,
      isViewer,
      address,
      network,
      networkPassphrase,
      error,
      locked,
      notice,
      dismissNotice,
      connect,
      enterViewerMode,
      disconnect,
    }),
    [status, isViewer, address, network, networkPassphrase, error, locked, notice, dismissNotice, connect, enterViewerMode, disconnect],
  )

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}
