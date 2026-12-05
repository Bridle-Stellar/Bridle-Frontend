/**
 * The one place that turns an error into words for the owner. Every error
 * shown in the UI goes through describeError: plain language, what
 * happened to their policy, and what to do next. Raw messages from
 * libraries, the browser or the backend are never shown directly; only
 * errors this app wrote itself pass their message through.
 */
import { ApiError, NetworkError } from '../api/client'
import { UnknownTokenDecimalsError } from './decimal'
import { AccountChangedError, FreighterError, FreighterNotInstalledError, WalletDeclinedError, WalletLockedError } from './freighter'
import { shortenAddress } from './format'
import { NetworkMismatchError } from './network'
import { SubmitTxError } from './submitTx'

const NOTHING_CHANGED = 'Nothing was changed.'

function backendDetail(body: unknown): string | null {
  if (body && typeof body === 'object' && 'detail' in body) {
    const detail = (body as { detail: unknown }).detail
    // FastAPI validation errors are arrays of objects: too technical to show.
    if (typeof detail === 'string' && detail.length > 0 && detail.length <= 200) return detail
  }
  return null
}

function describeApiError(err: ApiError): string {
  if (err.status === 401 || err.status === 403) {
    return "Bridle Backend says this session isn't allowed to do that. Disconnect and reconnect your wallet, then try again. If it keeps happening, the backend's access settings may need checking."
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
