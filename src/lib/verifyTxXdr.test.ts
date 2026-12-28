import { Account, Asset, Networks, Operation, StrKey, TransactionBuilder } from '@stellar/stellar-sdk'
import { describe, expect, it } from 'vitest'
import { buildUnsignedXdr } from '../test/fixtureXdr'
import { shortenAddress } from './format'
import {
  ContractIdMismatchError,
  ContractNotConfiguredError,
  TamperedTransactionError,
  verifyTransactionXdr,
} from './verifyTxXdr'

const OWNER = 'GA7QYNF7SOWQ3GLR2BGMZEHXAVIRZA4KVWLTJJFC7MGXUA74P7UJVSGZ'
const CONTRACT = StrKey.encodeContract(new Uint8Array(32).fill(7))
const OTHER_CONTRACT = StrKey.encodeContract(new Uint8Array(32).fill(9))

const expected = { sourceAccount: OWNER, networkPassphrase: Networks.TESTNET, contractId: CONTRACT }

/** A real unsigned envelope calling `contract` (and optionally with a stray payment op). */
function xdrFor(
  options: { contract?: string; functionName?: string; addressArgs?: string[]; extraPayment?: boolean } = {},
): string {
  return buildUnsignedXdr({ sourceAccount: OWNER, contract: options.contract ?? CONTRACT, ...options })
}

describe('verifyTransactionXdr', () => {
  it('accepts a transaction that calls the configured contract', () => {
    expect(() => verifyTransactionXdr(xdrFor(), expected)).not.toThrow()
    expect(() => verifyTransactionXdr(xdrFor({ extraPayment: true }), expected)).not.toThrow()
  })

  it('refuses a transaction aimed at another contract, with a plain message (#114)', () => {
    const err = (() => {
      try {
        verifyTransactionXdr(xdrFor({ contract: OTHER_CONTRACT }), expected)
      } catch (caught) {
        return caught as Error
      }
      return null
    })()

    expect(err).toBeInstanceOf(ContractIdMismatchError)
    expect(err?.message).toContain(shortenAddress(OTHER_CONTRACT))
    expect(err?.message).toContain(shortenAddress(CONTRACT))
    expect(err?.message).toContain('Nothing was signed and nothing changed')
    expect(err?.message).not.toMatch(/xdr|base64|envelope/i)
  })

  it('is not fooled by the configured contract ID appearing elsewhere in the envelope (no substring matching)', () => {
    // The configured ID sits in a call argument, but the contract actually
    // called is a different one: a byte search across the decoded XDR would
    // pass this, parsing does not.
    expect(() => verifyTransactionXdr(xdrFor({ contract: OTHER_CONTRACT, addressArgs: [CONTRACT] }), expected)).toThrow(
      ContractIdMismatchError,
    )
  })

  it('refuses when the configured contract is not called at all', () => {
    const paymentOnly = new TransactionBuilder(new Account(OWNER, '1'), { fee: '100', networkPassphrase: Networks.TESTNET })
      .addOperation(Operation.payment({ destination: OWNER, asset: Asset.native(), amount: '1' }))
      .setTimeout(30)
      .build()
      .toXDR()
    expect(() => verifyTransactionXdr(paymentOnly, expected)).toThrow(ContractIdMismatchError)
  })

  it('refuses to guess when no contract ID is configured', () => {
    expect(() => verifyTransactionXdr(xdrFor(), { ...expected, contractId: undefined })).toThrow(ContractNotConfiguredError)
    expect(() => verifyTransactionXdr(xdrFor(), { ...expected, contractId: '  ' })).toThrow(ContractNotConfiguredError)
  })

  it('refuses an envelope it cannot parse, rather than signing it', () => {
    for (const bad of ['', '   ', 'UNSIGNED', 'AAAA', 'not-base64!!']) {
      expect(() => verifyTransactionXdr(bad, expected)).toThrow(TamperedTransactionError)
    }
  })

  it('refuses a different function on the right contract when the action says which one', () => {
    expect(() => verifyTransactionXdr(xdrFor(), { ...expected, functionName: 'set_daily_cap' })).not.toThrow()
    const err = (() => {
      try {
        verifyTransactionXdr(xdrFor({ functionName: 'set_kill_switch' }), { ...expected, functionName: 'set_daily_cap' })
      } catch (caught) {
        return caught as Error
      }
      return null
    })()
    expect(err).toBeInstanceOf(TamperedTransactionError)
    expect(err?.message).toContain('set_kill_switch')
    expect(err?.message).toContain('set_daily_cap')
  })
})
