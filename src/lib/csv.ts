import type { TransactionOut } from '../api/types'
import { toDisplayAmount, toRawUnits } from './decimal'
import { describeRejection } from './rejectionReasons'
import { isKnownToken } from './tokens'
import { sanitizeText } from './untrustedText'

/**
 * One CSV cell (RFC 4180). Text that a spreadsheet would run as a formula
 * (starting with = + - @ or a tab/CR) gets a leading apostrophe, so a
 * hostile `detail` string can't execute when the file is opened.
 */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  let text = String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * Bridle Backend stores UTC. If a timestamp ever arrives without a zone
 * (some databases drop it), read it as UTC rather than as browser-local time.
 */
export function toUtcIso(timestamp: string): string {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(timestamp)
  const date = new Date(hasZone ? timestamp : `${timestamp}Z`)
  return Number.isNaN(date.getTime()) ? timestamp : date.toISOString()
}

export const TRANSACTION_CSV_COLUMNS = [
  'created_at_utc',
  'id',
  'status',
  'amount',
  'token',
  'amount_raw_units',
  'destination',
  'agent',
  'rejection_reason',
  'reason',
  'detail',
  'payment_tx_hash',
  'contract_tx_hash',
  'source',
] as const

/**
 * Transactions as CSV text. `amount` is an exact decimal string in whole
 * tokens (e.g. "12.5"), never a float; it is left empty for a token whose
 * decimals aren't verified, and `amount_raw_units` always has the exact
 * on-chain integer.
 */
export function transactionsToCsv(transactions: TransactionOut[]): string {
  const rows = transactions.map((tx) => [
    toUtcIso(tx.created_at),
    sanitizeText(tx.id, 128),
    sanitizeText(tx.status, 32),
    isKnownToken(tx.token) ? toDisplayAmount(tx.amount, tx.token) : '',
    sanitizeText(tx.token, 128),
    toRawUnits(tx.amount),
    sanitizeText(tx.destination, 80),
    sanitizeText(tx.agent ?? '', 80),
    sanitizeText(tx.rejection_reason ?? '', 64),
    tx.status === 'rejected' ? describeRejection(tx.rejection_reason) : '',
    sanitizeText(tx.detail ?? '', 512),
    sanitizeText(tx.payment_tx_hash ?? '', 128),
    sanitizeText(tx.contract_tx_hash ?? '', 128),
    sanitizeText(tx.source, 32),
  ])
  return [TRANSACTION_CSV_COLUMNS as readonly string[], ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

/** Most rows one export reads (25 requests at the backend's 200-row page size). */
export const EXPORT_MAX_ROWS = 5_000

/** e.g. bridle-transactions-2026-12-05.csv (UTC date). */
export function exportFilename(now: Date = new Date()): string {
  return `bridle-transactions-${now.toISOString().slice(0, 10)}.csv`
}
