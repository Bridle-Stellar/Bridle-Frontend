/**
 * Thin wrapper around @stellar/freighter-api. Freighter's calls resolve
 * (never reject) with a `{ ..., error? }` shape rather than throwing, so
 * every call here is normalized into either a plain return value or a
 * thrown FreighterError — callers use ordinary try/catch instead of
 * checking `.error` themselves everywhere.
 */
import {
  getAddress as freighterGetAddress,
  getNetwork as freighterGetNetwork,
  isAllowed as freighterIsAllowed,
  isConnected as freighterIsConnected,
  requestAccess as freighterRequestAccess,
  signTransaction as freighterSignTransaction,
  WatchWalletChanges,
} from '@stellar/freighter-api'
import { DEMO_MODE, DEMO_WALLET } from '../demo/demoMode'

export class FreighterError extends Error {
  code?: number

  constructor(message: string, code?: number) {
    super(message)
    this.name = 'FreighterError'
    this.code = code
  }
}

export class FreighterNotInstalledError extends FreighterError {
  constructor() {
    super('Freighter is not installed in this browser.')
    this.name = 'FreighterNotInstalledError'
  }
}

/**
 * Freighter's "user rejected" error. Verified against Freighter's source
 * (@shared/api/helpers/extensionMessaging.ts, FreighterApiDeclinedError):
 * { code: -4, message: "The user rejected this request." }. It is also
 * returned when the user closes the popup or the prompt times out.
 */
export const FREIGHTER_DECLINED_CODE = -4

/** The owner said no in Freighter (or closed the prompt). */
export class WalletDeclinedError extends FreighterError {
  constructor() {
    super('You declined the request in Freighter.', FREIGHTER_DECLINED_CODE)
    this.name = 'WalletDeclinedError'
  }
}

/**
 * Freighter returned no account. Per Freighter's docs getAddress() "returns
 * an empty string if the app isn't authorized or [the wallet] isn't
 * connected"; its source shows the same for a locked wallet (inferred
 * from code, not stated in the docs).
 */
export class WalletLockedError extends FreighterError {
  constructor() {
    super('Freighter is locked or no longer connected to this site.')
    this.name = 'WalletLockedError'
  }
}

/** Freighter's active account is not the one this session connected with. */
export class AccountChangedError extends FreighterError {
  connected: string
  current: string

  constructor(connected: string, current: string) {
    super('Freighter is on a different account than the one you connected.')
    this.name = 'AccountChangedError'
    this.connected = connected
    this.current = current
  }
}

function toFreighterError(error: { code?: number; message?: string } | undefined, fallback: string): FreighterError {
  if (error?.code === FREIGHTER_DECLINED_CODE) return new WalletDeclinedError()
  return new FreighterError(error?.message ?? fallback, error?.code)
}

export interface WalletConnection {
  address: string
  network: string
  networkPassphrase: string
}

declare global {
  interface Window {
    /**
     * Test-only seam: when set (by a Playwright e2e test via
     * `page.addInitScript`), wallet reads short-circuit to this value
     * instead of talking to the real Freighter extension, which can't run
     * inside a headless/CI browser context. Inert in every real deployment
     * — nothing in the app sets this global itself. See
     * e2e/overview.spec.ts.
     */
    __BRIDLE_TEST_WALLET__?: WalletConnection
  }
}

function testWalletOverride(): WalletConnection | null {
  return typeof window !== 'undefined' ? (window.__BRIDLE_TEST_WALLET__ ?? null) : null
}

export async function isFreighterInstalled(): Promise<boolean> {
  if (DEMO_MODE || testWalletOverride()) return true
  const res = await freighterIsConnected()
  return Boolean(res.isConnected) && !res.error
}

/** Prompts Freighter's connect dialog if not already authorized for this site. */
export async function connectWallet(): Promise<WalletConnection> {
  if (DEMO_MODE) return DEMO_WALLET
  const testWallet = testWalletOverride()
  if (testWallet) return testWallet

  const installed = await isFreighterInstalled()
  if (!installed) throw new FreighterNotInstalledError()

  const access = await freighterRequestAccess()
  if (access.error || !access.address) {
    throw toFreighterError(access.error, 'Freighter access request was declined.')
  }

  const net = await freighterGetNetwork()
  if (net.error) {
    throw new FreighterError(net.error.message ?? 'Could not read the connected network from Freighter.', net.error.code)
  }

  return { address: access.address, network: net.network, networkPassphrase: net.networkPassphrase }
}

/** Reads the currently-connected address without prompting, or null if not connected/authorized. */
export async function getConnectedWallet(): Promise<WalletConnection | null> {
  // The test seam deliberately returns null here (not the override) so the
  // Connect Wallet screen still renders and a click still exercises
  // connectWallet() below — see the seam's doc comment.
  if (DEMO_MODE || testWalletOverride()) return null

  const installed = await isFreighterInstalled()
  if (!installed) return null

  const allowed = await freighterIsAllowed()
  if (allowed.error || !allowed.isAllowed) return null

  const addr = await freighterGetAddress()
  if (addr.error || !addr.address) return null

  const net = await freighterGetNetwork()
  if (net.error) return null

  return { address: addr.address, network: net.network, networkPassphrase: net.networkPassphrase }
}

/** Hands an unsigned XDR (as returned by Bridle Backend's policy write proxy) to Freighter for signing. */
export async function signXdr(xdr: string, opts: { networkPassphrase: string; address: string }): Promise<string> {
  const res = await freighterSignTransaction(xdr, opts)
  if (res.error || !res.signedTxXdr) {
    throw toFreighterError(res.error, 'Freighter declined to sign this transaction.')
  }
  return res.signedTxXdr
}

/**
 * Freighter's *current* account and network, read right before signing —
 * the user can switch either in the extension at any time, and the
 * session's copy may be stale. Returns null in demo builds (no wallet).
 * An empty address means Freighter is locked or this site lost access.
 */
export async function readLiveWallet(): Promise<{ address: string; networkPassphrase: string } | null> {
  if (DEMO_MODE) return null
  const testWallet = testWalletOverride()
  if (testWallet) return { address: testWallet.address, networkPassphrase: testWallet.networkPassphrase }

  const addr = await freighterGetAddress()
  if (addr.error) throw new FreighterError(addr.error.message ?? 'Could not read the account from Freighter.', addr.error.code)
  const net = await freighterGetNetwork()
  if (net.error) throw new FreighterError(net.error.message ?? 'Could not read the network from Freighter.', net.error.code)
  return { address: addr.address ?? '', networkPassphrase: net.networkPassphrase }
}

export interface WalletChange {
  address: string
  network: string
  networkPassphrase: string
  /** True when Freighter reported an error or returned no account (locked or access revoked). */
  unavailable: boolean
}

/**
 * Polls Freighter for account/network changes (Freighter's own
 * WatchWalletChanges: polling interval in ms, callback fires only when a
 * value changes). Returns a stop function. No-op in demo builds and under
 * the e2e test seam, where there is no extension to watch.
 */
export function watchWallet(onChange: (change: WalletChange) => void, intervalMs = 3000): () => void {
  if (DEMO_MODE || testWalletOverride()) return () => {}
  const watcher = new WatchWalletChanges(intervalMs)
  watcher.watch(({ address, network, networkPassphrase, error }) => {
    onChange({ address, network, networkPassphrase, unavailable: Boolean(error) || !address })
  })
  return () => watcher.stop()
}
