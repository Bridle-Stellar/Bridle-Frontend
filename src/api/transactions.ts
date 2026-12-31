import { apiGet } from './client'
import { normalizeMoneyAmount, quoteIntegerFields } from './amounts'
import type {
  SpendSummary,
  SpendSummaryParams,
  StatsParams,
  StatsResponse,
  TransactionListParams,
  TransactionOut,
  TransactionPage,
} from './types'

const TX_AMOUNT_FIELDS = ['amount'] as const
const SUMMARY_AMOUNT_FIELDS = ['total_spent', 'cap', 'remaining'] as const
const STATS_AMOUNT_FIELDS = ['total_spent', 'approved_amount'] as const

function warnIfUnquoted(text: string, fields: readonly string[], label: string) {
  const pattern = new RegExp(`"(${fields.join('|')})"\\s*:\\s*-?\\d+\\s*[,\\}\\]]`)
  if (pattern.test(text)) console.warn(`[bridle] ${label} amount fields arrived as JSON numbers; use decimal strings for exact amounts.`)
}

function parseTransactionPage(text: string): TransactionPage {
  warnIfUnquoted(text, TX_AMOUNT_FIELDS, 'transaction')
  const raw = JSON.parse(quoteIntegerFields(text, TX_AMOUNT_FIELDS)) as TransactionPage
  raw.items = raw.items.map((tx) => ({ ...tx, amount: normalizeMoneyAmount((tx as unknown as Record<string, unknown>).amount, 'amount') }))
  return raw
}

function parseTransaction(text: string): TransactionOut {
  warnIfUnquoted(text, TX_AMOUNT_FIELDS, 'transaction')
  const raw = JSON.parse(quoteIntegerFields(text, TX_AMOUNT_FIELDS)) as TransactionOut
  return { ...raw, amount: normalizeMoneyAmount((raw as unknown as Record<string, unknown>).amount, 'amount') }
}

function parseSpendSummary(text: string): SpendSummary {
  warnIfUnquoted(text, SUMMARY_AMOUNT_FIELDS, 'summary')
  const raw = JSON.parse(quoteIntegerFields(text, SUMMARY_AMOUNT_FIELDS)) as Record<string, unknown>
  return {
    ...(raw as unknown as SpendSummary),
    total_spent: normalizeMoneyAmount(raw.total_spent, 'total_spent'),
    cap: normalizeMoneyAmount(raw.cap, 'cap'),
    remaining: normalizeMoneyAmount(raw.remaining, 'remaining'),
  }
}

function parseStats(text: string): StatsResponse {
  warnIfUnquoted(text, STATS_AMOUNT_FIELDS, 'stats')
  const raw = JSON.parse(quoteIntegerFields(text, STATS_AMOUNT_FIELDS)) as StatsResponse
  return {
    by_destination: raw.by_destination.map((d) => ({
      ...d,
      total_spent: normalizeMoneyAmount((d as unknown as Record<string, unknown>).total_spent, 'total_spent'),
    })),
    over_time: raw.over_time.map((b) => ({
      ...b,
      approved_amount: normalizeMoneyAmount((b as unknown as Record<string, unknown>).approved_amount, 'approved_amount'),
    })),
  }
}

export function listTransactions(params: TransactionListParams = {}): Promise<TransactionPage> {
  return apiGet<TransactionPage>('/transactions', { ...params }, parseTransactionPage)
}

export function getTransaction(id: string): Promise<TransactionOut> {
  return apiGet<TransactionOut>(`/transactions/${encodeURIComponent(id)}`, undefined, parseTransaction)
}

export function getSpendSummary(): Promise<SpendSummary> {
  return apiGet<SpendSummary>('/transactions/summary', undefined, parseSpendSummary)
}

export function getStats(params: StatsParams = {}): Promise<StatsResponse> {
  return apiGet<StatsResponse>('/transactions/stats', { ...params }, parseStats)
}

/** Bridle Backend's largest allowed `limit` for GET /transactions. */
export const MAX_PAGE_SIZE = 200

export interface CollectedTransactions {
  items: TransactionOut[]
  /** How many transactions matched, according to the last page read. */
  total: number
  /** True when `maxRows` stopped the export before every match was read. */
  truncated: boolean
}

/**
 * Reads every page matching `params` (newest first), up to `maxRows`.
 * Pages are read one at a time to stay well inside the backend's rate
 * limit. A payment that lands mid-export shifts later pages by one row,
 * so rows are de-duplicated by id.
 */
export async function collectTransactions(
  params: Omit<TransactionListParams, 'limit' | 'offset'>,
  { maxRows = 5_000, pageSize = MAX_PAGE_SIZE }: { maxRows?: number; pageSize?: number } = {},
): Promise<CollectedTransactions> {
  const seen = new Set<string>()
  const items: TransactionOut[] = []
  let total = 0
  for (let offset = 0; items.length < maxRows; offset += pageSize) {
    const page = await listTransactions({ ...params, limit: Math.min(pageSize, MAX_PAGE_SIZE), offset })
    total = page.total
    for (const tx of page.items) {
      if (seen.has(tx.id) || items.length >= maxRows) continue
      seen.add(tx.id)
      items.push(tx)
    }
    if (page.items.length === 0 || offset + page.items.length >= page.total) break
  }
  return { items, total, truncated: items.length < total }
}
