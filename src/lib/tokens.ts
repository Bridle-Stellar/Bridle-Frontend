import { Asset } from '@stellar/stellar-sdk'
import { EXPECTED_NETWORK_PASSPHRASE } from './network'

/**
 * Token decimals and display symbols.
 *
 * Stellar's native asset (XLM) always has 7 decimal places; that is the
 * only token this app can state with certainty on its own. Bridle Backend
 * has no endpoint for an arbitrary SEP-41 token's decimals, so any other
 * token is either:
 *
 *  - **known**: the operator listed its decimals in `VITE_TOKEN_DECIMALS`
 *    (a JSON object of contract ID -> decimals, e.g.
 *    `{"CABC…":7,"CDEF…":0}`), having checked the token contract's own
 *    `decimals()` value; or
 *  - **unknown**: `decimalsFor` returns `null`. The UI then shows the raw
 *    integer units with an "unknown token, decimals unverified" badge and
 *    refuses policy edits that depend on the amount, instead of guessing.
 *
 * There is deliberately no fallback value: showing a wrong number of
 * decimals in a money UI shows a wrong amount.
 */

/**
 * Native XLM's Stellar Asset Contract ID on the network this dashboard is
 * set up for. Bridle Backend v0.2 reports the policy's token as a SEP-41
 * contract ID, so XLM arrives as this ID rather than as "native". It is
 * derived from the network passphrase, not configured, so it can't be
 * mistyped.
 */
export const NATIVE_XLM_CONTRACT_ID = Asset.native().contractId(EXPECTED_NETWORK_PASSPHRASE)

const BUILT_IN_DECIMALS: Readonly<Record<string, number>> = {
  native: 7,
  [NATIVE_XLM_CONTRACT_ID]: 7,
}

const SYMBOLS: Readonly<Record<string, string>> = {
  native: 'XLM',
  [NATIVE_XLM_CONTRACT_ID]: 'XLM',
}

/** Largest scale accepted from config. SEP-41 `decimals()` is a u32, but no real token needs more than this. */
const MAX_DECIMALS = 38

/**
 * Parses the `VITE_TOKEN_DECIMALS` JSON. Invalid entries are dropped (and
 * the token stays unknown) rather than coerced, so a typo can never turn
 * into a silently-wrong scale.
 */
export function parseTokenDecimalsConfig(raw: string | undefined): Record<string, number> {
  if (!raw || raw.trim() === '') return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return {}
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {}
  const result: Record<string, number> = {}
  for (const [token, value] of Object.entries(parsed)) {
    if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MAX_DECIMALS) {
      result[token] = value
    }
  }
  return result
}

const DECIMALS: Readonly<Record<string, number>> = {
  ...parseTokenDecimalsConfig(import.meta.env.VITE_TOKEN_DECIMALS),
  // Built-ins win: config can't redefine XLM's scale.
  ...BUILT_IN_DECIMALS,
}

export function isKnownToken(token: string): boolean {
  return Object.hasOwn(DECIMALS, token)
}

/** The token's decimal scale, or `null` when it hasn't been verified. Never a guess. */
export function decimalsFor(token: string): number | null {
  return isKnownToken(token) ? DECIMALS[token] : null
}

export function symbolFor(token: string): string {
  if (Object.hasOwn(SYMBOLS, token)) return SYMBOLS[token]
  // Soroban contract IDs are long — shorten for display, never invent a symbol.
  if (token.length > 12) return `${token.slice(0, 4)}…${token.slice(-4)}`
  return token
}
