/**
 * The one place that turns an error into words for the owner. Every error
 * shown in the UI goes through describeError: plain language, what
 * happened to their policy, and what to do next. Raw messages from
 * libraries, the browser or the backend are never shown directly; only
 * errors this app wrote itself pass their message through.
 */
import { ApiError, NetworkError, hasApiKey } from '../api/client'
import { MalformedPolicyError } from '../api/policy'
import { UnknownTokenDecimalsError } from './decimal'
import { AccountChangedError, FreighterError, FreighterNotInstalledError, WalletDeclinedError, WalletLockedError } from './freighter'
import { shortenAddress } from './format'
import { NetworkMismatchError } from './network'
import { SubmitTxError } from './submitTx'
import { TamperedTransactionError } from './verifyTxXdr'

const NOTHING_CHANGED = 'Nothing was changed.'

function detailOf(body: unknown): unknown {
  return body && typeof body === 'object' && 'detail' in body ? (body as { detail: unknown }).detail : undefined
}

/** v0.2 error code from `{"detail": {"error": "...", "message": "..."}}`, if present. */
function errorCode(body: unknown): string | null {
  const detail = detailOf(body)
  if (detail && typeof detail === 'object' && 'error' in detail && typeof detail.error === 'string') return detail.error
  return null
}

/** A short human sentence from the backend: a string detail (v0.1) or an object's `message` (v0.2). */
function backendDetail(body: unknown): string | null {
  const detail = detailOf(body)
  const text =
    typeof detail === 'string'
      ? detail
      : detail && typeof detail === 'object' && 'message' in detail && typeof detail.message === 'string'
        ? detail.message
        : null
  // FastAPI validation errors are arrays of objects: too technical to show.
  return text && text.length > 0 && text.length <= 200 ? text : null
}

/** Every backend error carries its request ID (v0.2+), so the owner can quote it to the operator. */
function describeApiError(err: ApiError): string {
  const text = describeApiStatus(err)
  return err.requestId ? `${text} Request ID: ${err.requestId}` : text
}

function describeApiStatus(err: ApiError): string {
  if (err.status === 401) {
    return hasApiKey()
      ? "Bridle Backend didn't accept this dashboard's API key. It may have been revoked or mistyped. Ask the operator to check VITE_BRIDLE_API_KEY, then rebuild the dashboard."
      : 'This Bridle Backend needs an API key to show transaction history. Ask the operator for a key issued to this dashboard, set it as VITE_BRIDLE_API_KEY, then rebuild the dashboard.'
  }
  if (err.status === 403) {
    return "Bridle Backend refused this request. If it keeps happening, ask the operator to check the backend's access settings."
  }
  if (err.status === 502 && errorCode(err.body) === 'policy_unavailable') {
    return "Bridle Backend couldn't read your policy from the chain just now, so nothing is shown rather than a guess. Try again in a moment."
  }
  if (err.status === 429) {
    const wait = err.retryAfterSeconds ? `Wait ${err.retryAfterSeconds} second${err.retryAfterSeconds === 1 ? '' : 's'}` : 'Wait a moment'
    return `Bridle Backend is receiving too many requests right now. ${wait}, then try again.`
  }
  if (err.status === 404) {
    return "Bridle Backend doesn't support this yet. It may be running an older version than this dashboard expects."
  }
  if (err.status >= 500) {
    return 'Bridle Backend ran into a problem. Try again in a moment. If it keeps happening, check the backend logs.'
  }
  const detail = backendDetail(err.body)
  return detail ? `Bridle Backend didn't accept this: ${detail}` : "Bridle Backend didn't accept this request. Check the values and try again."
}

export function describeError(err: unknown): string {
  if (err instanceof NetworkMismatchError) return err.message
  // Envelope checks (wrong contract, unreadable transaction, wrong function)
  // write their own plain-language message: what happened, that nothing
  // changed, and what to do next.
  if (err instanceof TamperedTransactionError) return err.message
  if (err instanceof WalletDeclinedError) return `You declined the request in Freighter. ${NOTHING_CHANGED}`
  if (err instanceof WalletLockedError) {
    return `Freighter is locked or no longer connected to this site. Open the Freighter extension, unlock it, then try again. ${NOTHING_CHANGED}`
  }
  if (err instanceof AccountChangedError) {
    return `Freighter switched to a different account (${shortenAddress(err.current)}) from the one you connected (${shortenAddress(err.connected)}). Nothing was signed. Switch back in Freighter, or disconnect and reconnect to use the new account.`
  }
  if (err instanceof FreighterNotInstalledError) {
    return 'Freighter isn\'t installed in this browser. Install the Freighter extension, then reload this page.'
  }
  if (err instanceof FreighterError) {
    return `Freighter couldn't complete the request. Make sure it's unlocked and try again. ${NOTHING_CHANGED}`
  }
  if (err instanceof NetworkError) {
    return "Can't reach Bridle Backend. Check that it's running and that this dashboard points at it (VITE_BRIDLE_API_URL), then try again."
  }
  if (err instanceof ApiError) return describeApiError(err)
  if (err instanceof MalformedPolicyError) {
    return "Bridle Backend sent a policy this dashboard can't read, so nothing is shown rather than a guess. The backend may be running a version this dashboard doesn't support."
  }
  if (err instanceof SubmitTxError) {
    return err.hash ? `${err.message} Transaction hash: ${shortenAddress(err.hash, 8, 8)}.` : err.message
  }
  if (err instanceof UnknownTokenDecimalsError) return err.message
  return 'Something went wrong. Try again, and if it keeps happening, reload the page.'
}

/** Should React Query retry this failed read? Only for transient failures, never for 4xx answers. */
export function isRetryable(err: unknown): boolean {
  if (err instanceof NetworkError) return true
  if (err instanceof ApiError) return err.status >= 500
  return false
}
