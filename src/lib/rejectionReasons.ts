import type { BackendRejectionReason, ContractRejectionReason } from '../api/types'

export interface RejectionDescription {
  title: string
  help: string
  linkTo?: string
}

const CONTRACT_REASON_DESCRIPTIONS: Record<ContractRejectionReason, RejectionDescription> = {
  kill_switch_active: {
    title: 'Emergency stop is on',
    help: 'The emergency stop is on, so no payments can go through right now.',
    linkTo: '/policy',
  },
  unknown_agent: {
    title: 'Agent is not registered',
    help: 'This payment was requested by an agent that is not registered under this policy.',
    linkTo: '/policy',
  },
  invalid_amount: {
    title: 'Invalid payment amount',
    help: 'The policy contract rejected this payment because its amount was not positive.',
    linkTo: '/policy',
  },
  wrong_token: {
    title: 'Token is not covered by this policy',
    help: 'This payment uses a token different from the one configured for this policy.',
    linkTo: '/policy',
  },
  destination_not_allowed: {
    title: 'Destination is not approved',
    help: "This destination hasn't been approved yet, so the payment was blocked.",
    linkTo: '/policy',
  },
  exceeds_per_call_max: {
    title: 'Payment exceeds the per-transaction limit',
    help: 'This payment is larger than the per-transaction limit allows.',
    linkTo: '/policy',
  },
  exceeds_daily_cap: {
    title: 'Daily spending limit reached',
    help: "This would put today's spending over the daily limit.",
    linkTo: '/policy',
  },
}

const BACKEND_REASON_DESCRIPTIONS: Record<BackendRejectionReason, RejectionDescription> = {
  destination_not_allowlisted: CONTRACT_REASON_DESCRIPTIONS.destination_not_allowed,
  per_call_max_exceeded: CONTRACT_REASON_DESCRIPTIONS.exceeds_per_call_max,
  daily_cap_exceeded: CONTRACT_REASON_DESCRIPTIONS.exceeds_daily_cap,
  kill_switch_active: CONTRACT_REASON_DESCRIPTIONS.kill_switch_active,
  chain_authorization_denied: {
    title: 'Policy contract denied the payment',
    help: 'The policy contract denied this payment.',
  },
  upstream_error: {
    title: 'Policy service unavailable',
    help: 'Something went wrong reaching the policy contract, so the payment was blocked to be safe.',
  },
}

const UNKNOWN_DESCRIPTION: RejectionDescription = {
  title: 'Payment blocked',
  help: "This payment was blocked by policy for a reason this dashboard doesn't recognize yet.",
}

const ALL_REASON_DESCRIPTIONS: Record<string, RejectionDescription> = {
  ...CONTRACT_REASON_DESCRIPTIONS,
  ...BACKEND_REASON_DESCRIPTIONS,
}

/** Bridle Contract docs — owners land here from a rejection's "Learn more" link. */
const CONTRACT_DOCS = 'https://github.com/Bridle-Stellar/Bridle-Contract'

/**
 * Contract-docs URL for each known rejection reason, plus a fallback for a
 * code this frontend does not recognize yet. Six backend reasons + the
 * fallback cover the seven mapped cases.
 */
const REASON_HELP_URLS: Record<RejectionReason, string> = {
  destination_not_allowlisted: `${CONTRACT_DOCS}#allowlist`,
  per_call_max_exceeded: `${CONTRACT_DOCS}#per-call-max`,
  daily_cap_exceeded: `${CONTRACT_DOCS}#daily-cap`,
  kill_switch_active: `${CONTRACT_DOCS}#kill-switch`,
  chain_authorization_denied: `${CONTRACT_DOCS}#authorization`,
  upstream_error: `${CONTRACT_DOCS}#readme`,
}

const FALLBACK_HELP_URL = `${CONTRACT_DOCS}#readme`

/**
 * Describes a contract decline variant or a backend rejection code.
 * The contract variants are included so a newly surfaced reason remains
 * understandable even when the backend has not translated it yet.
 */
export function getRejectionDescription(reason: string | null | undefined): RejectionDescription {
  if (reason && Object.hasOwn(ALL_REASON_DESCRIPTIONS, reason)) {
    return ALL_REASON_DESCRIPTIONS[reason]
  }
  return UNKNOWN_DESCRIPTION
}

/** Free-text detail from the backend is intentionally not used as the primary explanation. */
export function describeRejection(reason: string | null | undefined): string {
  return getRejectionDescription(reason).help
}

/** Contract-docs URL for a rejection reason, or the fallback docs URL. */
export function helpUrlForRejection(reason: string | null | undefined): string {
  if (reason && reason in REASON_HELP_URLS) {
    return REASON_HELP_URLS[reason as RejectionReason]
  }
  return FALLBACK_HELP_URL
}
