import { describe, expect, it } from 'vitest'
import { ApiError, NetworkError } from '../api/client'
import { MalformedPolicyError } from '../api/policy'
import { UnknownTokenDecimalsError } from './decimal'
import { AccountChangedError, FreighterError, FreighterNotInstalledError, WalletDeclinedError, WalletLockedError } from './freighter'
import { NetworkMismatchError } from './network'
import { SubmitTxError } from './submitTx'
import { describeError, isRetryable } from './userMessage'

const A = 'GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ'
const B = 'GBIKNGCKV37DYFTXGEPCNWEKBYH5ZWYA5K2WB62BJGR4M5YKSENNPUIX'

describe('describeError', () => {
  it('wallet: declined, locked, switched account, not installed, other Freighter errors', () => {
    expect(describeError(new WalletDeclinedError())).toBe('You declined the request in Freighter. Nothing was changed.')
    expect(describeError(new WalletLockedError())).toMatch(/^Freighter is locked .* unlock it, then try again\. Nothing was changed\.$/)
    expect(describeError(new AccountChangedError(A, B))).toBe(
      'Freighter switched to a different account (GBIKN…NPUIX) from the one you connected (GA7QY…JVSGZ). Nothing was signed. Switch back in Freighter, or disconnect and reconnect to use the new account.',
    )
    expect(describeError(new FreighterNotInstalledError())).toMatch(/Install the Freighter extension/)
    expect(describeError(new FreighterError('internal: port closed', -1))).not.toMatch(/port closed/)
  })

  it('network mismatch keeps its own explanation', () => {
    expect(describeError(new NetworkMismatchError('Public Global Stellar Network ; September 2015'))).toMatch(/Freighter is set to MAINNET/)
  })

  it('backend unreachable says what to check', () => {
    expect(describeError(new NetworkError(new TypeError('Failed to fetch')))).toMatch(/^Can't reach Bridle Backend\. .*VITE_BRIDLE_API_URL/)
  })

  it('backend 401 points at the dashboard API key, not the wallet', () => {
    const unauthorized = { detail: { error: 'unauthorized', message: 'Missing or invalid API key. Send it in the X-API-Key header.' } }
    const message = describeError(new ApiError(401, 'x', unauthorized))
    // No key is configured in tests.
    expect(message).toMatch(/needs an API key .* VITE_BRIDLE_API_KEY/)
    expect(message).not.toMatch(/wallet/i)
    expect(describeError(new ApiError(403, 'x'))).toMatch(/refused this request/)
  })

  it("backend 502 policy_unavailable says the chain couldn't be read and nothing was guessed", () => {
    const body = { detail: { error: 'policy_unavailable', message: 'RPC timed out' } }
    expect(describeError(new ApiError(502, 'x', body))).toMatch(/couldn't read your policy from the chain .* rather than a guess/)
  })

  it("adds Bridle Backend's request ID so the owner can quote it", () => {
    expect(describeError(new ApiError(500, 'x', undefined, null, 'req-abc.123'))).toMatch(/ Request ID: req-abc\.123$/)
    expect(describeError(new ApiError(500, 'x'))).not.toMatch(/Request ID/)
  })

  it("shows a v0.2 error object's message for a 4xx", () => {
    const body = { detail: { error: 'invalid_destination', message: 'Destination must be a G... or C... address.' } }
    expect(describeError(new ApiError(400, 'x', body))).toBe("Bridle Backend didn't accept this: Destination must be a G... or C... address.")
  })

  it("says a policy it can't parse is not shown, rather than guessing", () => {
    expect(describeError(new MalformedPolicyError('daily_cap'))).toMatch(/can't read, so nothing is shown rather than a guess/)
  })

  it('backend 429 says how long to wait when Retry-After is known', () => {
    expect(describeError(new ApiError(429, 'x', undefined, 12))).toBe('Bridle Backend is receiving too many requests right now. Wait 12 seconds, then try again.')
    expect(describeError(new ApiError(429, 'x', undefined, 1))).toMatch(/Wait 1 second,/)
    expect(describeError(new ApiError(429, 'x'))).toMatch(/Wait a moment, then try again/)
  })

  it('backend 5xx and 404 are explained, without the raw status line', () => {
    const msg = describeError(new ApiError(500, 'Bridle Backend request to /policy failed with 500'))
    expect(msg).not.toMatch(/failed with 500/)
    expect(msg).toMatch(/ran into a problem/)
    expect(describeError(new ApiError(404, 'x'))).toMatch(/older version/)
  })

  it('shows a short backend "detail" string, but never a validation-error object', () => {
    expect(describeError(new ApiError(400, 'x', { detail: 'Cannot remove the last registered agent.' }))).toBe(
      "Bridle Backend didn't accept this: Cannot remove the last registered agent.",
    )
    const msg = describeError(new ApiError(422, 'x', { detail: [{ loc: ['body', 'daily_cap'], msg: 'value is not a valid integer' }] }))
    expect(msg).toBe("Bridle Backend didn't accept this request. Check the values and try again.")
  })

  it('submit errors keep their own wording and a short hash', () => {
    expect(describeError(new SubmitTxError('The network rejected this transaction.', 'a'.repeat(64)))).toBe(
      'The network rejected this transaction. Transaction hash: aaaaaaaa…aaaaaaaa.',
    )
  })

  it('unknown-token errors pass through (this app wrote them)', () => {
    expect(describeError(new UnknownTokenDecimalsError('CAUNKNOWNTOKENAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'))).toMatch(/not verified/)
  })

  it('never shows a raw library/browser message or object', () => {
    expect(describeError(new TypeError("Cannot read properties of undefined (reading 'xdr')"))).toBe(
      'Something went wrong. Try again, and if it keeps happening, reload the page.',
    )
    expect(describeError({ code: 7 })).toBe('Something went wrong. Try again, and if it keeps happening, reload the page.')
    expect(describeError(undefined)).toBe('Something went wrong. Try again, and if it keeps happening, reload the page.')
  })
})

describe('isRetryable', () => {
  it('retries only transient failures', () => {
    expect(isRetryable(new NetworkError())).toBe(true)
    expect(isRetryable(new ApiError(503, 'x'))).toBe(true)
    expect(isRetryable(new ApiError(429, 'x'))).toBe(false)
    expect(isRetryable(new ApiError(401, 'x'))).toBe(false)
    expect(isRetryable(new Error('x'))).toBe(false)
  })
})
