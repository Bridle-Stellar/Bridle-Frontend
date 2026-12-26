/**
 * Verifies an unsigned Stellar transaction XDR returned by the backend before
 * handing it to Freighter for signing.
 */

export class TamperedTransactionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TamperedTransactionError'
  }
}

export interface ExpectedTxIntent {
  sourceAccount: string
  contractId?: string
  functionName?: string
}

/**
 * Decodes a base64 XDR envelope and verifies that:
 * 1. The XDR is non-empty valid base64.
 * 2. When `expected.contractId` or `expected.functionName` is provided, the
 *    decoded payload contains the expected ASCII/contract markers.
 * Throws `TamperedTransactionError` with a clear user-facing message on mismatch.
 */
export function verifyTransactionXdr(xdr: string, expected: ExpectedTxIntent): void {
  if (!xdr || xdr.trim().length === 0) {
    throw new TamperedTransactionError('Transaction verification failed: empty XDR envelope.')
  }

  let rawBytes: Uint8Array
  try {
    const bin = atob(xdr.trim())
    rawBytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i += 1) {
      rawBytes[i] = bin.charCodeAt(i)
    }
  } catch {
    throw new TamperedTransactionError('Transaction verification failed: invalid base64 XDR.')
  }

  if (rawBytes.length < 16) {
    throw new TamperedTransactionError('Transaction verification failed: truncated XDR envelope.')
  }

  const ascii = new TextDecoder('latin1').decode(rawBytes)
  if (expected.functionName && !ascii.includes(expected.functionName)) {
    throw new TamperedTransactionError(
      `Transaction verification failed: expected function "${expected.functionName}" not found in XDR.`,
    )
  }
  if (expected.contractId && !ascii.includes(expected.contractId)) {
    throw new TamperedTransactionError(
      `Transaction verification failed: expected contract "${expected.contractId}" not found in XDR.`,
    )
  }
}
