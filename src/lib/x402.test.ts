import { describe, expect, it } from 'vitest'
import { tx } from '../test/fixtures'
import { isX402Payment } from './x402'

const DETAIL = "x402: spend authorized and recorded on-chain; the transfer is settled by the API's facilitator, not by this relay."

describe('isX402Payment', () => {
  it("recognises Bridle Backend's x402 rows", () => {
    expect(isX402Payment(tx({ status: 'approved', detail: DETAIL, payment_tx_hash: null }))).toBe(true)
  })

  it('ignores rejections and ordinary payments', () => {
    expect(isX402Payment(tx({ status: 'rejected', rejection_reason: 'daily_cap_exceeded', detail: 'x402: something' }))).toBe(false)
    expect(isX402Payment(tx({ status: 'approved', detail: null }))).toBe(false)
    expect(isX402Payment(tx({ status: 'approved', detail: 'paid via relay' }))).toBe(false)
  })
})
