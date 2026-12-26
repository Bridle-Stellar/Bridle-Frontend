import { describe, expect, it } from 'vitest'
import { TamperedTransactionError, verifyTransactionXdr } from './verifyTxXdr'

describe('verifyTransactionXdr', () => {
  it('accepts a valid base64 XDR containing the expected function name', () => {
    const xdr = btoa('0000000000000000set_daily_cap0000')
    expect(() =>
      verifyTransactionXdr(xdr, {
        sourceAccount: 'GABC',
        functionName: 'set_daily_cap',
      }),
    ).not.toThrow()
  })

  it('rejects empty, invalid base64, or truncated XDR', () => {
    expect(() => verifyTransactionXdr('', { sourceAccount: 'GABC' })).toThrow(TamperedTransactionError)
    expect(() => verifyTransactionXdr('not-base64!!!', { sourceAccount: 'GABC' })).toThrow(
      TamperedTransactionError,
    )
    expect(() => verifyTransactionXdr(btoa('short'), { sourceAccount: 'GABC' })).toThrow(
      TamperedTransactionError,
    )
  })

  it('aborts with TamperedTransactionError when function or contract mismatches', () => {
    const xdr = btoa('0000000000000000drain_wallet0000')
    expect(() =>
      verifyTransactionXdr(xdr, {
        sourceAccount: 'GABC',
        functionName: 'set_daily_cap',
      }),
    ).toThrow(/expected function "set_daily_cap"/)
  })
})
