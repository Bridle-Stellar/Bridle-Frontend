/**
 * The check between "Bridle Backend built an unsigned transaction" and
 * "Freighter signs it".
 *
 * Bridle Backend assembles the envelope, so it could hand back one aimed at a
 * different contract than the one this dashboard is configured for. That is
 * why the envelope is parsed here rather than searched for text: a contract ID
 * sitting in a memo, a call argument or any other field would satisfy a
 * substring match while the contract actually being called is someone else's.
 * Every contract call in the envelope must target the configured Bridle
 * contract (VITE_BRIDLE_CONTRACT_ID, see src/lib/policyContract.ts) and, when
 * the caller says which function an action uses, that function too. Anything
 * else throws, so nothing is signed and nothing changes.
 *
 * The messages below are written for the owner and are returned as-is by
 * describeError (src/lib/userMessage.ts): what happened, that nothing changed,
 * and what to do next. They never include raw XDR or library text.
 */
import { Address, FeeBumpTransaction, TransactionBuilder } from '@stellar/stellar-sdk'
import type { OperationRecord } from '@stellar/stellar-sdk'
import { shortenAddress } from './format'

/** The envelope is not the transaction this app was willing to sign. */
export class TamperedTransactionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TamperedTransactionError'
  }
}

/** The envelope calls a contract other than the configured Bridle contract. */
export class ContractIdMismatchError extends TamperedTransactionError {
  constructor(message: string) {
    super(message)
    this.name = 'ContractIdMismatchError'
  }
}

/**
 * No contract ID is configured, so the check cannot run. Signing is blocked
 * rather than waved through: an unchecked envelope is exactly what this check
 * exists to prevent.
 */
export class ContractNotConfiguredError extends TamperedTransactionError {
  constructor(message: string) {
    super(message)
    this.name = 'ContractNotConfiguredError'
  }
}

export interface ExpectedTxIntent {
  /**
   * The owner's connected address. Informational for now: who authorizes the
   * transaction is settled before this call (Freighter's live account is
   * re-read in policyTx) and again by the contract itself.
   */
  sourceAccount: string
  /** Network the envelope must have been built for. Also required to parse a fee-bump envelope. */
  networkPassphrase: string
  /** Bridle contract ID from configuration. Missing means "not configured", which blocks signing. */
  contractId?: string
  /** The contract function this action is supposed to call, when the caller knows it. */
  functionName?: string
}

interface ContractCall {
  contractId: string
  functionName: string
}

/** Every contract invocation in the envelope, as (contract ID, function) pairs. */
function contractCalls(operations: OperationRecord[]): ContractCall[] {
  const calls: ContractCall[] = []
  for (const op of operations) {
    if (op.type !== 'invokeHostFunction') continue
    const hostFunction = op.func
    if (hostFunction.type !== 'hostFunctionTypeInvokeContract') continue
    const invocation = hostFunction.invokeContract
    calls.push({
      contractId: Address.fromScAddress(invocation.contractAddress).toString(),
      functionName: String(invocation.functionName),
    })
  }
  return calls
}

/**
 * Parses an unsigned envelope XDR and verifies it is a plain transaction whose
 * contract calls all target the configured Bridle contract.
 *
 * @throws {ContractNotConfiguredError} when no expected contract ID is configured
 * @throws {ContractIdMismatchError} when a call targets another contract, or nothing is called
 * @throws {TamperedTransactionError} when the XDR cannot be parsed, or a call uses an unexpected function
 */
export function verifyTransactionXdr(envelopeXdr: string, expected: ExpectedTxIntent): void {
  const expectedContract = (expected.contractId ?? '').trim()
  if (!expectedContract) {
    throw new ContractNotConfiguredError(
      "This dashboard doesn't know which Bridle contract it should be signing for, so it can't check the transaction Bridle Backend built. Nothing was signed and nothing changed. Ask the operator to set VITE_BRIDLE_CONTRACT_ID and rebuild the dashboard.",
    )
  }

  const text = typeof envelopeXdr === 'string' ? envelopeXdr.trim() : ''
  if (text.length === 0) {
    throw new TamperedTransactionError(
      'Bridle Backend sent an empty transaction, so nothing was signed and nothing changed. Try again; if it keeps happening, check that the backend is running.',
    )
  }

  let parsed: ReturnType<typeof TransactionBuilder.fromXDR>
  try {
    parsed = TransactionBuilder.fromXDR(text, expected.networkPassphrase)
  } catch {
    throw new TamperedTransactionError(
      "Bridle Backend sent something this dashboard can't read as a Stellar transaction, so nothing was signed and nothing changed. Reload the page and try again. If it keeps happening, the backend may be on a version this dashboard doesn't support.",
    )
  }

  if (parsed instanceof FeeBumpTransaction) {
    throw new TamperedTransactionError(
      'This transaction is wrapped in a fee-bump envelope, which policy changes never use. Nothing was signed and nothing changed. Check which backend built it.',
    )
  }

  const calls = contractCalls(parsed.operations)
  if (calls.length === 0) {
    throw new ContractIdMismatchError(
      `This transaction doesn't call the Bridle contract at ${shortenAddress(expectedContract)}, so it isn't the policy change you asked for. Nothing was signed and nothing changed. Check which contract Bridle Backend is pointed at.`,
    )
  }

  const otherContract = calls.find((call) => call.contractId !== expectedContract)
  if (otherContract) {
    throw new ContractIdMismatchError(
      `This transaction would change the contract at ${shortenAddress(otherContract.contractId)}, but this dashboard is set up for ${shortenAddress(expectedContract)}. Nothing was signed and nothing changed. Check that VITE_BRIDLE_CONTRACT_ID matches the contract Bridle Backend uses.`,
    )
  }

  if (expected.functionName) {
    const otherFunction = calls.find((call) => call.functionName !== expected.functionName)
    if (otherFunction) {
      throw new TamperedTransactionError(
        `This transaction would call "${otherFunction.functionName}" on the Bridle contract, but this action should call "${expected.functionName}". Nothing was signed and nothing changed. Reload the page and try again.`,
      )
    }
  }
}
