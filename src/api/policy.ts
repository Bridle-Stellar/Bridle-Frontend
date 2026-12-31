import { ApiError, apiGet, apiPost } from './client'
import { normalizeMoneyAmount, quoteIntegerFields } from './amounts'
import type {
  AcceptOwnershipRequest,
  AddAgentRequest,
  AddAllowlistEntryRequest,
  KillSwitchRequest,
  PolicyEventListParams,
  PolicyEventPage,
  PolicyState,
  PolicyPreviewRequest,
  PolicyPreviewResponse,
  RemoveAgentRequest,
  RemoveAllowlistEntryRequest,
  SetDailyCapRequest,
  SetPerCallMaxRequest,
  TransferOwnershipRequest,
  UnsignedTransactionEnvelope,
} from './types'

/**
 * Result of trying to read current policy state. `available: false` means
 * specifically "this backend can't report it" (a 404: Bridle Backend
 * older than 0.2.0 has no GET /policy; see types.ts) and should
 * render as a distinct "can't confirm current policy" state, never as a
 * default/assumed value — this is safety-relevant state (the kill switch
 * in particular), so guessing is worse than admitting we don't know.
 *
 * A genuine network/server failure is NOT swallowed here — it propagates
 * so callers surface the same "can't reach Bridle right now" state used
 * everywhere else, rather than confusing "down" with "not implemented".
 */
export type PolicyStateResult = { available: true; data: PolicyState } | { available: false }

const AMOUNT_FIELDS = ['daily_cap', 'per_call_max', 'spent_today', 'remaining_today'] as const

/** Thrown when GET /policy answers with something that isn't a policy. Shown as a backend problem, never as a default. */
export class MalformedPolicyError extends Error {
  constructor(field: string) {
    super(`GET /policy returned an unusable ${field}`)
    this.name = 'MalformedPolicyError'
  }
}

/**
 * Parses GET /policy exactly. Bridle Backend v0.2 sends the amounts as JSON
 * integers; JSON.parse would turn one above 2^53 into a rounded float, so
 * the four amount fields are quoted in the raw text first and kept as
 * decimal strings. (v0.1-era mocks already sent strings; both work.)
 * The pattern can't match inside a string value, where quotes are escaped.
 */
export function parsePolicyJson(text: string): PolicyState {
  const hadUnquoted = /"(daily_cap|per_call_max|spent_today|remaining_today)"\s*:\s*-?\d+\s*[,}\]]/.test(text)
  const quoted = quoteIntegerFields(text, AMOUNT_FIELDS)
  if (hadUnquoted) console.warn('[bridle] policy amount fields arrived as JSON numbers; use decimal strings for exact amounts.')
  const raw = JSON.parse(quoted) as Record<string, unknown>
  for (const field of AMOUNT_FIELDS) {
    raw[field] = normalizeMoneyAmount(raw[field], field)
  }
  if (typeof raw.kill_switch_active !== 'boolean') throw new MalformedPolicyError('kill_switch_active')
  return raw as unknown as PolicyState
}

/**
 * `fresh` bypasses Bridle Backend's short policy cache (v0.2+) and reads
 * the chain now. Used right after the owner changes policy, so the screen
 * shows the new value rather than the cached one.
 */
export async function getPolicyState({ fresh = false }: { fresh?: boolean } = {}): Promise<PolicyStateResult> {
  try {
    const data = await apiGet<PolicyState>('/policy', fresh ? { fresh: 'true' } : undefined, parsePolicyJson)
    return { available: true, data }
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return { available: false }
    }
    throw err
  }
}

export function previewPolicySpend(payload: PolicyPreviewRequest): Promise<PolicyPreviewResponse> {
  return apiPost<PolicyPreviewResponse>('/policy/preview', payload)
}

export function buildSetDailyCapTx(payload: SetDailyCapRequest): Promise<UnsignedTransactionEnvelope> {
  return apiPost<UnsignedTransactionEnvelope>('/policy/daily-cap', payload)
}

export function buildSetPerCallMaxTx(payload: SetPerCallMaxRequest): Promise<UnsignedTransactionEnvelope> {
  return apiPost<UnsignedTransactionEnvelope>('/policy/per-call-max', payload)
}

export function buildAddAllowlistEntryTx(payload: AddAllowlistEntryRequest): Promise<UnsignedTransactionEnvelope> {
  return apiPost<UnsignedTransactionEnvelope>('/policy/allowlist/add', payload)
}

export function buildRemoveAllowlistEntryTx(payload: RemoveAllowlistEntryRequest): Promise<UnsignedTransactionEnvelope> {
  return apiPost<UnsignedTransactionEnvelope>('/policy/allowlist/remove', payload)
}

export function buildAddAgentTx(payload: AddAgentRequest): Promise<UnsignedTransactionEnvelope> {
  return apiPost<UnsignedTransactionEnvelope>('/policy/agents/add', payload)
}

export function buildRemoveAgentTx(payload: RemoveAgentRequest): Promise<UnsignedTransactionEnvelope> {
  return apiPost<UnsignedTransactionEnvelope>('/policy/agents/remove', payload)
}

export function buildKillSwitchTx(payload: KillSwitchRequest): Promise<UnsignedTransactionEnvelope> {
  return apiPost<UnsignedTransactionEnvelope>('/policy/kill-switch', payload)
}

export function listPolicyEvents(params: PolicyEventListParams = {}): Promise<PolicyEventPage> {
  return apiGet<PolicyEventPage>('/policy/events', { ...params })
}

export function buildTransferOwnershipTx(payload: TransferOwnershipRequest): Promise<UnsignedTransactionEnvelope> {
  return apiPost<UnsignedTransactionEnvelope>('/policy/ownership/transfer', payload)
}

export function buildAcceptOwnershipTx(payload: AcceptOwnershipRequest): Promise<UnsignedTransactionEnvelope> {
  return apiPost<UnsignedTransactionEnvelope>('/policy/ownership/accept', payload)
}
