import type { TransactionOut } from '../api/types'

/**
 * An x402 payment (Bridle Backend v0.2+): the agent paid an HTTP API that
 * asked for payment with HTTP 402. Bridle checked and recorded the spend
 * on-chain, but the API's own facilitator moves the funds, so the row has
 * no payment hash. That's expected, not a missing hash.
 *
 * Bridle Backend marks these with a `detail` starting "x402:". The API's
 * URL isn't stored; `destination` is the merchant that was paid.
 */
export function isX402Payment(tx: Pick<TransactionOut, 'status' | 'detail'>): boolean {
  return tx.status === 'approved' && typeof tx.detail === 'string' && tx.detail.startsWith('x402:')
}
