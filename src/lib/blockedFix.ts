import Decimal from 'decimal.js'
import type { TransactionOut } from '../api/types'
import { looksLikeStellarAddress } from './stellarAddress'
import { sanitizeText } from './untrustedText'

/**
 * Shortcuts from a blocked payment to the policy change that would have let
 * it through. A shortcut only *opens* the Policy screen with the change
 * filled in; the owner still reviews it and signs it in their wallet.
 * Nothing here signs or submits anything.
 */
export type PolicyFix =
  | { kind: 'daily-cap'; amount: string }
  | { kind: 'per-call-max'; amount: string }
  | { kind: 'allowlist'; destination: string }
  | { kind: 'kill-switch' }

export interface FixShortcut {
  label: string
  to: string
}

const WHOLE_NUMBER = /^\d+$/

/** The link for a blocked payment, or null when no policy change would help (e.g. a contract or network failure). */
export function fixShortcutFor(tx: Pick<TransactionOut, 'status' | 'rejection_reason' | 'amount' | 'destination'>): FixShortcut | null {
  if (tx.status !== 'rejected') return null
  const amount = String(tx.amount)
  switch (tx.rejection_reason) {
    case 'daily_cap_exceeded':
      return { label: 'Raise daily cap', to: `/policy?fix=daily-cap&amount=${amount}` }
    case 'per_call_max_exceeded':
      return { label: 'Raise per-call max', to: `/policy?fix=per-call-max&amount=${amount}` }
    case 'destination_not_allowlisted':
      return { label: 'Approve this destination', to: `/policy?fix=allowlist&destination=${encodeURIComponent(sanitizeText(tx.destination, 80))}` }
    case 'kill_switch_active':
      return { label: 'Review emergency stop', to: '/policy?fix=kill-switch' }
    default:
      return null
  }
}

/** Reads a shortcut back from the Policy screen's URL. Anything malformed is ignored rather than guessed at. */
export function parsePolicyFix(params: URLSearchParams): PolicyFix | null {
  const kind = params.get('fix')
  const amount = params.get('amount') ?? ''
  const destination = params.get('destination') ?? ''
  if ((kind === 'daily-cap' || kind === 'per-call-max') && WHOLE_NUMBER.test(amount) && !/^0+$/.test(amount)) {
    return { kind, amount }
  }
  if (kind === 'allowlist' && looksLikeStellarAddress(destination)) return { kind, destination }
  if (kind === 'kill-switch') return { kind }
  return null
}

/**
 * The daily cap that would have let a payment of `amount` through, given
 * what has been spent today *now* (not when the payment was blocked).
 * Both values are smallest-unit integer strings.
 */
export function dailyCapNeeded(spentToday: string, amount: string): string {
  return new Decimal(spentToday).plus(amount).toFixed(0)
}
