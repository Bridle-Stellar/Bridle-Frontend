import { Networks, rpc, TransactionBuilder } from '@stellar/stellar-sdk'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SubmitTxError, submitSignedXdr } from './submitTx'

const fakeRpc = vi.hoisted(() => ({
  sendTransaction: vi.fn(),
  pollTransaction: vi.fn(),
  fromXDR: vi.fn(),
  LinearSleepStrategy: vi.fn(),
}))

vi.mock('@stellar/stellar-sdk', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@stellar/stellar-sdk')>()
  class FakeServer {
    sendTransaction = fakeRpc.sendTransaction
    pollTransaction = fakeRpc.pollTransaction
  }
  return {
    ...actual,
    TransactionBuilder: {
      ...actual.TransactionBuilder,
      fromXDR: fakeRpc.fromXDR,
    },
    rpc: {
      ...actual.rpc,
      Server: FakeServer,
      LinearSleepStrategy: fakeRpc.LinearSleepStrategy,
    },
  }
})

const TX_HASH = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90'
const SIGNED_XDR = 'AAAAAgAAAABsignedXdrEnvelope=='
const FAKE_TX = { signedXdr: SIGNED_XDR }

describe('submitSignedXdr', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    fakeRpc.fromXDR.mockReturnValue(FAKE_TX)
  })

  it('parses XDR, submits, polls with 20 attempts, and returns hash on SUCCESS', async () => {
    fakeRpc.sendTransaction.mockResolvedValue({ status: 'PENDING', hash: TX_HASH })
    fakeRpc.pollTransaction.mockResolvedValue({ status: 'SUCCESS' })

    await expect(submitSignedXdr(SIGNED_XDR, Networks.TESTNET)).resolves.toEqual({ hash: TX_HASH })

    expect(TransactionBuilder.fromXDR).toHaveBeenCalledWith(SIGNED_XDR, Networks.TESTNET)
    expect(fakeRpc.sendTransaction).toHaveBeenCalledWith(FAKE_TX)
    expect(fakeRpc.pollTransaction).toHaveBeenCalledWith(TX_HASH, {
      attempts: 20,
      sleepStrategy: rpc.LinearSleepStrategy,
    })
  })

  it.each([
    {
      label: 'sendTransaction returns ERROR before ledger inclusion',
      sendStatus: 'ERROR',
      pollStatus: null,
      expectedMessage: /network rejected this transaction before it could be included in a ledger/i,
      shouldPoll: false,
    },
    {
      label: 'pollTransaction settles with FAILED status',
      sendStatus: 'PENDING',
      pollStatus: 'FAILED',
      expectedMessage: /did not succeed on-chain \(status: FAILED\).*check the transaction hash/i,
      shouldPoll: true,
    },
    {
      label: 'pollTransaction times out with NOT_FOUND status',
      sendStatus: 'PENDING',
      pollStatus: 'NOT_FOUND',
      expectedMessage: /did not succeed on-chain \(status: NOT_FOUND\).*pending briefly.*check the transaction hash/i,
      shouldPoll: true,
    },
    {
      label: 'pollTransaction ends while still PENDING',
      sendStatus: 'PENDING',
      pollStatus: 'PENDING',
      expectedMessage: /did not succeed on-chain \(status: PENDING\).*pending briefly.*check the transaction hash/i,
      shouldPoll: true,
    },
  ])(
    'throws a user-friendly SubmitTxError when $label',
    async ({ sendStatus, pollStatus, expectedMessage, shouldPoll }) => {
      fakeRpc.sendTransaction.mockResolvedValue({ status: sendStatus, hash: TX_HASH })
      if (pollStatus !== null) {
        fakeRpc.pollTransaction.mockResolvedValue({ status: pollStatus })
      }

      const error = await submitSignedXdr(SIGNED_XDR, Networks.TESTNET).catch((err: unknown) => err)

      expect(error).toBeInstanceOf(SubmitTxError)
      expect((error as SubmitTxError).name).toBe('SubmitTxError')
      expect((error as SubmitTxError).hash).toBe(TX_HASH)
      expect((error as SubmitTxError).message).toMatch(expectedMessage)

      if (shouldPoll) {
        expect(fakeRpc.pollTransaction).toHaveBeenCalledTimes(1)
      } else {
        expect(fakeRpc.pollTransaction).not.toHaveBeenCalled()
      }
    },
  )

  it.each([
    {
      label: 'sendTransaction rejects with a network error',
      setup: () => {
        fakeRpc.sendTransaction.mockRejectedValue(new Error('RPC unreachable'))
      },
      expectedMessage: 'RPC unreachable',
      shouldPoll: false,
    },
    {
      label: 'pollTransaction rejects on timeout',
      setup: () => {
        fakeRpc.sendTransaction.mockResolvedValue({ status: 'PENDING', hash: TX_HASH })
        fakeRpc.pollTransaction.mockRejectedValue(new Error('Polling timed out'))
      },
      expectedMessage: 'Polling timed out',
      shouldPoll: true,
    },
  ])(
    'propagates RPC rejection cleanly without unhandled rejections when $label',
    async ({ setup, expectedMessage, shouldPoll }) => {
      setup()

      await expect(submitSignedXdr(SIGNED_XDR, Networks.TESTNET)).rejects.toThrow(expectedMessage)

      if (shouldPoll) {
        expect(fakeRpc.pollTransaction).toHaveBeenCalledTimes(1)
      } else {
        expect(fakeRpc.pollTransaction).not.toHaveBeenCalled()
      }
    },
  )
})
