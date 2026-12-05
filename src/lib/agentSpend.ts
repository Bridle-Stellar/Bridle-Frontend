import Decimal from 'decimal.js'
import type { TransactionOut } from '../api/types'

export interface AgentSpend {
  /** Registered agent address, or null for payments the backend couldn't attribute to an agent. */
  agent: string | null
  /** Smallest-unit integer string. */
  total: string
  paymentCount: number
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

  return [...totals.entries()]
    .map(([agent, row]) => ({ agent, total: row.total.toFixed(0), paymentCount: row.count }))
    .sort((a, b) => {
      // Biggest spender first; unattributed spend always last.
      if (a.agent === null) return 1
      if (b.agent === null) return -1
      return new Decimal(b.total).comparedTo(a.total)
    })
}

/** Midnight UTC today, as the ISO string `/transactions?start_date=` expects. Policy days are UTC days. */
export function startOfUtcDayIso(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString()
}
