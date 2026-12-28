import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'

// Vitest rewrites import.meta.url to a virtual URL, so resolve from the repo
// root (vitest's cwd) instead.
const builderScript = resolve(process.cwd(), 'src/test/xdrFixtures.mjs')

export interface UnsignedXdrOptions {
  /** The contract the envelope's call is aimed at. */
  contract: string
  /** Contract function invoked. Defaults to `set_daily_cap`. */
  functionName?: string
  /** Contract IDs to pass as address arguments to the call. */
  addressArgs?: string[]
  /** Append an unrelated payment op after the contract call. */
  extraPayment?: boolean
  /** Source account. Defaults to a throwaway testnet account. */
  sourceAccount?: string
}

/**
 * A real unsigned envelope, built by Node and handed back as base64 XDR.
 *
 * The tests run under jsdom, which cannot build these envelopes itself: the
 * SDK's XDR writer wants bytes from its own realm and rejects a function name
 * that crossed in from jsdom (see src/test/xdrFixtures.mjs). Parsing, which is
 * what the app actually does with a backend envelope, works fine in jsdom.
 */
export function buildUnsignedXdr(options: UnsignedXdrOptions): string {
  const xdr = execFileSync(process.execPath, [builderScript, JSON.stringify(options)], {
    encoding: 'utf8',
  })
  return xdr.trim()
}
