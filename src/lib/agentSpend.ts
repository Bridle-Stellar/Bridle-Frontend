import Decimal from 'decimal.js'
import type { AgentSpendSummary, SpendSummaryParams, TransactionOut } from '../api/types'

export type AgentSpendRange = 'today' | '7d' | '30d'

export interface AgentSpend {
  /** Registered agent address, or null for payments the backend couldn't attribute to an agent. */
  agent: string | null
  /** Smallest-unit integer string. */
  total: string
  paymentCount: number
}

function sortAgentRows(totals: Map<string | null, { total: Decimal; count: number }>): AgentSpend[] {
  return [...totals.entries()]
    .map(([agent, row]) => ({ agent, total: row.total.toFixed(0), paymentCount: row.count }))
    .sort((a, b) => {
      // Biggest spender first; unattributed spend always last.
      if (a.agent === null) return 1
      if (b.agent === null) return -1
      return new Decimal(b.total).comparedTo(a.total)
    })
}

/**
 * Approved spend per agent, from a list of today's transactions.
 *
 * Every registered agent gets a row, even at zero, so an idle agent is
 * visible. Payments with no agent, or from an address that is no longer
 * registered, are still counted: hiding them would make the rows add up to
 * less than what was actually spent.
 */
export function spendByAgent(transactions: TransactionOut[], registeredAgents: string[]): AgentSpend[] {
  const totals = new Map<string | null, { total: Decimal; count: number }>()
  for (const agent of registeredAgents) totals.set(agent, { total: new Decimal(0), count: 0 })

  for (const tx of transactions) {
    if (tx.status !== 'approved') continue
    const key = tx.agent ?? null
    const row = totals.get(key) ?? { total: new Decimal(0), count: 0 }
    totals.set(key, { total: row.total.plus(tx.amount), count: row.count + 1 })
  }

  return sortAgentRows(totals)
}

/**
 * Normalizes per-agent totals returned by the backend summary endpoint.
 * Merges registered agents (at zero if idle), sums with decimal.js, and
 * sorts biggest spender first with unattributed spend last.
 */
export function spendByAgentFromSummary(summaryRows: AgentSpendSummary[], registeredAgents: string[]): AgentSpend[] {
  const totals = new Map<string | null, { total: Decimal; count: number }>()
  for (const agent of registeredAgents) totals.set(agent, { total: new Decimal(0), count: 0 })

  for (const entry of summaryRows) {
    const key = entry.agent ?? null
    const row = totals.get(key) ?? { total: new Decimal(0), count: 0 }
    totals.set(key, {
      total: row.total.plus(new Decimal(entry.total_spent)),
      count: row.count + entry.payment_count,
    })
  }

  return sortAgentRows(totals)
}

/** Sums per-agent totals in smallest units using decimal.js. */
export function sumAgentSpend(rows: AgentSpend[]): string {
  return rows.reduce((acc, row) => acc.plus(new Decimal(row.total)), new Decimal(0)).toFixed(0)
}

/** Midnight UTC today, as the ISO string `/transactions?start_date=` expects. Policy days are UTC days. */
export function startOfUtcDayIso(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString()
}

const DAY_MS = 24 * 60 * 60 * 1000

/** UTC ISO bounds (`start_date`, `end_date`) for a chosen per-agent spend range. */
export function rangeBoundsIso(range: AgentSpendRange, now: Date = new Date()): Required<SpendSummaryParams> {
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  const daysBack = range === 'today' ? 0 : range === '7d' ? 6 : 29
  return {
    start_date: new Date(todayStart - daysBack * DAY_MS).toISOString(),
    end_date: new Date(todayStart + DAY_MS).toISOString(),
  }
}
