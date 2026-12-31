import type { TransactionOut } from '../api/types'
import { TRANSACTION_CSV_COLUMNS, exportFilename, toUtcIso } from './csv'
import { toDisplayAmount, toRawUnits } from './decimal'
import { describeRejection } from './rejectionReasons'
import { isKnownToken } from './tokens'

/** The same fields as the CSV export, so the two files always agree. */
type TransactionJsonRow = Record<(typeof TRANSACTION_CSV_COLUMNS)[number], string | null>

/**
 * Transactions as JSON text. Amounts are exact decimal strings, never numbers:
 * `amount` is in whole tokens and null for a token whose decimals aren't
 * verified, and `amount_raw_units` always has the exact on-chain integer.
 */
export function transactionsToJson(transactions: TransactionOut[]): string {
  const rows: TransactionJsonRow[] = transactions.map((tx) => ({
    created_at_utc: toUtcIso(tx.created_at),
    id: tx.id,
    status: tx.status,
    amount: isKnownToken(tx.token) ? toDisplayAmount(tx.amount, tx.token) : null,
    token: tx.token,
    amount_raw_units: toRawUnits(tx.amount),
    destination: tx.destination,
    agent: tx.agent,
    rejection_reason: tx.rejection_reason,
    reason: tx.status === 'rejected' ? describeRejection(tx.rejection_reason) : null,
    detail: tx.detail,
    payment_tx_hash: tx.payment_tx_hash,
    contract_tx_hash: tx.contract_tx_hash,
    source: tx.source,
  }))
  return `${JSON.stringify(rows, null, 2)}\n`
}

/** e.g. bridle-transactions-2026-12-05.json (UTC date). */
export function jsonExportFilename(now: Date = new Date()): string {
  return exportFilename(now).replace(/\.csv$/, '.json')
}
