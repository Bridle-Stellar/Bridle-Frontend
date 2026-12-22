import { describe, expect, it } from 'vitest'
import { tx } from '../test/fixtures'
import { TRANSACTION_CSV_COLUMNS } from './csv'
import { jsonExportFilename, transactionsToJson } from './transactionsJson'

const UNKNOWN_TOKEN = 'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75'

describe('transactionsToJson', () => {
  it('writes the CSV fields with amounts as exact decimal strings', () => {
    const [approved, rejected] = JSON.parse(
      transactionsToJson([
        tx({ id: 'a', amount: 125_000_000, created_at: '2026-12-01T10:00:00', payment_tx_hash: 'abc' }),
        tx({ id: 'b', amount: 1, status: 'rejected', rejection_reason: 'per_call_max_exceeded', detail: '=not a formula here' }),
      ]),
    )

    expect(Object.keys(approved)).toEqual([...TRANSACTION_CSV_COLUMNS])
    expect(approved).toMatchObject({
      created_at_utc: '2026-12-01T10:00:00.000Z',
      amount: '12.5',
      amount_raw_units: '125000000',
      reason: null,
      payment_tx_hash: 'abc',
    })
    expect(rejected).toMatchObject({
      amount: '0.0000001',
      amount_raw_units: '1',
      reason: 'This payment is larger than the per-transaction limit allows.',
      detail: '=not a formula here',
    })
  })

  it('has no decimal amount for a token with unverified decimals, keeping the exact raw units', () => {
    const [row] = JSON.parse(transactionsToJson([tx({ token: UNKNOWN_TOKEN, amount: 9007199254740991 })]))
    expect(row.amount).toBeNull()
    expect(row.amount_raw_units).toBe('9007199254740991')
  })

  it('writes an empty list when there is nothing to export', () => {
    expect(JSON.parse(transactionsToJson([]))).toEqual([])
  })
})

describe('jsonExportFilename', () => {
  it('uses the UTC date', () => {
    expect(jsonExportFilename(new Date('2026-12-05T23:30:00Z'))).toBe('bridle-transactions-2026-12-05.json')
  })
})
