import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { connectWallet, FreighterNotInstalledError, getConnectedWallet } from '../lib/freighter'
import { WalletContext, type WalletContextValue, type WalletStatus } from './walletState'

export function WalletProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<WalletStatus>('checking')
  const [address, setAddress] = useState<string | null>(null)
  const [network, setNetwork] = useState<string | null>(null)
  const [networkPassphrase, setNetworkPassphrase] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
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

  const connect = useCallback(async () => {
    setStatus('connecting')
    setError(null)
    try {
      const wallet = await connectWallet()
      setAddress(wallet.address)
      setNetwork(wallet.network)
      setNetworkPassphrase(wallet.networkPassphrase)
      setStatus('connected')
    } catch (err) {
      if (err instanceof FreighterNotInstalledError) {
        setStatus('not-installed')
      } else {
        setStatus('disconnected')
        setError(err instanceof Error ? err.message : 'Could not connect to Freighter.')
      }
    }
  }, [])

  const disconnect = useCallback(() => {
    // Freighter has no programmatic "revoke" call — this only clears this
    // app's own session. Fully cutting access requires revoking the site
    // in the Freighter extension itself (surfaced in Settings).
    setAddress(null)
    setNetwork(null)
    setNetworkPassphrase(null)
    setStatus('disconnected')
  }, [])

  const value = useMemo<WalletContextValue>(
    () => ({ status, address, network, networkPassphrase, error, connect, disconnect }),
    [status, address, network, networkPassphrase, error, connect, disconnect],
  )

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>
}

