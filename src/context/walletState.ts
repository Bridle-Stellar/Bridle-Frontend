import { createContext, useContext } from 'react'

export type WalletStatus = 'checking' | 'disconnected' | 'connecting' | 'connected' | 'not-installed'

export interface WalletContextValue {
  status: WalletStatus
  address: string | null
  network: string | null
  networkPassphrase: string | null
  error: string | null
  connect: () => Promise<void>
  disconnect: () => void
}

export const WalletContext = createContext<WalletContextValue | null>(null)

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext)
  if (!ctx) throw new Error('useWallet must be used within a WalletProvider')
  return ctx
}

/** Like useWallet, but null outside a provider (for shared components that also render in isolation). */
export function useOptionalWallet(): WalletContextValue | null {
  return useContext(WalletContext)
}
